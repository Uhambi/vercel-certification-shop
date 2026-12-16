"use client";

import { createContext, useContext, useState } from "react";
import { Chat } from "@ai-sdk/react";
import type { ShoppingAgentUIMessage } from "@/lib/agent";

const AgentChatContext = createContext<Chat<ShoppingAgentUIMessage> | null>(null);

export function AgentChatProvider({ children }: { children: React.ReactNode }) {
  const [chat] = useState(() => new Chat<ShoppingAgentUIMessage>({}));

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
