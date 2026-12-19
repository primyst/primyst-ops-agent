import { z } from "zod";
import { askPrimystWholesale } from "../../../agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
});

function isAuthorized(request: Request) {
  const expected = process.env.AGENT_API_KEY;
  const provided = request.headers.get("authorization");

  return Boolean(
    expected &&
      provided?.startsWith("Bearer ") &&
      provided.slice(7) === expected,
  );
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { error: "Invalid request. Provide a prompt up to 2,000 characters." },
        { status: 400 },
      );
    }

    const result = await askPrimystWholesale(parsed.data.prompt);

    return Response.json({
      answer: result.text,
      steps: result.steps,
    });
  } catch (error) {
    console.error("agent request failed", error);

    return Response.json(
      { error: "The operations agent could not complete the request." },
      { status: 500 },
    );
  }
}
