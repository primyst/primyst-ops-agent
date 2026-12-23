"use server";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "../db";
import { activityLogs, approvals, customers, inventory, orderItems, orders } from "../db/schema";
import { requireStaff } from "../lib/staff";

export async function decideOrder(formData: FormData) {
  await requireStaff();

  const orderId = String(formData.get("orderId") ?? "");
  const decision = formData.get("decision");
  if (decision !== "approve" && decision !== "reject") return;
  const approve = decision === "approve";

  const problem = await db.transaction(async (tx) => {
    // Lock the order so two taps can't both act on it
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order || order.status !== "draft") return "This order was already decided.";

    if (approve) {
      const [customer] = await tx.select().from(customers).where(eq(customers.id, order.customerId)).for("update");
      if (!customer || customer.status !== "active") return "Customer is not active.";

      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      const stock = await tx.select().from(inventory)
        .where(inArray(inventory.productId, items.map((i) => i.productId)))
        .orderBy(asc(inventory.productId))
        .for("update");

      // Approval can override credit, but it can't create stock
      const short = items.some((i) => (stock.find((s) => s.productId === i.productId)?.quantityOnHand ?? 0) < i.quantity);
      if (short) return "Not enough stock to approve this order.";

      for (const item of items) {
        await tx.update(inventory)
          .set({ quantityOnHand: sql`${inventory.quantityOnHand} - ${item.quantity}` })
          .where(eq(inventory.productId, item.productId));
      }
      await tx.update(customers)
        .set({ outstandingBalance: sql`${customers.outstandingBalance} + ${order.totalAmount}` })
        .where(eq(customers.id, order.customerId));
    }

    await tx.update(orders)
      .set({ status: approve ? "confirmed" : "cancelled", updatedAt: new Date() })
      .where(eq(orders.id, orderId));
    await tx.update(approvals)
      .set({ status: approve ? "approved" : "rejected", reviewedBy: "staff", reviewedAt: new Date() })
      .where(and(eq(approvals.orderId, orderId), eq(approvals.status, "pending")));
    await tx.insert(activityLogs).values({
      actorType: "user",
      actorId: "staff",
      action: approve ? "order_approved" : "order_rejected",
      entityType: "order",
      entityId: orderId,
    });
    return null;
  });

  revalidatePath("/");
  redirect(problem ? `/?error=${encodeURIComponent(problem)}` : "/");
}
