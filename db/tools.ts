import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "./index";
import {
  approvals,
  customers,
  deliveries,
  inventory,
  invoices,
  orderItems,
  orders,
  products,
} from "./schema";

export async function getCustomer(input: {
  accountNumber?: string;
  name?: string;
}) {
  if (!input.accountNumber && !input.name) {
    throw new Error("accountNumber or name is required");
  }

  const customer = await db.query.customers.findFirst({
    where: input.accountNumber
      ? eq(customers.accountNumber, input.accountNumber)
      : ilike(customers.name, input.name!),
  });

  if (!customer) return null;

  return {
    id: customer.id,
    accountNumber: customer.accountNumber,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    creditLimit: customer.creditLimit,
    outstandingBalance: customer.outstandingBalance,
    availableCredit: (
      Number(customer.creditLimit) - Number(customer.outstandingBalance)
    ).toFixed(2),
    status: customer.status,
  };
}

export async function getOrder(input: {
  orderNumber: string;
}) {
  const order = await db.query.orders.findFirst({
    where: eq(orders.orderNumber, input.orderNumber),
  });

  if (!order) return null;

  const [customer, items, delivery, invoice] = await Promise.all([
    db.query.customers.findFirst({
      where: eq(customers.id, order.customerId),
      columns: { id: true, accountNumber: true, name: true },
    }),
    db
      .select({
        sku: products.sku,
        productName: products.name,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
      })
      .from(orderItems)
      .innerJoin(products, eq(products.id, orderItems.productId))
      .where(eq(orderItems.orderId, order.id)),
    db.query.deliveries.findFirst({
      where: eq(deliveries.orderId, order.id),
      orderBy: [desc(deliveries.createdAt)],
    }),
    db.query.invoices.findFirst({
      where: eq(invoices.orderId, order.id),
      orderBy: [desc(invoices.createdAt)],
    }),
  ]);

  return {
    orderNumber: order.orderNumber,
    customer,
    status: order.status,
    paymentStatus: order.paymentStatus,
    requestedDeliveryDate: order.requestedDeliveryDate,
    totalAmount: order.totalAmount,
    notes: order.notes,
    items,
    delivery: delivery
      ? {
          carrier: delivery.carrier,
          trackingNumber: delivery.trackingNumber,
          status: delivery.status,
          estimatedDeliveryAt: delivery.estimatedDeliveryAt,
          deliveredAt: delivery.deliveredAt,
        }
      : null,
    invoice: invoice
      ? {
          invoiceNumber: invoice.invoiceNumber,
          amount: invoice.amount,
          amountPaid: invoice.amountPaid,
          dueDate: invoice.dueDate,
          status: invoice.status,
        }
      : null,
  };
}

export async function checkInventory(input: {
  sku?: string;
  productName?: string;
}) {
  if (!input.sku && !input.productName) {
    throw new Error("sku or productName is required");
  }

  const rows = await db
    .select({
      sku: products.sku,
      productName: products.name,
      unitPrice: products.unitPrice,
      productStatus: products.status,
      quantityOnHand: inventory.quantityOnHand,
      reorderLevel: inventory.reorderLevel,
    })
    .from(products)
    .innerJoin(inventory, eq(inventory.productId, products.id))
    .where(
      input.sku
        ? eq(products.sku, input.sku)
        : ilike(products.name, input.productName!),
    );

  return rows.map((row) => ({
    ...row,
    stockState:
      row.quantityOnHand === 0
        ? "out_of_stock"
        : row.quantityOnHand <= row.reorderLevel
          ? "low_stock"
          : "in_stock",
  }));
}

export async function getInventoryAlerts() {
  const rows = await db
    .select({
      sku: products.sku,
      productName: products.name,
      unitPrice: products.unitPrice,
      productStatus: products.status,
      quantityOnHand: inventory.quantityOnHand,
      reorderLevel: inventory.reorderLevel,
    })
    .from(products)
    .innerJoin(inventory, eq(inventory.productId, products.id))
    .where(
      or(
        eq(inventory.quantityOnHand, 0),
        and(
          eq(products.status, "active"),
          // The SQL condition below is represented with the query result
          // filtering because Drizzle's typed comparison is not needed here.
        ),
      ),
    );

  return rows
    .filter(
      (row) =>
        row.quantityOnHand === 0 ||
        (row.productStatus === "active" &&
          row.quantityOnHand <= row.reorderLevel),
    )
    .map((row) => ({
      ...row,
      stockState:
        row.quantityOnHand === 0 ? "out_of_stock" : "low_stock",
    }));
}

export async function getInvoice(input: {
  invoiceNumber: string;
}) {
  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.invoiceNumber, input.invoiceNumber),
  });

  if (!invoice) return null;

  const customer = await db.query.customers.findFirst({
    where: eq(customers.id, invoice.customerId),
    columns: { accountNumber: true, name: true },
  });

  return {
    invoiceNumber: invoice.invoiceNumber,
    customer,
    amount: invoice.amount,
    amountPaid: invoice.amountPaid,
    balanceDue: (
      Number(invoice.amount) - Number(invoice.amountPaid)
    ).toFixed(2),
    dueDate: invoice.dueDate,
    status: invoice.status,
  };
}

export async function listPendingApprovals() {
  return db
    .select({
      id: approvals.id,
      type: approvals.type,
      reason: approvals.reason,
      requestedBy: approvals.requestedBy,
      createdAt: approvals.createdAt,
      orderNumber: orders.orderNumber,
      customerName: customers.name,
    })
    .from(approvals)
    .leftJoin(orders, eq(orders.id, approvals.orderId))
    .leftJoin(customers, eq(customers.id, approvals.customerId))
    .where(eq(approvals.status, "pending"))
    .orderBy(approvals.createdAt);
}
