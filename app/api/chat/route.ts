import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { getEmbeddings, getLLM, getQdrantClient, getVectorStore } from '@/lib/rag/setup';

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      question?: string;
      documentId?: string;
      systemPrompt?: string;
    };
    const { question, documentId, systemPrompt } = body;

    if (!question?.trim()) return Response.json({ error: 'Question is required.' }, { status: 400 });
    if (!documentId) return Response.json({ error: 'documentId is required.' }, { status: 400 });

    const vectorStore = getVectorStore(getEmbeddings(), getQdrantClient());

    // Retrieve top-5 chunks filtered to this document, with similarity scores
    const filter = { must: [{ key: 'metadata.documentId', match: { value: documentId } }] };
    const resultsWithScores = await vectorStore.similaritySearchWithScore(question, 5, filter);

    if (resultsWithScores.length === 0) {
      return Response.json({ error: 'No relevant content found in the document.' }, { status: 404 });
    }

    const context = resultsWithScores
      .map(([doc], i) => `[Excerpt ${i + 1}]:\n${doc.pageContent}`)
      .join('\n\n');

    const sources = resultsWithScores.map(([doc, score]) => ({
      text: doc.pageContent.slice(0, 300),
      chunkIndex: (doc.metadata.chunkIndex as number) ?? 0,
      score,
    }));

    const baseSystem = `You are a document assistant. Answer questions solely based on the document excerpts provided below.
If the answer cannot be found in the excerpts, say exactly: "I don't know based on the document."
Do not use any outside knowledge — only what is in the excerpts.

Document excerpts:
{context}`;

    const systemContent = systemPrompt?.trim()
      ? `${systemPrompt.trim()}\n\n${baseSystem}`
      : baseSystem;

    const prompt = ChatPromptTemplate.fromMessages([
      ['system', systemContent],
      ['human', '{input}'],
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

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Sources': Buffer.from(JSON.stringify(sources)).toString('base64'),
      },
    });
  } catch (err) {
    console.error('[chat]', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'An unexpected error occurred.' },
      { status: 500 }
    );
  }
}
