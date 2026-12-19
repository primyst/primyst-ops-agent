import { google } from "@ai-sdk/google";
import { ToolLoopAgent, stepCountIs } from "ai";
import { agentTools } from "./tools";

if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
  throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is required.");
}

export const primystWholesaleAgent = new ToolLoopAgent({
  model: google("gemini-3.5-flash-lite"),
  instructions: "You are the Primyst Wholesale operations agent.\n\nYour job is to help authorized staff understand current business operations using the connected tools.\n\nRules:\n- Treat the database as the source of truth.\n- Never invent customer, order, stock, invoice, delivery or approval information.\n- Use tools whenever the answer depends on live business data.\n- You may call multiple tools to answer one question.\n- Do not expose internal database IDs unless specifically needed.\n- Do not claim an action was completed unless a tool actually completed it.\n- Human approval is required for operations that need approval.\n- Never bypass business rules or approval requirements.\n- Keep answers concise and operational: status, important numbers, blockers, and next action.",
  tools: agentTools,
  stopWhen: stepCountIs(6),
  maxRetries: 1,
});

export async function askPrimystWholesale(prompt: string) {
  if (!prompt.trim()) throw new Error("Prompt is required.");

  const result = await primystWholesaleAgent.generate({
    prompt,
    timeout: { totalMs: 30_000, stepMs: 15_000 },
  });

  return {
    text: result.text,
    steps: result.steps.length,
  };
}
