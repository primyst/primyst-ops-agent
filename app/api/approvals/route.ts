import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "../../../lib/auth";
import { decideApproval } from "../../../db/business-rules";
import { listPendingApprovals } from "../../../db/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const decisionSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
});

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    return Response.json({ approvals: await listPendingApprovals() });
  } catch (error) {
    console.error("approval list failed", { userId: session.user.id, error });
    return Response.json({ error: "Could not load approvals." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const parsed = decisionSchema.safeParse(await request.json());

    if (!parsed.success) {
      return Response.json({ error: "Invalid approval decision." }, { status: 400 });
    }

    const approval = await decideApproval({
      approvalId: parsed.data.approvalId,
      decision: parsed.data.decision,
      reviewedBy: session.user.id,
    });

    return Response.json({ approval });
  } catch (error) {
    console.error("approval decision failed", { userId: session.user.id, error });
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not update approval." },
      { status: 400 },
    );
  }
}
