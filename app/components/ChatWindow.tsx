'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import type { ChatMessage } from '@/lib/types';
import SourceChunks from './SourceChunks';

interface Props {
  messages: ChatMessage[];
  onSend: (question: string) => void;
  isDisabled: boolean;
  isSending: boolean;
}

const messageVariants = {
  initial: { opacity: 0, y: 14, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit:    { opacity: 0, y: -6, scale: 0.97 },
};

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
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 flex flex-col gap-4 min-h-0">
        {messages.length === 0 ? (
          <motion.div
            className="flex-1 flex flex-col items-center justify-center gap-3 select-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <div className="w-10 h-10 rounded-2xl bg-zinc-800 flex items-center justify-center">
              <svg className="w-5 h-5 text-zinc-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <p className="text-zinc-600 text-sm text-center">
              {isDisabled ? 'Upload a document to start chatting.' : 'Ask a question about your document.'}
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
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[88%] sm:max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                  <div
                    className={[
                      'rounded-2xl px-3.5 sm:px-4 py-2.5 text-sm leading-relaxed',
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
              </motion.div>
            ))}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-zinc-800 px-3 sm:px-4 py-3">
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
          <motion.button
            type="submit"
            disabled={isDisabled || isSending || !input.trim()}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={[
              'rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors shrink-0',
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
          </motion.button>
        </form>
      </div>
    </div>
  );
}
