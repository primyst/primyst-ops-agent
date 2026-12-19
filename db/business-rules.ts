import { and, eq, sql } from "drizzle-orm";
import { db } from "./index";
import { approvals, customers, inventory, orderItems, orders, products } from "./schema";

export type OrderCheckResult =
  | { allowed: true; reason: null }
  | { allowed: false; reason: string; requiresApproval: boolean };

export async function canConfirmOrder(orderId: string): Promise<OrderCheckResult> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
  });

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
