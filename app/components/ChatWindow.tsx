"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import type { ChatMessage } from "@/lib/types";
import SourceChunks from "./SourceChunks";

interface Props {
  messages: ChatMessage[];
  onSend: (question: string) => void;
  isDisabled: boolean;
  isSending: boolean;
}

const messageVariants = {
  initial: { opacity: 0, y: 14, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -6, scale: 0.97 },
};

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning!";
  if (h < 17) return "Good Afternoon!";
  if (h < 21) return "Good Evening!";
  return "Back at it!";
}

export default function ChatWindow({
  messages,
  onSend,
  isDisabled,
  isSending,
}: Props) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = input.trim();
    if (!q || isSending || isDisabled) return;
    setInput("");
    onSend(q);
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 flex flex-col gap-4 min-h-0 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-emerald-400/20 [&::-webkit-scrollbar-thumb:hover]:bg-emerald-400/40">
        {messages.length === 0 ? (
          <motion.div
            className="flex-1 flex flex-col items-center justify-center gap-4 text-center select-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <div className="relative flex items-center justify-center">
              <div className="absolute h-24 w-24 rounded-full bg-emerald-400/20 blur-2xl" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/60 bg-emerald-500/10">
                <span className="absolute inset-0 rounded-full border border-emerald-400/30 animate-pulse" />
                <div className="h-3 w-3 rounded-full bg-emerald-300" />
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-2xl sm:text-3xl font-semibold text-emerald-50">
                {getGreeting()}
              </p>
              <p className="text-lg sm:text-xl text-emerald-200/70">
                How can I assist you?
              </p>
            </div>
            <p className="text-sm text-emerald-200/50 max-w-md">
              {isDisabled
                ? "Upload a document to start chatting."
                : "Ask a question about your document and I will surface the right sources."}
            </p>
          </motion.div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                variants={messageVariants}
                initial="initial"
                animate="animate"
                transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col`}
                >
                  <div
                    className={[
                      "rounded-2xl px-3.5 sm:px-4 py-2.5 text-sm leading-relaxed",
                      msg.role === "user"
                        ? "bg-emerald-400 text-emerald-950 rounded-br-sm whitespace-pre-wrap shadow-[0_10px_30px_rgba(16,185,129,0.18)]"
                        : "bg-emerald-950/40 border border-emerald-500/10 text-emerald-50 rounded-bl-sm prose prose-sm prose-invert max-w-none",
                    ].join(" ")}
                  >
                    {msg.role === "assistant" ? (
                      msg.content ? (
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      ) : (
                        <span className="inline-flex gap-1.5 items-center h-5">
                          <span className="w-2 h-2 rounded-full bg-zinc-500 animate-bounce [animation-delay:0ms]" />
                          <span className="w-2 h-2 rounded-full bg-zinc-500 animate-bounce [animation-delay:150ms]" />
                          <span className="w-2 h-2 rounded-full bg-zinc-500 animate-bounce [animation-delay:300ms]" />
                        </span>
                      )
                    ) : (
                      msg.content
                    )}
                  </div>
                  {msg.role === "assistant" &&
                    msg.sourceType === "wikipedia" &&
                    msg.wikipedia && (
                      <div className="mt-2 inline-flex items-start gap-2.5 rounded-xl bg-sky-950/40 border border-sky-500/20 px-3 py-2">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-sky-500/20 text-[10px] font-bold text-sky-300">
                          W
                        </span>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs text-sky-200/60">
                            Not in document — sourced from Wikipedia
                          </span>
                          <a
                            href={msg.wikipedia.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-sky-300 hover:text-sky-100 transition-colors"
                          >
                            {msg.wikipedia.title} ↗
                          </a>
                        </div>
                      </div>
                    )}
                  {msg.role === "assistant" &&
                    msg.sourceType !== "wikipedia" &&
                    msg.sources &&
                    msg.sources.length > 0 && (
                      <SourceChunks sources={msg.sources} />
                    )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-emerald-500/10 px-4 sm:px-6 py-4">
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-950/40 px-3 py-2.5"
        >
          <button
            type="button"
            className="p-2 rounded-full text-emerald-200/60 hover:text-emerald-100 hover:bg-emerald-500/10 transition"
            aria-label="Attach file"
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
                strokeWidth={1.8}
                d="M21.44 11.05l-8.49 8.49a5.5 5.5 0 01-7.78-7.78l9.9-9.9a3.5 3.5 0 115 5l-9.9 9.9a1.5 1.5 0 01-2.12-2.12l8.49-8.49"
              />
            </svg>
          </button>
          <button
            type="button"
            className="p-2 rounded-full text-emerald-200/60 hover:text-emerald-100 hover:bg-emerald-500/10 transition"
            aria-label="Sparkles"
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
                strokeWidth={1.8}
                d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4L12 3z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M5 17l.9 2.1L8 20l-2.1.9L5 23l-.9-2.1L2 20l2.1-.9L5 17z"
              />
            </svg>
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isDisabled || isSending}
            placeholder={
              isDisabled
                ? "Upload a document first..."
                : "Start your request, and let Orion handle everything."
            }
            className={[
              "flex-1 bg-transparent px-1 text-sm text-emerald-50 placeholder:text-emerald-200/40 outline-none",
              isDisabled ? "opacity-50 cursor-not-allowed" : "",
            ].join(" ")}
          />
          <motion.button
            type="submit"
            disabled={isDisabled || isSending || !input.trim()}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={[
              "rounded-full p-2.5 transition-colors shrink-0",
              "bg-emerald-400 text-emerald-950 hover:bg-emerald-300",
              "disabled:opacity-40 disabled:cursor-not-allowed",
            ].join(" ")}
          >
            {isSending ? (
              <svg
                className="w-4 h-4 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8H4z"
                />
              </svg>
            ) : (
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
                  d="M5 12h14M12 5l7 7-7 7"
                />
              </svg>
            )}
          </motion.button>
        </form>
      </div>
    </div>
  );
}
