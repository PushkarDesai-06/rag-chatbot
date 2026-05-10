import { embedText } from '@/lib/rag/embed';
import { searchSimilar } from '@/lib/rag/vector-store';
import { generateStream } from '@/lib/rag/generate';

export async function POST(request: Request) {
  try {
    const body = await request.json() as { question?: string; documentId?: string };
    const { question, documentId } = body;

    if (!question?.trim()) {
      return Response.json({ error: 'Question is required.' }, { status: 400 });
    }
    if (!documentId) {
      return Response.json({ error: 'documentId is required.' }, { status: 400 });
    }

    const queryVector = await embedText(question);
    const sources = await searchSimilar(queryVector, documentId);

    if (sources.length === 0) {
      return Response.json({ error: 'No relevant content found in the document.' }, { status: 404 });
    }

    // Truncate source text in header to stay well within HTTP header limits
    const sourcesForHeader = sources.map((s) => ({
      ...s,
      text: s.text.slice(0, 300),
    }));

    const stream = await generateStream(question, sources);

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Sources': Buffer.from(JSON.stringify(sourcesForHeader)).toString('base64'),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
    console.error('[chat]', err);
    return Response.json({ error: message }, { status: 500 });
  }
}
