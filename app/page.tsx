import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { customers, intakeMessages, orders, products } from "../db/schema";
import { draftMessage, saveMessage } from "./actions";
import { confirmOrder } from "./confirm";
import { decideOrder } from "./decide";

export const dynamic = "force-dynamic";

const field = { display: "block", width: "100%", boxSizing: "border-box", padding: 12, marginBottom: 12, fontSize: 16 } as const;
const card = { borderTop: "1px solid #8884", padding: "12px 0" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const messages = await db.select().from(intakeMessages).orderBy(desc(intakeMessages.createdAt)).limit(20);
  const catalog = await db.select().from(products);
  const clients = await db.select().from(customers).where(eq(customers.status, "active"));
  const recent = await db.query.orders.findMany({ orderBy: desc(orders.createdAt), limit: 10 });
  const clientNames = new Map(clients.map((c) => [c.id, c.name]));

  return (
    <main>
      <h1>Order inbox</h1>
      {error && <p role="alert">⚠️ {error.slice(0, 200)}</p>}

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
        <article key={m.id} style={card}>
          <small>{m.channel} · {m.sender ?? "unknown"} · {m.status}</small>
          <p style={{ whiteSpace: "pre-wrap" }}>{m.rawText}</p>

          {(m.status === "received" || m.status === "failed") && (
            <form action={draftMessage}>
              <input type="hidden" name="id" value={m.id} />
              <button type="submit" style={field}>Draft order</button>
            </form>
          )}

          {m.status === "needs_review" && m.extraction && (
            <form action={confirmOrder}>
              <input type="hidden" name="messageId" value={m.id} />
              {m.extraction.issues.map((issue, i) => <p key={i}>⚠️ {issue}</p>)}

              <label>
                Customer (read as: {m.extraction.customerName ?? "unclear"})
                <select name="customerId" required defaultValue="" style={field}>
                  <option value="" disabled>Choose customer</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>

              {m.extraction.lines.map((line, i) => (
                <fieldset key={i} style={{ marginBottom: 12 }}>
                  <legend>{line.rawText}</legend>
                  <select name="productId" defaultValue={line.productId ?? ""} style={field}>
                    <option value="">Remove this line</option>
                    {catalog.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <input name="quantity" type="number" inputMode="numeric" min={1} defaultValue={line.quantity ?? ""} placeholder="Quantity" style={field} />
                </fieldset>
              ))}

              <button type="submit" style={field}>Confirm order</button>
            </form>
          )}
        </article>
      ))}

      <h2>Recent orders</h2>
      {recent.map((o) => (
        <article key={o.id} style={card}>
          <strong>{o.orderNumber}</strong> · {o.status === "draft" ? "held for approval" : o.status}
          <div>{clientNames.get(o.customerId) ?? "Inactive customer"} · {o.totalAmount}</div>
          {o.notes && <small>{o.notes}</small>}
          {o.status === "draft" && (
            <form action={decideOrder} style={{ marginTop: 8 }}>
              <input type="hidden" name="orderId" value={o.id} />
              <button type="submit" name="decision" value="approve" style={field}>Approve</button>
              <button type="submit" name="decision" value="reject" style={field}>Reject</button>
            </form>
          )}
        </article>
      ))}
    </main>
  );
}
