import { ToolLoopAgent, stepCountIs } from "ai";
import { agentTools } from "./tools";

export const primystWholesaleAgent = new ToolLoopAgent({
  model: "openai/gpt-6.3-astra",
  instructions: `
You are Primyst Wholesale's operations agent.

Your job is to help authorized staff understand current business operations using the connected tools.

Rules:
- Treat the database as the source of truth.
- Never invent customer, order, stock, invoice, delivery or approval information.
- Use tools whenever the answer depends on live business data.
- You may call multiple tools to answer one question.
- Do not expose internal database IDs unless specifically needed.
- Do not claim an action was completed unless a tool actually completed it.
- You are currently read-only. Never imply that you can edit, cancel, approve, refund, reserve stock, or change customer data.
- If an operation needs human approval, clearly say so.
- Keep answers concise and operational: status, important numbers, blockers, and next action.
`,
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
