"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { extractOrder } from "../agent/extract";
import { db } from "../db";
import { intakeMessages } from "../db/schema";
import { requireStaff } from "../lib/staff";

const channels = ["whatsapp", "email", "manual"] as const;

export async function saveMessage(formData: FormData) {
  await requireStaff();

  const channel = channels.find((c) => c === formData.get("channel"));
  const sender = String(formData.get("sender") ?? "").trim().slice(0, 320);
  const rawText = String(formData.get("rawText") ?? "").trim();
  if (!channel || !rawText || rawText.length > 4000) return;

  await db.insert(intakeMessages).values({ channel, sender: sender || null, rawText });
  revalidatePath("/");
}

export async function draftMessage(formData: FormData) {
  await requireStaff();

  const id = String(formData.get("id") ?? "");
  const [message] = await db
    .select()
    .from(intakeMessages)
    .where(and(eq(intakeMessages.id, id), inArray(intakeMessages.status, ["received", "failed"])));
  if (!message) return;

  try {
    const extraction = await extractOrder(message.rawText);
    await db.update(intakeMessages).set({ extraction, status: "needs_review" }).where(eq(intakeMessages.id, id));
  } catch (error) {
    console.error("extraction failed", error);
    await db.update(intakeMessages).set({ status: "failed" }).where(eq(intakeMessages.id, id));
  }
  revalidatePath("/");
}
