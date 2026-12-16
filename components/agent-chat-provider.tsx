"use client";

import { createContext, useContext, useState } from "react";
import { Chat } from "@ai-sdk/react";
import type { UIMessage } from "ai";

const AgentChatContext = createContext<Chat<UIMessage> | null>(null);

export function AgentChatProvider({ children }: { children: React.ReactNode }) {
  const [chat] = useState(() => new Chat<UIMessage>({}));

  return (
    <AgentChatContext.Provider value={chat}>
      {children}
    </AgentChatContext.Provider>
  );
}

export function useAgentChat() {
  const chat = useContext(AgentChatContext);
  if (!chat) {
    throw new Error("useAgentChat must be used within AgentChatProvider");
  }
  return chat;
}
