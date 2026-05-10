"use client";

import { useState } from "react";
import type { StoredChat } from "@/lib/types";

interface Props {
  chats: StoredChat[];
  activeChatId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onClose?: () => void;
  systemPrompt: string;
  onSystemPromptChange: (v: string) => void;
}

function relativeDate(ts: number): string {
  const now = Date.now();
  const diff = now - ts;
  const day = 86400000;
  if (diff < day) return "Today";
  if (diff < 2 * day) return "Yesterday";
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function Sidebar({
  chats,
  activeChatId,
  onSelect,
  onCreate,
  onDelete,
  onClose,
  systemPrompt,
  onSystemPromptChange,
}: Props) {
  const [promptOpen, setPromptOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const sorted = [...chats].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <aside className="w-64 shrink-0 flex flex-col h-screen bg-zinc-900 border-r border-zinc-800">
      {/* Logo */}
      <div className="flex items-center justify-between gap-2.5 px-4 py-4 border-b border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-purple-600 shrink-0">
            <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0120 9.414V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-zinc-100 tracking-tight">NotebookRAG</span>
        </div>
        {/* Close button — visible on mobile only */}
        <button
          onClick={onClose}
          className="md:hidden p-1 rounded-md text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
          aria-label="Close sidebar"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* New Chat */}
      <div className="px-3 pt-3 pb-2">
        <button
          onClick={onCreate}
          className="w-full flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium bg-purple-600 hover:bg-purple-500 text-white transition-colors"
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
              d="M12 4v16m8-8H4"
            />
          </svg>
          New Chat
        </button>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto px-2 py-1 min-h-0">
        {sorted.length === 0 ? (
          <p className="text-xs text-zinc-600 text-center mt-6 px-4">
            No chats yet. Create one to get started.
          </p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {sorted.map((chat) => {
              const isActive = chat.id === activeChatId;
              const isHovered = hoveredId === chat.id;
              return (
                <li key={chat.id}>
                  <button
                    onClick={() => onSelect(chat.id)}
                    onMouseEnter={() => setHoveredId(chat.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={[
                      "w-full text-left rounded-lg px-3 py-2.5 transition-colors group relative",
                      isActive
                        ? "bg-purple-600/15 ring-1 ring-inset ring-purple-500/30"
                        : "hover:bg-zinc-800",
                    ].join(" ")}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p
                          className={[
                            "text-sm leading-snug truncate",
                            isActive
                              ? "text-purple-200 font-medium"
                              : "text-zinc-300",
                          ].join(" ")}
                        >
                          {chat.title}
                        </p>
                        <p className="text-xs text-zinc-600 mt-0.5">
                          {relativeDate(chat.createdAt)}
                        </p>
                      </div>
                      {isHovered && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(chat.id);
                          }}
                          className="shrink-0 p-0.5 rounded text-zinc-600 hover:text-red-400 hover:bg-zinc-700 transition-colors"
                          aria-label="Delete chat"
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
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-zinc-800">
        <p className="text-xs text-zinc-700">RAG · Qdrant · Gemini · Llama</p>
      </div>
    </aside>
  );
}
