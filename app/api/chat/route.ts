import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import {
  getEmbeddings,
  getLLM,
  getQdrantClient,
  getVectorStore,
} from "@/lib/rag/setup";

// Cosine similarity below this triggers the Wikipedia fallback
const RELEVANCE_THRESHOLD = 0.65;

interface WikiResult {
  title: string;
  extract: string;
  url: string;
}

async function searchWikipedia(query: string): Promise<WikiResult | null> {
  try {
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=1&utf8=1`,
    );
    const searchData = (await searchRes.json()) as {
      query?: { search?: { title: string }[] };
    };
    const title = searchData?.query?.search?.[0]?.title;
    if (!title) return null;

    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    );
    const summaryData = (await summaryRes.json()) as {
      title?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };

    return {
      title: summaryData.title ?? title,
      extract: summaryData.extract ?? "",
      url:
        summaryData.content_urls?.desktop?.page ??
        `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      question?: string;
      documentId?: string;
      systemPrompt?: string;
    };
    const { question, documentId, systemPrompt } = body;

    if (!question?.trim())
      return Response.json({ error: "Question is required." }, { status: 400 });
    if (!documentId)
      return Response.json(
        { error: "documentId is required." },
        { status: 400 },
      );

    const vectorStore = getVectorStore(getEmbeddings(), getQdrantClient());

    const filter = {
      must: [{ key: "metadata.documentId", match: { value: documentId } }],
    };
    const resultsWithScores = await vectorStore.similaritySearchWithScore(
      question,
      5,
      filter,
    );

    if (resultsWithScores.length === 0) {
      return Response.json(
        { error: "No relevant content found in the document." },
        { status: 404 },
      );
    }

    const maxScore = Math.max(...resultsWithScores.map(([, score]) => score));

    const sources = resultsWithScores.map(([doc, score]) => ({
      text: doc.pageContent.slice(0, 300),
      chunkIndex: (doc.metadata.chunkIndex as number) ?? 0,
      score,
    }));

    let context: string;
    let systemContent: string;
    let wikiResult: WikiResult | null = null;

    if (maxScore < RELEVANCE_THRESHOLD) {
      wikiResult = await searchWikipedia(question);
    }

    if (wikiResult) {
      context = `[Wikipedia: ${wikiResult.title}]\n${wikiResult.extract}`;

      const wikiBase = `You are a helpful assistant. The user's uploaded document does not contain relevant information for this question. You have retrieved the following from Wikipedia to help answer it.
Answer the question based on the Wikipedia content below. Be concise and direct.
${systemPrompt?.trim() ? `\n${systemPrompt.trim()}\n` : ""}
Wikipedia content:
{context}`;

      systemContent = wikiBase;
    } else {
      context = resultsWithScores
        .map(([doc], i) => `[Excerpt ${i + 1}]:\n${doc.pageContent}`)
        .join("\n\n");

      const baseSystem = `You are a document assistant. Answer questions solely based on the document excerpts provided below.
If the information cannot be found in the excerpts, say exactly: "I don't know based on the document."
Do not use any outside knowledge — only what is in the excerpts.
Allow summarization and shortening if asked.

Document excerpts:
{context}`;

      systemContent = systemPrompt?.trim()
        ? `${systemPrompt.trim()}\n\n${baseSystem}`
        : baseSystem;
    }

    const prompt = ChatPromptTemplate.fromMessages([
      ["system", systemContent],
      ["user", "{input}"],
    ]);

    const chain = prompt.pipe(getLLM()).pipe(new StringOutputParser());
    const langchainStream = await chain.stream({ input: question, context });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        for await (const token of langchainStream) {
          if (token) controller.enqueue(encoder.encode(token));
        }
        controller.close();
      },
    });

    const responseHeaders: Record<string, string> = {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Sources": Buffer.from(JSON.stringify(sources)).toString("base64"),
      "X-Source-Type": wikiResult ? "wikipedia" : "document",
    };

    if (wikiResult) {
      responseHeaders["X-Wikipedia"] = Buffer.from(
        JSON.stringify({ title: wikiResult.title, url: wikiResult.url }),
      ).toString("base64");
    }

    return new Response(stream, { headers: responseHeaders });
  } catch (err) {
    console.error("[chat]", err);
    return Response.json(
      {
        error:
          err instanceof Error ? err.message : "An unexpected error occurred.",
      },
      { status: 500 },
    );
  }
}
