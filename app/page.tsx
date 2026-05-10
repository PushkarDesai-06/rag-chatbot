'use client';

import { useState } from 'react';
import type { SourceChunk } from '@/lib/types';
import { useChats } from './hooks/useChats';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import FileUpload from './components/FileUpload';

export default function Home() {
  const { chats, activeChat, activeChatId, setActiveChatId, createChat, deleteChat, updateActiveChat } =
    useChats();

  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState('');

  function handleUpload(documentId: string, filename: string, chunkCount: number) {
    updateActiveChat({ doc: { documentId, filename, chunkCount }, messages: [] });
    setUploadOpen(false);
  }

  function ensureActiveChat(): boolean {
    if (activeChatId) return true;
    createChat();
    return false;
  }

  async function handleAsk(question: string) {
    if (!activeChat?.doc) return;
    setIsSending(true);

    const userMsg = { role: 'user' as const, content: question };
    const assistantPlaceholder = { role: 'assistant' as const, content: '', sources: [] as SourceChunk[] };
    // Snapshot the message history now; used as the stable base for all updates.
    const baseMessages = activeChat.messages ?? [];
    const withUser = [...baseMessages, userMsg];

    // Single update: show user bubble + empty assistant bubble immediately,
    // and set the chat title in the same call to avoid stale-closure overwrite.
    updateActiveChat({
      messages: [...withUser, assistantPlaceholder],
      ...(activeChat.title === 'New Chat' ? { title: question.slice(0, 40) } : {}),
    });

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          documentId: activeChat.doc.documentId,
          systemPrompt: systemPrompt.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json() as { error?: string };
        updateActiveChat({
          messages: [...withUser, { role: 'assistant', content: data.error ?? 'Something went wrong.' }],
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
        updateActiveChat({
          messages: [...withUser, { role: 'assistant', content: accumulated, sources }],
        });
      }
    } catch {
      updateActiveChat({
        messages: [...withUser, { role: 'assistant', content: 'Network error. Please try again.' }],
      });
    } finally {
      setIsSending(false);
    }
  }

  const doc = activeChat?.doc ?? null;

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 overflow-hidden">
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        onSelect={setActiveChatId}
        onCreate={createChat}
        onDelete={deleteChat}
        systemPrompt={systemPrompt}
        onSystemPromptChange={setSystemPrompt}
      />

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-zinc-800 bg-zinc-900/50 shrink-0">
          {doc ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center justify-center w-6 h-6 rounded-md bg-purple-600/20 shrink-0">
                <svg className="w-3.5 h-3.5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0120 9.414V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-sm text-zinc-300 font-medium truncate">{doc.filename}</p>
              <span className="shrink-0 text-xs bg-purple-600/20 text-purple-300 ring-1 ring-inset ring-purple-500/30 rounded-full px-2 py-0.5">
                {doc.chunkCount} chunks
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
              <span className="text-sm text-zinc-500">No document loaded</span>
            </div>
          )}

          <button
            onClick={() => {
              if (!activeChatId) createChat();
              setUploadOpen(true);
            }}
            className="shrink-0 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 hover:border-zinc-600 text-zinc-300 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            {doc ? 'Replace' : 'Upload'}
          </button>
        </div>

        {/* Chat */}
        <div className="flex-1 min-h-0">
          <ChatWindow
            messages={activeChat?.messages ?? []}
            onSend={handleAsk}
            isDisabled={!doc}
            isSending={isSending}
          />
        </div>
      </div>

      {/* Upload modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setUploadOpen(false); }}
        >
          <div className="w-full max-w-md mx-4 rounded-2xl bg-zinc-900 border border-zinc-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-zinc-100">Upload Document</h2>
              <button
                onClick={() => setUploadOpen(false)}
                className="p-1 rounded-md text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <FileUpload
              onUpload={handleUpload}
              isUploading={isUploading}
              setIsUploading={setIsUploading}
            />
          </div>
        </div>
      )}
    </div>
  );
}
