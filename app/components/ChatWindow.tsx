'use client';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import type { ChatMessage } from '@/lib/types';
import SourceChunks from './SourceChunks';

interface Props {
  messages: ChatMessage[];
  onSend: (question: string) => void;
  isDisabled: boolean;
  isSending: boolean;
}

export default function ChatWindow({ messages, onSend, isDisabled, isSending }: Props) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = input.trim();
    if (!q || isSending || isDisabled) return;
    setInput('');
    onSend(q);
  }

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 min-h-0">
        {messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-zinc-600 text-sm text-center">
              {isDisabled
                ? 'Upload a document to start chatting.'
                : 'Ask a question about your document.'}
            </p>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                <div
                  className={[
                    'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                    msg.role === 'user'
                      ? 'bg-purple-600 text-white rounded-br-sm whitespace-pre-wrap'
                      : 'bg-zinc-800 text-zinc-100 rounded-bl-sm prose prose-sm prose-invert max-w-none',
                  ].join(' ')}
                >
                  {msg.role === 'assistant' ? (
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
                {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <SourceChunks sources={msg.sources} />
                )}
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-zinc-800 p-4">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isDisabled || isSending}
            placeholder={isDisabled ? 'Upload a document first…' : 'Ask about the document…'}
            className={[
              'flex-1 rounded-xl bg-zinc-800 border border-zinc-700 px-4 py-2.5 text-sm text-zinc-100',
              'placeholder:text-zinc-600 outline-none focus:border-purple-500 transition-colors',
              isDisabled ? 'opacity-50 cursor-not-allowed' : '',
            ].join(' ')}
          />
          <button
            type="submit"
            disabled={isDisabled || isSending || !input.trim()}
            className={[
              'rounded-xl px-4 py-2.5 text-sm font-medium transition-colors',
              'bg-purple-600 text-white hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed',
            ].join(' ')}
          >
            {isSending ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
