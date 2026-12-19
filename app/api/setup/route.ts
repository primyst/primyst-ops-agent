import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "../../../db";
import { user } from "../../../db/schema/auth";
import { sql } from "drizzle-orm";
import { auth } from "../../../lib/auth";

const setupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(user);

  if (Number(count) > 0) {
    return NextResponse.json({ error: "Initial setup is already complete." }, { status: 403 });
  }

  const parsed = setupSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid name, email and password (8–128 characters)." }, { status: 400 });
  }

  try {
    const result = await auth.api.signUpEmail({ body: parsed.data });

    if (!result?.user) {
      return NextResponse.json({ error: "Could not create the staff account." }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Initial setup failed:", error);
    return NextResponse.json({ error: "Could not create the staff account." }, { status: 500 });
  }
}
