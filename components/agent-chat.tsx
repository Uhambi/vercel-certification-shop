"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { RotateCcwIcon, ShoppingBagIcon, SquarePenIcon } from "lucide-react";
import {
  ACTIVE_RUN_ID_KEY,
  useAgentChat,
} from "@/components/agent-chat-provider";
import { AgentProductCard } from "@/components/agent-product-card";
import { AgentProductList } from "@/components/agent-product-list";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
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
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";

const SHOPPING_SUGGESTIONS = [
  "What categories do you have?",
  "Any current discounts?",
  "Return an order",
];

const SHOPPING_TOOL_LABELS: Record<string, string> = {
  "tool-getAllCategories": "Loading categories…",
  "tool-getCurrentPromotion": "Checking current promotions…",
  "tool-returnOrder": "Filing return request…",
};

export function AgentChat() {
  const [input, setInput] = useState("");

  const activeRunId = useMemo(() => {
    if (typeof window === "undefined") return undefined;
    return localStorage.getItem(ACTIVE_RUN_ID_KEY) ?? undefined;
  }, []);

  const { messages, sendMessage, status, error, regenerate, setMessages } =
    useChat({
      chat: useAgentChat(),
      resume: Boolean(activeRunId),
    });

  const { open, openMobile, isMobile } = useSidebar();
  const isOpen = isMobile ? openMobile : open;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) textareaRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  const isBusy = status === "submitted" || status === "streaming";
  const lastPart = messages.at(-1)?.parts.at(-1);
  const partShowsProgress =
    lastPart?.type === "text" ||
    ((lastPart?.type === "tool-searchProducts" ||
      lastPart?.type === "tool-getProductDetails") &&
      (lastPart.state === "input-streaming" ||
        lastPart.state === "input-available"));
  const isWorking =
    status === "submitted" || (status === "streaming" && !partShowsProgress);
  const workingLabel =
    (lastPart && SHOPPING_TOOL_LABELS[lastPart.type]) ?? "Thinking…";

  const handleSubmit = (message: PromptInputMessage) => {
    const text = (message.text || input).trim();
    if (!text || isBusy) return;
    sendMessage({ text });
    setInput("");
  };

  const handleSuggestionClick = (suggestion: string) => {
    if (isBusy) return;
    sendMessage({ text: suggestion });
  };

  const handleNewChat = () => {
    localStorage.removeItem(ACTIVE_RUN_ID_KEY);
    setMessages([]);
    setInput("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1">
        <ConversationContent
          className={messages.length === 0 ? "min-h-full justify-center" : undefined}
        >
          {messages.length === 0 && (
            <ConversationEmptyState
              icon={<ShoppingBagIcon className="size-7" aria-hidden="true" />}
              title="Ship It Shop Assistant"
              description="Ask about products, prices, availability, or request a return for an order."
            />
          )}

          {messages.map((m) => {
            const showsDetails = m.parts.some(
              (p) => p.type === "tool-getProductDetails",
            );
            const hasSuccessfulSearch = m.parts.some(
              (p) =>
                p.type === "tool-searchProducts" &&
                p.state === "output-available" &&
                !p.output.error,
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
                      case "tool-searchProducts": {
                        const isSupersededError =
                          hasSuccessfulSearch &&
                          p.state === "output-available" &&
                          Boolean(p.output.error);
                        return showsDetails || isSupersededError ? null : (
                          <AgentProductList key={i} invocation={p} />
                        );
                      }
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
              {workingLabel}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              <span>Something went wrong. Please try again.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => regenerate()}
                className="shrink-0"
              >
                <RotateCcwIcon className="mr-1.5 size-3.5" aria-hidden="true" />
                Try again
              </Button>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="flex flex-col gap-3 border-t p-3">
        {messages.length === 0 && (
          <Suggestions>
            {SHOPPING_SUGGESTIONS.map((s) => (
              <Suggestion
                key={s}
                suggestion={s}
                disabled={isBusy}
                onClick={handleSuggestionClick}
              />
            ))}
          </Suggestions>
        )}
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
            <PromptInputTools>
              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={handleNewChat}
                  className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <SquarePenIcon className="size-3.5" aria-hidden="true" />
                  New chat
                </Button>
              )}
            </PromptInputTools>
            <PromptInputSubmit
              status={status}
              disabled={isBusy || !input.trim()}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
