import { desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { intakeMessages } from "../db/schema";

export const dynamic = "force-dynamic";

const channels = ["whatsapp", "email", "manual"] as const;

async function saveMessage(formData: FormData) {
  "use server";

  const channel = channels.find((c) => c === formData.get("channel"));
  const sender = String(formData.get("sender") ?? "").trim();
  const rawText = String(formData.get("rawText") ?? "").trim();
  if (!channel || !rawText) return;

  await db.insert(intakeMessages).values({ channel, sender: sender || null, rawText });
  revalidatePath("/");
}

const field = { display: "block", width: "100%", boxSizing: "border-box", padding: 12, marginBottom: 12, fontSize: 16 } as const;

export default async function Page() {
  const messages = await db
    .select()
    .from(intakeMessages)
    .orderBy(desc(intakeMessages.createdAt))
    .limit(20);

  return (
    <main>
      <h1>Order inbox</h1>

      <form action={saveMessage}>
        <select name="channel" style={field}>
          {channels.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input name="sender" placeholder="Sender (name, number or email)" maxLength={320} style={field} />
        <textarea name="rawText" required rows={6} placeholder="Paste the order here" style={field} />
        <button type="submit" style={field}>Save to inbox</button>
      </form>

      {messages.map((m) => (
        <article key={m.id} style={{ borderTop: "1px solid #8884", padding: "12px 0" }}>
          <small>{m.channel} · {m.sender ?? "unknown"} · {m.status}</small>
          <p style={{ whiteSpace: "pre-wrap" }}>{m.rawText}</p>
        </article>
      ))}
    </main>
  );
}

