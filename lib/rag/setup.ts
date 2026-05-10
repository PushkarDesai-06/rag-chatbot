import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { ChatOpenAI } from '@langchain/openai';
import { QdrantVectorStore } from '@langchain/qdrant';
import { QdrantClient } from '@qdrant/js-client-rest';
import type { Embeddings } from '@langchain/core/embeddings';

export const COLLECTION = process.env.QDRANT_COLLECTION ?? 'rag_documents';
export const VECTOR_SIZE = 3072;

export function getEmbeddings(): GoogleGenerativeAIEmbeddings {
  return new GoogleGenerativeAIEmbeddings({
    model: 'gemini-embedding-2',
    apiKey: process.env.GEMINI_API_KEY,
  });
}

export function getLLM(): ChatOpenAI {
  return new ChatOpenAI({
    model: 'meta/llama-3.2-3b-instruct',
    openAIApiKey: process.env.OPENAI_API_KEY,
    configuration: { baseURL: 'https://integrate.api.nvidia.com/v1' },
    streaming: true,
    temperature: 0.1,
  });
}

export function getQdrantClient(): QdrantClient {
  return new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY,
    checkCompatibility: false,
    // Qdrant Cloud returns Brotli-compressed responses; the undici Agent
    // dispatcher does not decompress them, so opt out entirely.
    headers: { 'Accept-Encoding': 'identity' },
  });
}

export function getVectorStore(
  embeddings: Embeddings = getEmbeddings(),
  client: QdrantClient = getQdrantClient()
): QdrantVectorStore {
  return new QdrantVectorStore(embeddings, {
    client,
    collectionName: COLLECTION,
  });
}
