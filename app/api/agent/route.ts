import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "../../../lib/auth";
import { askPrimystWholesale } from "../../../agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
});

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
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
    console.error("agent request failed", {
      userId: session.user.id,
      error,
    });

    return Response.json(
      { error: "The operations agent could not complete the request." },
      { status: 500 },
    );
  }
}
