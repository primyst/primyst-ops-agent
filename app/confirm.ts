"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "../db";
import { activityLogs, approvals, customers, intakeMessages, inventory, orderItems, orders, products } from "../db/schema";
import { requireStaff } from "../lib/staff";

export async function confirmOrder(formData: FormData) {
  await requireStaff();

  const messageId = String(formData.get("messageId") ?? "");
  const customerId = String(formData.get("customerId") ?? "");
  const productIds = formData.getAll("productId").map(String);
  const quantities = formData.getAll("quantity").map(Number);

  // Merge repeated products; an empty product means "remove this line"
  const wanted = new Map<string, number>();
  let invalid = !customerId || productIds.length > 100;
  productIds.forEach((productId, i) => {
    if (!productId) return;
    const quantity = quantities[i] ?? 0;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000) invalid = true;
    wanted.set(productId, (wanted.get(productId) ?? 0) + quantity);
  });
  if (invalid || wanted.size === 0) {
    redirect("/?error=Choose a customer and give every line a whole quantity.");
  }

  await db.transaction(async (tx) => {
    // Claim the message first so it can't be confirmed twice
    const [claimed] = await tx
      .update(intakeMessages)
      .set({ status: "converted", customerId })
      .where(and(eq(intakeMessages.id, messageId), eq(intakeMessages.status, "needs_review")))
      .returning({ id: intakeMessages.id });
    if (!claimed) return;

    const [customer] = await tx.select().from(customers).where(eq(customers.id, customerId)).for("update");
    if (!customer || customer.status !== "active") throw new Error("Customer is not active.");

    const ids = [...wanted.keys()];
    const catalog = await tx.select().from(products).where(inArray(products.id, ids));
    if (catalog.length !== ids.length) throw new Error("Unknown product.");
    const stock = await tx.select().from(inventory)
      .where(inArray(inventory.productId, ids))
      .orderBy(asc(inventory.productId))
      .for("update");

    // Prices come from the database, never from the form or the AI
    const items = catalog.map((p) => ({ productId: p.id, name: p.name, quantity: wanted.get(p.id)!, unitPrice: p.unitPrice }));
    const cents = items.reduce((sum, i) => sum + Math.round(Number(i.unitPrice) * 100) * i.quantity, 0);
    const total = (cents / 100).toFixed(2);

    const reasons: string[] = [];
    const overCredit = cents > Math.round((Number(customer.creditLimit) - Number(customer.outstandingBalance)) * 100);
    if (overCredit) reasons.push("Over available credit");
    for (const item of items) {
      const onHand = stock.find((s) => s.productId === item.productId)?.quantityOnHand ?? 0;
      if (onHand < item.quantity) reasons.push(`Not enough stock: ${item.name}`);
    }
    const held = reasons.length > 0;

    const [order] = await tx.insert(orders).values({
      orderNumber: `ORD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      customerId,
      intakeMessageId: messageId,
      status: held ? "draft" : "confirmed",
      totalAmount: total,
      notes: held ? reasons.join("; ") : null,
    }).returning();

    await tx.insert(orderItems).values(items.map(({ name, ...item }) => ({ ...item, orderId: order!.id })));

    if (held) {
      await tx.insert(approvals).values({
        type: overCredit ? "credit_override" : "other",
        customerId,
        orderId: order!.id,
        reason: reasons.join("; "),
        requestedBy: "staff",
      });
    } else {
      for (const item of items) {
        await tx.update(inventory)
          .set({ quantityOnHand: sql`${inventory.quantityOnHand} - ${item.quantity}` })
          .where(eq(inventory.productId, item.productId));
      }
      await tx.update(customers)
        .set({ outstandingBalance: sql`${customers.outstandingBalance} + ${total}` })
        .where(eq(customers.id, customerId));
    }

    await tx.insert(activityLogs).values({
      actorType: "user",
      actorId: "staff",
      action: held ? "order_held" : "order_confirmed",
      entityType: "order",
      entityId: order!.id,
    });
  });

  revalidatePath("/");
  redirect("/");
}
