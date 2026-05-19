import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import {
  getEmbeddings,
  getLLM,
  getQdrantClient,
  getVectorStore,
} from "@/lib/rag/setup";

const DONT_KNOW_PHRASE = "I don't know based on the document.";

interface WikiResult {
  title: string;
  extract: string;
  url: string;
}

interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
}

async function reformulateQuery(
  question: string,
  history: HistoryMessage[],
): Promise<string> {
  if (history.length === 0) return question;

  const historyText = history
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  const llm = getLLM();
  const result = await llm.invoke([
    {
      role: "system",
      content:
        "Rewrite the follow-up question as a concise standalone Wikipedia search query using the conversation context. Output only the search query — no explanation, no punctuation at the end.",
    },
    {
      role: "user",
      content: `Conversation:\n${historyText}\n\nFollow-up: ${question}`,
    },
  ]);

  const reformulated = (result.content as string).trim();
  return reformulated || question;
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

function makeTextStream(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      question?: string;
      documentId?: string;
      systemPrompt?: string;
      history?: HistoryMessage[];
    };
    const { question, documentId, systemPrompt, history = [] } = body;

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

    const sources = resultsWithScores.map(([doc, score]) => ({
      text: doc.pageContent.slice(0, 300),
      chunkIndex: (doc.metadata.chunkIndex as number) ?? 0,
      score,
    }));

    // --- Step 1: try to answer from document ---
    const docContext = resultsWithScores
      .map(([doc], i) => `[Excerpt ${i + 1}]:\n${doc.pageContent}`)
      .join("\n\n");

    const baseSystem = `You are a document assistant. Answer questions solely based on the document excerpts provided below.
If the information cannot be found in the excerpts, say exactly: "${DONT_KNOW_PHRASE}"
Do not use any outside knowledge — only what is in the excerpts.
Allow summarization and shortening if asked.

Document excerpts:
{context}`;

    const docSystemContent = systemPrompt?.trim()
      ? `${systemPrompt.trim()}\n\n${baseSystem}`
      : baseSystem;

    const docPrompt = ChatPromptTemplate.fromMessages([
      ["system", docSystemContent],
      ["user", "{input}"],
    ]);

    const docChain = docPrompt.pipe(getLLM()).pipe(new StringOutputParser());
    const docAnswer = await docChain.invoke({ input: question, context: docContext });

    // --- Step 2: if LLM doesn't know, fall back to Wikipedia ---
    const isUnknown = docAnswer.trim().includes(DONT_KNOW_PHRASE);

    if (!isUnknown) {
      return new Response(makeTextStream(docAnswer), {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "X-Sources": Buffer.from(JSON.stringify(sources)).toString("base64"),
          "X-Source-Type": "document",
        },
      });
    }

    const searchQuery = await reformulateQuery(question, history);
    const wikiResult = await searchWikipedia(searchQuery);

    if (!wikiResult) {
      // Nothing in Wikipedia either — surface a neutral fallback
      return new Response(
        makeTextStream("I couldn't find relevant information in the document or Wikipedia."),
        {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "X-Sources": Buffer.from(JSON.stringify(sources)).toString("base64"),
            "X-Source-Type": "document",
          },
        },
      );
    }

    const wikiContext = `[Wikipedia: ${wikiResult.title}]\n${wikiResult.extract}`;

    const wikiSystemContent = `You are a helpful assistant. The user's uploaded document does not contain relevant information for this question. You have retrieved the following from Wikipedia to help answer it.
Answer the question based on the Wikipedia content below. Be concise and direct.
${systemPrompt?.trim() ? `\n${systemPrompt.trim()}\n` : ""}
Wikipedia content:
{context}`;

    const wikiPrompt = ChatPromptTemplate.fromMessages([
      ["system", wikiSystemContent],
      ["user", "{input}"],
    ]);

    const wikiChain = wikiPrompt.pipe(getLLM()).pipe(new StringOutputParser());
    const langchainStream = await wikiChain.stream({ input: question, context: wikiContext });

    const encoder = new TextEncoder();
    const wikiStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        for await (const token of langchainStream) {
          if (token) controller.enqueue(encoder.encode(token));
        }
        controller.close();
      },
    });

    return new Response(wikiStream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Sources": Buffer.from(JSON.stringify(sources)).toString("base64"),
        "X-Source-Type": "wikipedia",
        "X-Wikipedia": Buffer.from(
          JSON.stringify({ title: wikiResult.title, url: wikiResult.url }),
        ).toString("base64"),
      },
    });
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
