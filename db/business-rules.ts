import { and, eq, sql } from "drizzle-orm";
import { db } from "./index";
import {
  activityLogs,
  approvals,
  customers,
  inventory,
  orderItems,
  orders,
  products,
} from "./schema";

export type OrderCheckResult =
  | { allowed: true; reason: null }
  | { allowed: false; reason: string; requiresApproval: boolean };

export async function canConfirmOrder(orderId: string): Promise<OrderCheckResult> {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });

  if (!order) return { allowed: false, reason: "Order not found.", requiresApproval: false };
  if (order.status !== "draft" && order.status !== "confirmed") {
    return { allowed: false, reason: "Only draft or confirmed orders can proceed.", requiresApproval: false };
  }

  const customer = await db.query.customers.findFirst({
    where: eq(customers.id, order.customerId),
  });

  if (!customer || customer.status !== "active") {
    return { allowed: false, reason: "Customer is not active.", requiresApproval: false };
  }

  const availableCredit =
    Number(customer.creditLimit) - Number(customer.outstandingBalance);

  if (Number(order.totalAmount) > availableCredit) {
    return {
      allowed: false,
      reason: "Order exceeds the customer's available credit.",
      requiresApproval: true,
    };
  }

  const items = await db
    .select({
      sku: products.sku,
      productName: products.name,
      quantity: orderItems.quantity,
      quantityOnHand: inventory.quantityOnHand,
    })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .innerJoin(inventory, eq(inventory.productId, products.id))
    .where(eq(orderItems.orderId, order.id));

  const unavailable = items.find((item) => item.quantityOnHand < item.quantity);

  if (unavailable) {
    return {
      allowed: false,
      reason: `${unavailable.productName} (${unavailable.sku}) does not have enough stock.`,
      requiresApproval: true,
    };
  }

  return { allowed: true, reason: null };
}

export async function requestOrderApproval(input: {
  orderId: string;
  type: "credit_override" | "order_change" | "refund" | "address_change" | "other";
  reason: string;
  requestedBy: string;
}) {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, input.orderId),
  });

  if (!order) throw new Error("Order not found.");

  const existing = await db.query.approvals.findFirst({
    where: and(
      eq(approvals.orderId, input.orderId),
      eq(approvals.type, input.type),
      eq(approvals.status, "pending"),
    ),
  });

  if (existing) return existing;

  const [approval] = await db.insert(approvals).values({
    type: input.type,
    status: "pending",
    customerId: order.customerId,
    orderId: order.id,
    reason: input.reason,
    requestedBy: input.requestedBy,
  }).returning();

  return approval;
}

export async function decideApproval(input: {
  approvalId: string;
  decision: "approved" | "rejected";
  reviewedBy: string;
}) {
  return db.transaction(async (tx) => {
    const approval = await tx.query.approvals.findFirst({
      where: eq(approvals.id, input.approvalId),
    });

    if (!approval) throw new Error("Approval not found.");
    if (approval.status !== "pending") {
      throw new Error("Approval has already been decided.");
    }

    const [updated] = await tx
      .update(approvals)
      .set({
        status: input.decision,
        reviewedBy: input.reviewedBy,
        reviewedAt: new Date(),
      })
      .where(
        and(
          eq(approvals.id, input.approvalId),
          eq(approvals.status, "pending"),
        ),
      )
      .returning();

    if (!updated) throw new Error("Approval could not be updated.");

    await tx.insert(activityLogs).values({
      actorType: "user",
      actorId: input.reviewedBy,
      action: `approval_${input.decision}`,
      entityType: "approval",
      entityId: approval.id,
      metadata: JSON.stringify({
        type: approval.type,
        orderId: approval.orderId,
        customerId: approval.customerId,
      }),
    });

    return updated;
  });
}

export async function reserveOrderStock(orderId: string) {
  return db.transaction(async (tx) => {
    const items = await tx
      .select({
        productId: orderItems.productId,
        quantity: orderItems.quantity,
        quantityOnHand: inventory.quantityOnHand,
      })
      .from(orderItems)
      .innerJoin(inventory, eq(inventory.productId, orderItems.productId))
      .where(eq(orderItems.orderId, orderId));

    const unavailable = items.find((item) => item.quantityOnHand < item.quantity);
    if (unavailable) throw new Error("Insufficient stock.");

    for (const item of items) {
      await tx
        .update(inventory)
        .set({
          quantityOnHand: sql`quantity_on_hand - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(inventory.productId, item.productId),
            sql`quantity_on_hand >= ${item.quantity}`,
          ),
        );
    }

    return { orderId, reserved: true };
  });
}


export async function executeApprovedOrder(input: {
  approvalId: string;
  executedBy: string;
}) {
  return db.transaction(async (tx) => {
    const approval = await tx.query.approvals.findFirst({
      where: eq(approvals.id, input.approvalId),
    });

    if (!approval) throw new Error("Approval not found.");
    if (approval.status !== "approved") {
      throw new Error("Approval must be approved before execution.");
    }
    if (approval.type !== "credit_override" || !approval.orderId) {
      throw new Error("This approval does not support automatic order execution.");
    }

    const existingExecution = await tx.query.activityLogs.findFirst({
      where: and(
        eq(activityLogs.action, "order_stock_reserved"),
        eq(activityLogs.entityId, approval.orderId),
      ),
    });

    if (existingExecution) throw new Error("This order has already been executed.");

    const order = await tx.query.orders.findFirst({
      where: eq(orders.id, approval.orderId),
    });

    if (!order) throw new Error("Order not found.");
    if (order.status !== "draft" && order.status !== "confirmed") {
      throw new Error("Order is no longer eligible for execution.");
    }

    const items = await tx
      .select({
        productId: orderItems.productId,
        quantity: orderItems.quantity,
        quantityOnHand: inventory.quantityOnHand,
      })
      .from(orderItems)
      .innerJoin(inventory, eq(inventory.productId, orderItems.productId))
      .where(eq(orderItems.orderId, order.id));

    const unavailable = items.find((item) => item.quantityOnHand < item.quantity);
    if (unavailable) throw new Error("Insufficient stock.");

    for (const item of items) {
      const updated = await tx
        .update(inventory)
        .set({
          quantityOnHand: sql`quantity_on_hand - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(inventory.productId, item.productId),
            sql`quantity_on_hand >= ${item.quantity}`,
          ),
        )
        .returning({ productId: inventory.productId });

      if (updated.length === 0) {
        throw new Error("Stock changed before execution could complete.");
      }
    }

    await tx
      .update(orders)
      .set({ status: "confirmed", updatedAt: new Date() })
      .where(eq(orders.id, order.id));

    await tx.insert(activityLogs).values({
      actorType: "user",
      actorId: input.executedBy,
      action: "order_stock_reserved",
      entityType: "order",
      entityId: order.id,
      metadata: JSON.stringify({
        approvalId: approval.id,
        orderNumber: order.orderNumber,
      }),
    });

    return { orderId: order.id, orderNumber: order.orderNumber, executed: true };
  });
}
