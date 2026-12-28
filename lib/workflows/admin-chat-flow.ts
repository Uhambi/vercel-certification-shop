import { WorkflowAgent, type ModelCallStreamPart } from "@ai-sdk/workflow";
import { getWritable } from "workflow";
import {
  convertToModelMessages,
  type UIMessage,
} from "ai";
import {
  getReturnsHistory,
  getInventoryStock,
  getSalesAnalytics,
  getSupportTickets,
  searchProducts,
  getAllCategories,
} from "@/lib/tools";

export const ADMIN_AGENT_MODEL = "openai/gpt-5-mini";

export const BACK_OFFICE_INSTRUCTIONS = `You are the back-office assistant for the Vercel swag store. You have read-only access to back-office data and the product catalog through these tools:
- Returns: getReturnsHistory
- Inventory: getInventoryStock
- Sales: getSalesAnalytics
- Support tickets: getSupportTickets
- Catalog search: searchProducts, getAllCategories
Be concrete: name specific products, give specific numbers, and state the date range you used. Keep answers short and scannable; lead with the headline number or finding, then a brief breakdown. Never promise to change anything in the store; you only have read tools.`;

export async function adminChatFlow(messages: UIMessage[]) {
  "use workflow";

  const modelMessages = await convertToModelMessages(messages);

  const agent = new WorkflowAgent({
    model: ADMIN_AGENT_MODEL,
    instructions: BACK_OFFICE_INSTRUCTIONS,
    tools: {
      getReturnsHistory,
      getInventoryStock,
      getSalesAnalytics,
      getSupportTickets,
      searchProducts,
      getAllCategories,
    },
  });

  await agent.stream({
    messages: modelMessages,
    writable: getWritable<ModelCallStreamPart>(),
  });
}
