import { QdrantClient } from '@qdrant/js-client-rest';
import { v4 as uuidv4 } from 'uuid';
import type { Chunk, SourceChunk } from '@/lib/types';

const COLLECTION = process.env.QDRANT_COLLECTION ?? 'rag_documents';
const VECTOR_SIZE = 3072; // gemini-embedding-2 output dimensions

function getClient(): QdrantClient {
  return new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY,
    checkCompatibility: false,
    // Qdrant Cloud returns Brotli-encoded responses; the undici Agent dispatcher
    // doesn't decompress them, so opt out of content negotiation entirely.
    headers: { 'Accept-Encoding': 'identity' },
  });
}

export async function ensureCollection(): Promise<void> {
  const client = getClient();
  const { collections } = await client.getCollections();
  const exists = collections.some((c) => c.name === COLLECTION);

  if (!exists) {
    await client.createCollection(COLLECTION, {
      vectors: { size: VECTOR_SIZE, distance: 'Cosine' },
    });
  }

  // Qdrant Cloud requires an explicit payload index on any filtered field.
  // createPayloadIndex is idempotent — safe to call even if the index exists.
  await client.createPayloadIndex(COLLECTION, {
    field_name: 'documentId',
    field_schema: 'keyword',
    wait: true,
  });
}

export async function upsertChunks(
  documentId: string,
  filename: string,
  chunks: Chunk[],
  embeddings: number[][]
): Promise<void> {
  const client = getClient();

  const points = chunks.map((chunk, i) => ({
    id: uuidv4(),
    vector: embeddings[i],
    payload: {
      text: chunk.text,
      documentId,
      filename,
      chunkIndex: chunk.chunkIndex,
      startChar: chunk.startChar,
    },
  }));

  await client.upsert(COLLECTION, { wait: true, points });
}

export async function searchSimilar(
  queryVector: number[],
  documentId: string,
  limit = 5
): Promise<SourceChunk[]> {
  const client = getClient();

  const results = await client.search(COLLECTION, {
    vector: queryVector,
    filter: {
      must: [{ key: 'documentId', match: { value: documentId } }],
    },
    limit,
    with_payload: true,
  });

  return results.map((r) => ({
    text: (r.payload?.text as string) ?? '',
    chunkIndex: (r.payload?.chunkIndex as number) ?? 0,
    score: r.score,
  }));
}
