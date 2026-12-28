"use client";

import { createContext, useContext, useState } from "react";
import { Chat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import type { ShoppingAgentUIMessage } from "@/lib/agent";

export const ACTIVE_RUN_ID_KEY = "active-workflow-run-id";

const AgentChatContext = createContext<Chat<ShoppingAgentUIMessage> | null>(null);

export function AgentChatProvider({ children }: { children: React.ReactNode }) {
  const [chat] = useState(
    () =>
      new Chat<ShoppingAgentUIMessage>({
        onError: () => localStorage.removeItem(ACTIVE_RUN_ID_KEY),
        transport: new WorkflowChatTransport({
          api: "/api/chat",
          onChatSendMessage: (response) => {
            const runId = response.headers.get("x-workflow-run-id");
            if (runId) localStorage.setItem(ACTIVE_RUN_ID_KEY, runId);
          },
          onChatEnd: () => localStorage.removeItem(ACTIVE_RUN_ID_KEY),
          prepareReconnectToStreamRequest: ({ api, ...rest }) => {
            const runId = localStorage.getItem(ACTIVE_RUN_ID_KEY);
            if (!runId) throw new Error("No active workflow run ID found");
            return {
              ...rest,
              api: `/api/chat/${encodeURIComponent(runId)}/stream`,
            };
          },
        }),
      }),
  );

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
