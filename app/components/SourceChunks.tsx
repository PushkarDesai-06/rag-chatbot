'use client';

import { useState } from 'react';
import type { SourceChunk } from '@/lib/types';

interface Props {
  sources: SourceChunk[];
}

export default function SourceChunks({ sources }: Props) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-2">
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
      >
        <svg
          className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-90' : ''}`}
          fill="currentColor" viewBox="0 0 20 20"
        >
          <path d="M7.293 4.293a1 1 0 011.414 0L14 9.586l-5.293 5.293a1 1 0 01-1.414-1.414L11.586 9.586 6.293 5.707a1 1 0 010-1.414z" />
        </svg>
        {sources.length} source{sources.length !== 1 ? 's' : ''} used
      </button>

      {isOpen && (
        <div className="mt-2 flex flex-col gap-2">
          {sources.map((s, i) => (
            <div key={i} className="rounded-lg bg-zinc-800/60 px-3 py-2 border border-zinc-700/50">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono text-zinc-500">Chunk #{s.chunkIndex}</span>
                <span className="text-xs text-zinc-600">{(s.score * 100).toFixed(1)}% match</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">{s.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
