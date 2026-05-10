export interface Chunk {
  text: string;
  chunkIndex: number;
  startChar: number;
  endChar: number;
}

export interface DocumentMeta {
  documentId: string;
  filename: string;
  chunkCount: number;
}

export interface SourceChunk {
  text: string;
  chunkIndex: number;
  score: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: SourceChunk[];
}

export interface StoredChat {
  id: string;
  title: string;
  createdAt: number;
  doc: { documentId: string; filename: string; chunkCount: number } | null;
  messages: ChatMessage[];
}
