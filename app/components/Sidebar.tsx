"use client";

import type { StoredChat } from "@/lib/types";

interface Props {
  chats: StoredChat[];
  activeChatId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  className?: string;
}

function relativeDate(ts: number): string {
  const now = Date.now();
  const diff = now - ts;
  const day = 86400000;
  if (diff < day) return "Today";
  if (diff < 2 * day) return "Yesterday";
  const days = Math.floor(diff / day);
  if (days < 7) return `${days} Days Ago`;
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
  className,
}: Props) {
  const sorted = [...chats].sort((a, b) => b.createdAt - a.createdAt);
  const groups: Array<{ label: string; items: StoredChat[] }> = [];

  sorted.forEach((chat) => {
    const label = relativeDate(chat.createdAt);
    const last = groups[groups.length - 1];
    if (!last || last.label !== label) {
      groups.push({ label, items: [chat] });
    } else {
      last.items.push(chat);
    }
  });

  return (
    <aside
      className={[
        "flex h-full w-full flex-col rounded-[28px] border border-emerald-500/15 bg-black/40 backdrop-blur-xl",
        "shadow-[0_20px_60px_rgba(0,0,0,0.45)]",
        className ?? "",
      ].join(" ")}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-emerald-500/10">
        <div>
          <p className="text-sm font-semibold text-emerald-50">History Chat</p>
          <p className="text-xs text-emerald-200/60">Recent conversations</p>
        </div>
        <button
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-100 hover:border-emerald-400/60 hover:bg-emerald-400/20 transition"
        >
          <span className="text-base leading-none">+</span>
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 min-h-0">
        {groups.length === 0 ? (
          <p className="text-xs text-emerald-200/50 text-center mt-6 px-4">
            No chats yet. Create one to get started.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {groups.map((group) => (
              <div key={group.label}>
                <p className="text-[11px] uppercase tracking-[0.2em] text-emerald-200/40 px-2 mb-2">
                  {group.label}
                </p>
                <ul className="flex flex-col gap-2">
                  {group.items.map((chat) => {
                    const isActive = chat.id === activeChatId;
                    return (
                      <li key={chat.id}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelect(chat.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelect(chat.id);
                            }
                          }}
                          className={[
                            "group w-full text-left rounded-2xl px-3 py-2.5 border transition cursor-pointer",
                            "flex items-center gap-3",
                            isActive
                              ? "border-emerald-400/50 bg-emerald-500/10 text-emerald-100"
                              : "border-transparent bg-emerald-950/30 text-emerald-100/80 hover:border-emerald-400/30 hover:bg-emerald-900/30",
                          ].join(" ")}
                        >
                          <span
                            className={[
                              "flex h-8 w-8 items-center justify-center rounded-xl border",
                              isActive
                                ? "border-emerald-400/60 bg-emerald-400/15"
                                : "border-emerald-500/20 bg-emerald-500/10",
                            ].join(" ")}
                          >
                            <svg
                              className="w-4 h-4 text-emerald-200"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.8}
                                d="M11 19a8 8 0 100-16 8 8 0 000 16zm10 2l-4.35-4.35"
                              />
                            </svg>
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="text-sm font-medium truncate block">
                              {chat.title}
                            </span>
                            <span className="text-xs text-emerald-200/50">
                              Tap to open
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(chat.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 transition text-emerald-200/60 hover:text-rose-300"
                            aria-label="Delete chat"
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
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-5 py-4 border-t border-emerald-500/10">
        <div className="flex items-center justify-between text-xs text-emerald-200/50">
          <span>RAG · Qdrant · Gemini · Llama</span>
          <span className="rounded-full border border-emerald-500/20 px-2 py-0.5">
            v1.2
          </span>
        </div>
      </div>
    </aside>
  );
}
