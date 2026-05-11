"use client";

import { useState } from "react";
import type { SourceChunk } from "@/lib/types";

interface Props {
  sources: SourceChunk[];
}

export default function SourceChunks({ sources }: Props) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-2">
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center gap-1.5 text-xs text-emerald-200/60 hover:text-emerald-100 transition-colors"
      >
        <svg
          className={`w-3 h-3 transition-transform ${isOpen ? "rotate-90" : ""}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M7.293 4.293a1 1 0 011.414 0L14 9.586l-5.293 5.293a1 1 0 01-1.414-1.414L11.586 9.586 6.293 5.707a1 1 0 010-1.414z" />
        </svg>
        {sources.length} source{sources.length !== 1 ? "s" : ""} used
      </button>

      {isOpen && (
        <div className="mt-2 flex flex-col gap-2">
          {sources.map((s, i) => (
            <div
              key={i}
              className="rounded-xl bg-emerald-950/40 px-3 py-2 border border-emerald-500/10"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono text-emerald-200/50">
                  Chunk #{s.chunkIndex}
                </span>
                <span className="text-xs text-emerald-200/40">
                  {(s.score * 100).toFixed(1)}% match
                </span>
              </div>
              <p className="text-xs text-emerald-100/70 leading-relaxed line-clamp-3">
                {s.text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
