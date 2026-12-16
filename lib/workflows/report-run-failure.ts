import type { UIMessageChunk } from "ai";
import type { Run } from "workflow/api";

const STATUS_WAIT_MS = 5000;
const STATUS_POLL_MS = 200;

async function settledStatus(run: Run<unknown>) {
  const deadline = Date.now() + STATUS_WAIT_MS;
  let status = await run.status;
  while ((status === "pending" || status === "running") && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, STATUS_POLL_MS));
    status = await run.status;
  }
  return status;
}

export function reportRunFailure(run: Run<unknown>) {
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    async flush(controller) {
      if ((await settledStatus(run)) === "failed") {
        controller.enqueue({
          type: "error",
          errorText: "The assistant could not finish this reply.",
        });
      }
    },
  });
}
