import { GoogleGenAI } from '@google/genai';

const BATCH_SIZE = 20;
const MODEL = 'gemini-embedding-2';

let _client: GoogleGenAI | null = null;
function client(): GoogleGenAI {
  if (!_client) _client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return _client;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const response = await client().models.embedContent({
      model: MODEL,
      contents: batch.map((text) => ({ role: 'user', parts: [{ text }] })),
    });
    embeddings.push(...(response.embeddings ?? []).map((e) => e.values ?? []));
  }

  return embeddings;
}

export async function embedText(text: string): Promise<number[]> {
  const [embedding] = await embedTexts([text]);
  return embedding;
}
