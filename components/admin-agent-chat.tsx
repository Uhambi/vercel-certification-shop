"use client";

import { useMemo, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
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
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { Spinner } from "@/components/ui/spinner";

const SUGGESTIONS = [
  "Show me low-stock items",
  "What were yesterday's top sellers?",
  "Summarize this week's revenue",
];

export function AdminAgentChat() {
  const [input, setInput] = useState("");

  const transport = useMemo(
    () => new WorkflowChatTransport({ api: "/api/admin/chat" }),
    [],
  );

  const { messages, error, sendMessage, status } = useChat({ transport });

  const isBusy = status === "submitted" || status === "streaming";
  const lastPart = messages.at(-1)?.parts.at(-1);
  const partShowsProgress =
    lastPart?.type === "text" ||
    (lastPart?.type === "tool-bash" &&
      (lastPart.state === "input-streaming" ||
        lastPart.state === "input-available"));
  const isWorking =
    status === "submitted" || (status === "streaming" && !partShowsProgress);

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

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1">
        <ConversationContent>
          {messages.map((m) => (
            <Message
              key={m.id}
              from={m.role}
              className={m.role === "assistant" ? "max-w-full" : undefined}
            >
              <MessageContent
                className={m.role === "assistant" ? "w-full" : undefined}
              >
                {m.parts.map((p, i) => {
                  switch (p.type) {
                    case "text":
                      return (
                        <MessageResponse key={i}>{p.text}</MessageResponse>
                      );
                    case "tool-bash": {
                      const input = p.input as { command?: string } | undefined;
                      const output = p.output as
                        | {
                            stdout?: string;
                            stderr?: string;
                            exitCode?: number;
                          }
                        | undefined;
                      const isDone = p.state === "output-available";
                      const isToolError = p.state === "output-error";
                      const exitFailed =
                        isDone &&
                        output?.exitCode !== undefined &&
                        output.exitCode !== 0;
                      const isFailed = isToolError || exitFailed;

                      const command = input?.command ?? "";
                      const firstLine = command.split("\n")[0] ?? "";
                      const isLongCommand =
                        command.includes("\n") || command.length > 120;

                      return (
                        <div
                          key={`${m.id}-${i}`}
                          className="my-2 w-full overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900 font-mono text-xs"
                        >
                          <div className="flex items-center gap-2 border-b border-neutral-800 bg-neutral-800/50 px-3 py-2 text-neutral-400">
                            <svg
                              aria-hidden="true"
                              className="size-4 shrink-0"
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth={2}
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m6.75 7.5 3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0 0 21 18V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v12a2.25 2.25 0 0 0 2.25 2.25Z"
                              />
                            </svg>
                            <span
                              className={
                                isFailed ? "text-xs text-red-400" : "text-xs"
                              }
                            >
                              {isToolError
                                ? "Failed"
                                : exitFailed
                                  ? `Failed (exit ${output.exitCode})`
                                  : isDone
                                    ? "Terminal"
                                    : "Running…"}
                            </span>
                          </div>
                          <div className="space-y-2 px-3 py-2">
                            {isLongCommand ? (
                              <details className="group">
                                <summary className="cursor-pointer truncate font-semibold text-neutral-100 select-none">
                                  $ {firstLine}
                                </summary>
                                <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded bg-neutral-950/70 p-2 leading-relaxed text-neutral-200">
                                  {command}
                                </pre>
                              </details>
                            ) : (
                              <pre className="whitespace-pre-wrap break-words font-semibold text-neutral-100">
                                $ {command}
                              </pre>
                            )}
                            {isDone && output && (output.stdout || output.stderr) && (
                              <div className="space-y-1 border-t border-neutral-800 pt-2 text-neutral-300">
                                {output.stdout && (
                                  <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words leading-relaxed">
                                    {output.stdout}
                                  </pre>
                                )}
                                {output.stderr && (
                                  <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words leading-relaxed text-red-400">
                                    {output.stderr}
                                  </pre>
                                )}
                              </div>
                            )}
                            {isToolError && (
                              <div
                                role="alert"
                                className="border-t border-neutral-800 pt-2 text-red-400"
                              >
                                Command failed to run.
                              </div>
                            )}
                            {!isDone && !isToolError && (
                              <div className="flex items-center gap-1 text-neutral-500">
                                <span className="animate-pulse">▊</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }
                    default:
                      return null;
                  }
                })}
              </MessageContent>
            </Message>
          ))}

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

      <div className="flex flex-col gap-3 border-t p-3">
        <Suggestions>
          {SUGGESTIONS.map((s) => (
            <Suggestion
              key={s}
              suggestion={s}
              disabled={isBusy}
              onClick={handleSuggestionClick}
            />
          ))}
        </Suggestions>
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask the admin agent…"
              aria-label="Message the store admin assistant"
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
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
