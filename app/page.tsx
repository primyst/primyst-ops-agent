import { desc } from "drizzle-orm";
import { db } from "../db";
import { intakeMessages, products } from "../db/schema";
import { draftMessage, saveMessage } from "./actions";

export const dynamic = "force-dynamic";

const field = { display: "block", width: "100%", boxSizing: "border-box", padding: 12, marginBottom: 12, fontSize: 16 } as const;

export default async function Page() {
  const messages = await db.select().from(intakeMessages).orderBy(desc(intakeMessages.createdAt)).limit(20);
  const catalog = await db.select().from(products);
  const names = new Map(catalog.map((p) => [p.id, p.name]));

  return (
    <main>
      <h1>Order inbox</h1>

      <form action={saveMessage}>
        <select name="channel" style={field}>
          <option value="whatsapp">WhatsApp</option>
          <option value="email">Email</option>
          <option value="manual">Manual</option>
        </select>
        <input name="sender" placeholder="Sender (name, number or email)" maxLength={320} style={field} />
        <textarea name="rawText" required maxLength={4000} rows={6} placeholder="Paste the order here" style={field} />
        <button type="submit" style={field}>Save to inbox</button>
      </form>

      {messages.map((m) => (
        <article key={m.id} style={{ borderTop: "1px solid #8884", padding: "12px 0" }}>
          <small>{m.channel} · {m.sender ?? "unknown"} · {m.status}</small>
          <p style={{ whiteSpace: "pre-wrap" }}>{m.rawText}</p>

          {m.extraction && (
            <>
              <strong>{m.extraction.customerName ?? "Customer unclear"}</strong>
              <ul>
                {m.extraction.lines.map((line, i) => (
                  <li key={i}>{line.quantity ?? "?"} × {names.get(line.productId ?? "") ?? `Unmatched: ${line.rawText}`}</li>
                ))}
              </ul>
              {m.extraction.issues.map((issue, i) => (
                <p key={i}>⚠️ {issue}</p>
              ))}
            </>
          )}

          {(m.status === "received" || m.status === "failed") && (
            <form action={draftMessage}>
              <input type="hidden" name="id" value={m.id} />
              <button type="submit" style={field}>Draft order</button>
            </form>
          )}
        </article>
      ))}
    </main>
  );
}
