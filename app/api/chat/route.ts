import { chatFlow } from "@/lib/workflows/chat-flow";
import { reportRunFailure } from "@/lib/workflows/report-run-failure";
import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import type { UIMessage } from "ai";
import { createUIMessageStreamResponse } from "ai";
import { start } from "workflow/api";

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();
  const run = await start(chatFlow, [messages]);

  return createUIMessageStreamResponse({
    stream: run.readable
      .pipeThrough(createModelCallToUIChunkTransform())
      .pipeThrough(reportRunFailure(run)),
    headers: {
      "x-workflow-run-id": run.runId,
    },
  });
}
