'use client';

import { useState } from 'react';
import type { ChatMessage, SourceChunk } from '@/lib/types';
import FileUpload from './components/FileUpload';
import ChatWindow from './components/ChatWindow';

interface DocumentState {
  documentId: string;
  filename: string;
  chunkCount: number;
}

export default function Home() {
  const [doc, setDoc] = useState<DocumentState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);

  function handleUpload(documentId: string, filename: string, chunkCount: number) {
    setDoc({ documentId, filename, chunkCount });
    setMessages([]);
  }

  async function handleAsk(question: string) {
    if (!doc) return;
    setIsSending(true);

    const userMsg: ChatMessage = { role: 'user', content: question };
    const assistantMsg: ChatMessage = { role: 'assistant', content: '', sources: [] };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, documentId: doc.documentId }),
      });

      if (!res.ok) {
        const data = await res.json();
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: 'assistant',
            content: data.error ?? 'Something went wrong.',
          };
          return updated;
        });
        return;
      }

      const sourcesHeader = res.headers.get('X-Sources');
      const sources: SourceChunk[] = sourcesHeader ? JSON.parse(atob(sourcesHeader)) : [];

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) return;

      let accumulated = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });

        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: 'assistant',
            content: accumulated,
            sources,
          };
          return updated;
        });
      }
    } catch {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: 'assistant',
          content: 'Network error. Please try again.',
        };
        return updated;
      });
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="flex items-center gap-3 px-6 py-4 border-b border-zinc-800 shrink-0">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600">
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0120 9.414V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <h1 className="text-base font-semibold tracking-tight">NotebookRAG</h1>
      </header>

      {/* Main */}
      <div className="flex flex-1 min-h-0">
        {/* Left: document panel */}
        <aside className="w-72 shrink-0 border-r border-zinc-800 flex flex-col">
          <div className="px-4 py-4 border-b border-zinc-800">
            <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-widest mb-3">
              Document
            </h2>
            <FileUpload
              onUpload={handleUpload}
              isUploading={isUploading}
              setIsUploading={setIsUploading}
            />
          </div>

          {doc && (
            <div className="px-4 py-4 flex flex-col gap-1.5">
              <div className="flex items-start gap-2">
                <svg className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-200 truncate" title={doc.filename}>
                    {doc.filename}
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {doc.chunkCount} chunk{doc.chunkCount !== 1 ? 's' : ''} indexed
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="mt-auto px-4 py-4 border-t border-zinc-800">
            <p className="text-xs text-zinc-600 leading-relaxed">
              Answers come only from your document. The system retrieves relevant passages
              before generating — no outside knowledge is used.
            </p>
          </div>
        </aside>

        {/* Right: chat panel */}
        <main className="flex-1 min-w-0">
          <ChatWindow
            messages={messages}
            onSend={handleAsk}
            isDisabled={!doc}
            isSending={isSending}
          />
        </main>
      </div>
    </div>
  );
}
