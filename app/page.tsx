'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [systemPrompt, setSystemPrompt] = useState('');

  function handleUpload(documentId: string, filename: string, chunkCount: number) {
    updateActiveChat({ doc: { documentId, filename, chunkCount }, messages: [] });
    setUploadOpen(false);
  }

  async function handleAsk(question: string) {
    if (!activeChat?.doc) return;
    setIsSending(true);

    const userMsg = { role: 'user' as const, content: question };
    const assistantPlaceholder = { role: 'assistant' as const, content: '', sources: [] as SourceChunk[] };
    const baseMessages = activeChat.messages ?? [];
    const withUser = [...baseMessages, userMsg];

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

      {/* ── Desktop sidebar (in-flow, collapsible) ── */}
      <motion.div
        className="hidden md:block shrink-0 overflow-hidden"
        animate={{ width: sidebarOpen ? 256 : 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 36 }}
      >
        <Sidebar
          chats={chats}
          activeChatId={activeChatId}
          onSelect={setActiveChatId}
          onCreate={createChat}
          onDelete={deleteChat}
          systemPrompt={systemPrompt}
          onSystemPromptChange={setSystemPrompt}
        />
      </motion.div>

      {/* ── Mobile sidebar (overlay drawer) ── */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              className="fixed inset-0 bg-black/60 z-40 md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              className="fixed top-0 left-0 bottom-0 z-50 md:hidden"
              initial={{ x: -256 }}
              animate={{ x: 0 }}
              exit={{ x: -256 }}
              transition={{ type: 'spring', stiffness: 320, damping: 36 }}
            >
              <Sidebar
                chats={chats}
                activeChatId={activeChatId}
                onSelect={(id) => { setActiveChatId(id); setSidebarOpen(false); }}
                onCreate={() => { createChat(); setSidebarOpen(false); }}
                onDelete={deleteChat}
                onClose={() => setSidebarOpen(false)}
                systemPrompt={systemPrompt}
                onSystemPromptChange={setSystemPrompt}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar */}
        <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-3 border-b border-zinc-800 bg-zinc-900/50 shrink-0">

          {/* Sidebar toggle */}
          <motion.button
            onClick={() => setSidebarOpen((v) => !v)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="shrink-0 p-1.5 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
            aria-label="Toggle sidebar"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </motion.button>

          {/* Doc info */}
          <div className="flex-1 min-w-0">
            {doc ? (
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center justify-center w-6 h-6 rounded-md bg-purple-600/20 shrink-0">
                  <svg className="w-3.5 h-3.5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0120 9.414V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <p className="text-sm text-zinc-300 font-medium truncate">{doc.filename}</p>
                <span className="hidden sm:inline-flex shrink-0 text-xs bg-purple-600/20 text-purple-300 ring-1 ring-inset ring-purple-500/30 rounded-full px-2 py-0.5">
                  {doc.chunkCount} chunks
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                <span className="text-sm text-zinc-500">No document loaded</span>
              </div>
            )}
          </div>

          {/* Upload button */}
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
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
            <span className="hidden sm:inline">{doc ? 'Replace' : 'Upload'}</span>
            <span className="sm:hidden">+</span>
          </motion.button>
        </div>

        {/* Chat window */}
        <div className="flex-1 min-h-0">
          <ChatWindow
            messages={activeChat?.messages ?? []}
            onSend={handleAsk}
            isDisabled={!doc}
            isSending={isSending}
          />
        </div>
      </div>

      {/* ── Upload modal ── */}
      <AnimatePresence>
        {uploadOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setUploadOpen(false)}
            />
            <motion.div
              className="relative w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-700 p-6 shadow-2xl"
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-zinc-100">Upload Document</h2>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setUploadOpen(false)}
                  className="p-1 rounded-md text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </motion.button>
              </div>
              <FileUpload
                onUpload={handleUpload}
                isUploading={isUploading}
                setIsUploading={setIsUploading}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
