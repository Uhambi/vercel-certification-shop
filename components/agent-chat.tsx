"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import {
  ACTIVE_RUN_ID_KEY,
  useAgentChat,
} from "@/components/agent-chat-provider";
import { AgentProductCard } from "@/components/agent-product-card";
import { AgentProductList } from "@/components/agent-product-list";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { useSidebar } from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";

export function AgentChat() {
  const [input, setInput] = useState("");

  const activeRunId = useMemo(() => {
    if (typeof window === "undefined") return undefined;
    return localStorage.getItem(ACTIVE_RUN_ID_KEY) ?? undefined;
  }, []);

  const { messages, sendMessage, status, error } = useChat({
    chat: useAgentChat(),
    resume: Boolean(activeRunId),
  });

  const { open, openMobile, isMobile } = useSidebar();
  const isOpen = isMobile ? openMobile : open;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) textareaRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  const lastPart = messages.at(-1)?.parts.at(-1);
  const partShowsProgress =
    lastPart?.type === "text" ||
    ((lastPart?.type === "tool-searchProducts" ||
      lastPart?.type === "tool-getProductDetails") &&
      (lastPart.state === "input-streaming" ||
        lastPart.state === "input-available"));
  const isWorking =
    status === "submitted" || (status === "streaming" && !partShowsProgress);

  const handleSubmit = (message: PromptInputMessage) => {
    sendMessage({ text: input });
    setInput("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1">
        <ConversationContent>
          {messages.map((m) => {
            const showsDetails = m.parts.some(
              (p) => p.type === "tool-getProductDetails",
            );

            return (
              <Message key={m.id} from={m.role}>
                <MessageContent>
                  {m.parts.map((p, i) => {
                    switch (p.type) {
                      case "text":
                        return (
                          <MessageResponse key={i}>{p.text}</MessageResponse>
                        );
                      case "tool-searchProducts":
                        return showsDetails ? null : (
                          <AgentProductList key={i} invocation={p} />
                        );
                      case "tool-getProductDetails":
                        return <AgentProductCard key={i} invocation={p} />;
                      default:
                        return null;
                    }
                  })}
                </MessageContent>
              </Message>
            );
          })}

          {isWorking && (
            <div
              role="status"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Spinner aria-hidden="true" />
              Thinking…
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              Something went wrong. Please try again.
            </p>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t p-3">
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask the agent"
              aria-label="Message the shopping assistant"
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit status="ready" disabled={!input.trim()} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
