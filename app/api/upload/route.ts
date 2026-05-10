import { v4 as uuidv4 } from 'uuid';
import { extractText } from '@/lib/rag/extract';
import { chunkText } from '@/lib/rag/chunk';
import { embedTexts } from '@/lib/rag/embed';
import { ensureCollection, upsertChunks } from '@/lib/rag/vector-store';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'txt', 'csv']);

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return Response.json({ error: 'No file provided.' }, { status: 400 });
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return Response.json(
        { error: 'Unsupported file type. Please upload a PDF, TXT, or CSV file.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractText(buffer, file.name);

    if (!text.trim()) {
      return Response.json({ error: 'No text could be extracted from the file.' }, { status: 400 });
    }

    const chunks = chunkText(text);
    const embeddings = await embedTexts(chunks.map((c) => c.text));

    const documentId = uuidv4();
    await ensureCollection();
    await upsertChunks(documentId, file.name, chunks, embeddings);

    return Response.json({ documentId, filename: file.name, chunkCount: chunks.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
    console.error('[upload]', err);
    return Response.json({ error: message }, { status: 500 });
  }
}
