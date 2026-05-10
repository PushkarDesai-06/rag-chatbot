import OpenAI from "openai";
import type { SourceChunk } from "@/lib/types";

let _client: OpenAI | null = null;
function client(): OpenAI {
  if (!_client)
    _client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: 'https://integrate.api.nvidia.com/v1',
    });
  return _client;
}

function buildSystemPrompt(sources: SourceChunk[]): string {
  const excerpts = sources
    .map((s, i) => `[Excerpt ${i + 1}]:\n${s.text}`)
    .join("\n\n");

  return `You are a document assistant. Answer questions solely based on the document excerpts provided below.
If the answer cannot be found in the excerpts, say exactly: "I don't know based on the document."
Do not use any outside knowledge — only what is in the excerpts.

Document excerpts:
${excerpts}`;
}

export async function generateStream(
  question: string,
  sources: SourceChunk[],
): Promise<ReadableStream<Uint8Array>> {
  const stream = await client().chat.completions.create({
    model: 'meta/llama-3.2-3b-instruct',
    temperature: 0.1,
    stream: true,
    messages: [
      { role: "system", content: buildSystemPrompt(sources) },
      { role: "user", content: question },
    ],
  });

  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta?.content ?? "";
        if (text) controller.enqueue(encoder.encode(text));
      }
      controller.close();
    },
    cancel() {
      stream.controller.abort();
    },
  });
}
