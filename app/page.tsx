"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { SourceChunk, WikipediaSource } from "@/lib/types";
import { useChats } from "./hooks/useChats";
import Sidebar from "./components/Sidebar";
import ChatWindow from "./components/ChatWindow";
import FileUpload from "./components/FileUpload";

export default function Home() {
  const {
    chats,
    activeChat,
    activeChatId,
    setActiveChatId,
    createChat,
    deleteChat,
    updateActiveChat,
  } = useChats();

  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [systemPrompt] = useState("");

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1024px)");
    const update = () => {
      setIsMobile(media.matches);
      if (media.matches) setHistoryOpen(false);
    };

    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  function handleUpload(
    documentId: string,
    filename: string,
    chunkCount: number,
  ) {
    updateActiveChat({
      doc: { documentId, filename, chunkCount },
      messages: [],
    });
    setUploadOpen(false);
  }

  async function handleAsk(question: string) {
    if (!activeChat?.doc) return;
    setIsSending(true);

    const userMsg = { role: "user" as const, content: question };
    const assistantPlaceholder = {
      role: "assistant" as const,
      content: "",
      sources: [] as SourceChunk[],
    };
    const baseMessages = activeChat.messages ?? [];
    const withUser = [...baseMessages, userMsg];

    updateActiveChat({
      messages: [...withUser, assistantPlaceholder],
      ...(activeChat.title === "New Chat"
        ? { title: question.slice(0, 40) }
        : {}),
    });

    try {
      const history = baseMessages
        .slice(-6)
        .map(({ role, content }) => ({ role, content }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          documentId: activeChat.doc.documentId,
          systemPrompt: systemPrompt.trim() || undefined,
          history,
        }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        updateActiveChat({
          messages: [
            ...withUser,
            {
              role: "assistant",
              content: data.error ?? "Something went wrong.",
            },
          ],
        });
        return;
      }

      const sourcesHeader = res.headers.get("X-Sources");
      const sources: SourceChunk[] = sourcesHeader
        ? JSON.parse(atob(sourcesHeader))
        : [];

      const sourceTypeHeader = res.headers.get("X-Source-Type");
      const sourceType =
        sourceTypeHeader === "wikipedia" ? "wikipedia" : "document";

      const wikiHeader = res.headers.get("X-Wikipedia");
      const wikipedia: WikipediaSource | undefined = wikiHeader
        ? (JSON.parse(atob(wikiHeader)) as WikipediaSource)
        : undefined;

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) return;

      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        updateActiveChat({
          messages: [
            ...withUser,
            {
              role: "assistant",
              content: accumulated,
              sources: sourceType === "wikipedia" ? [] : sources,
              sourceType,
              wikipedia,
            },
          ],
        });
      }
    } catch {
      updateActiveChat({
        messages: [
          ...withUser,
          { role: "assistant", content: "Network error. Please try again." },
        ],
      });
    } finally {
      setIsSending(false);
    }
  }

  const doc = activeChat?.doc ?? null;

  return (
    <div className="relative min-h-screen text-emerald-50 overflow-x-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-16 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute top-24 -right-30 h-96 w-96 rounded-full bg-emerald-300/15 blur-3xl" />
        <div className="absolute bottom-0 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute inset-0 bg-grid opacity-[0.12]" />
      </div>

      <div className="relative mx-auto flex h-screen max-w-350 flex-col overflow-hidden px-4 p-6 sm:px-">
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 240, damping: 30 }}
          className="mt-6 flex flex-1 items-stretch min-h-0"
        >
          <motion.div layout className="flex-1 min-w-0 min-h-0">
            <div className="flex h-full flex-col overflow-hidden rounded-4xl border border-emerald-500/15 bg-black/40 backdrop-blur-xl shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-emerald-500/10">
                <div className="flex items-center gap-3">
                  <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/10">
                    <div className="absolute inset-0 rounded-full border border-emerald-400/20" />
                    <div className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-emerald-50">
                      Chatbot AI
                    </p>
                    <p className="text-xs text-emerald-200/60">
                      Orion assistant
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {doc ? (
                    <div className="hidden sm:flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-100/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                      <span className="max-w-40 truncate">{doc.filename}</span>
                      <span className="text-emerald-200/60">
                        {doc.chunkCount} chunks
                      </span>
                    </div>
                  ) : (
                    <div className="hidden sm:flex items-center gap-2 text-xs text-emerald-200/50">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/40" />
                      No document loaded
                    </div>
                  )}
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      if (!activeChatId) createChat();
                      setUploadOpen(true);
                    }}
                    className="shrink-0 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border border-emerald-500/30 bg-emerald-500/15 hover:bg-emerald-400/20 hover:border-emerald-400/60 text-emerald-100 transition"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                      />
                    </svg>
                    <span className="hidden sm:inline">
                      {doc ? "Replace" : "Upload"}
                    </span>
                    <span className="sm:hidden">+</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setHistoryOpen((open) => !open)}
                    aria-label="Toggle history"
                    aria-pressed={historyOpen}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-500/20 text-emerald-200/60 hover:text-emerald-100 hover:border-emerald-400/50 transition"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 6v.01M12 12v.01M12 18v.01"
                      />
                    </svg>
                  </motion.button>
                </div>
              </div>

              <ChatWindow
                messages={activeChat?.messages ?? []}
                onSend={handleAsk}
                isDisabled={!doc}
                isSending={isSending}
              />
            </div>
          </motion.div>
          <motion.div
            layout
            aria-hidden={!historyOpen || isMobile}
            animate={{
              width: historyOpen && !isMobile ? 320 : 0,
              opacity: historyOpen && !isMobile ? 1 : 0,
              marginLeft: historyOpen && !isMobile ? 16 : 0,
            }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            style={{
              pointerEvents: historyOpen && !isMobile ? "auto" : "none",
            }}
            className="shrink-0 overflow-hidden min-h-0"
          >
            <div className="w-80 h-full">
              <Sidebar
                chats={chats}
                activeChatId={activeChatId}
                onSelect={setActiveChatId}
                onCreate={createChat}
                onDelete={deleteChat}
                className="h-[calc(100vh-120px)] min-h-140"
              />
            </div>
          </motion.div>
        </motion.div>
      </div>

      <AnimatePresence>
        {historyOpen && isMobile && (
          <motion.div
            key="history-overlay"
            className="fixed inset-0 z-40 flex justify-end"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setHistoryOpen(false)}
            />
            <motion.div
              initial={{ x: 80, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 80, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              className="relative z-10 h-full w-80 p-4"
            >
              <Sidebar
                chats={chats}
                activeChatId={activeChatId}
                onSelect={(id) => {
                  setActiveChatId(id);
                  setHistoryOpen(false);
                }}
                onCreate={() => {
                  createChat();
                  setHistoryOpen(false);
                }}
                onDelete={deleteChat}
                className="h-full"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
              className="relative w-full max-w-md rounded-2xl bg-emerald-950/70 border border-emerald-500/20 p-6 shadow-2xl backdrop-blur-xl"
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 6 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-emerald-50">
                  Upload Document
                </h2>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setUploadOpen(false)}
                  className="p-1 rounded-md text-emerald-200/60 hover:text-emerald-100 hover:bg-emerald-500/10 transition-colors"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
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
