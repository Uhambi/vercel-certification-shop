import { WorkflowAgent, type ModelCallStreamPart } from "@ai-sdk/workflow";
import { getWritable } from "workflow";
import { convertToModelMessages, type UIMessage } from "ai";
import { SHOPPING_AGENT_INSTRUCTIONS, SHOPPING_AGENT_MODEL } from "@/lib/agent";
import {
  getAllCategories,
  getCurrentPromotion,
  getProductDetails,
  returnOrder,
  searchProducts,
} from "@/lib/tools";

export async function chatFlow(messages: UIMessage[]) {
  "use workflow";

  const modelMessages = await convertToModelMessages(messages);

  const agent = new WorkflowAgent({
    model: SHOPPING_AGENT_MODEL,
    instructions: SHOPPING_AGENT_INSTRUCTIONS,
    tools: {
      searchProducts,
      getAllCategories,
      getCurrentPromotion,
      getProductDetails,
      returnOrder,
    },
  });

  await agent.stream({
    messages: modelMessages,
    writable: getWritable<ModelCallStreamPart>(),
  });
}
