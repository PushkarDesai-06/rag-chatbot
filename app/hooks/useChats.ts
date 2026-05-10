'use client';

import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { StoredChat, ChatMessage } from '@/lib/types';

const KEY = 'notebookrag-chats';

function load(): StoredChat[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoredChat[]) : [];
  } catch {
    return [];
  }
}

function persist(chats: StoredChat[]) {
  localStorage.setItem(KEY, JSON.stringify(chats));
}

export function useChats() {
  const [chats, setChats] = useState<StoredChat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  useEffect(() => {
    const loaded = load();
    setChats(loaded);
    if (loaded.length > 0) setActiveChatId(loaded[0].id);
  }, []);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  function createChat(): string {
    const id = uuidv4();
    const chat: StoredChat = {
      id,
      title: 'New Chat',
      createdAt: Date.now(),
      doc: null,
      messages: [],
    };
    const updated = [chat, ...chats];
    setChats(updated);
    persist(updated);
    setActiveChatId(id);
    return id;
  }

  function deleteChat(id: string) {
    const updated = chats.filter((c) => c.id !== id);
    setChats(updated);
    persist(updated);
    if (activeChatId === id) setActiveChatId(updated[0]?.id ?? null);
  }

  function updateActiveChat(updates: Partial<Omit<StoredChat, 'id'>>) {
    if (!activeChatId) return;
    // Functional update so rapid sequential calls each see the latest state,
    // not the stale closure snapshot.
    setChats((prev) => {
      const updated = prev.map((c) =>
        c.id === activeChatId ? { ...c, ...updates } : c
      );
      persist(updated);
      return updated;
    });
  }

  function setMessages(messages: ChatMessage[]) {
    updateActiveChat({ messages });
  }

  return {
    chats,
    activeChat,
    activeChatId,
    setActiveChatId,
    createChat,
    deleteChat,
    updateActiveChat,
    setMessages,
  };
}
