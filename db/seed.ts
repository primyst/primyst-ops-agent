import "dotenv/config";
import { db, sql } from "./index";
import {
  approvals, customers, deliveries, inventory, invoices,
  orderItems, orders, payments, products,
} from "./schema";

async function seed() {
  await db.transaction(async (tx) => {
    await tx.delete(payments);
    await tx.delete(deliveries);
    await tx.delete(approvals);
    await tx.delete(invoices);
    await tx.delete(orderItems);
    await tx.delete(orders);
    await tx.delete(inventory);
    await tx.delete(products);
    await tx.delete(customers);

    const [greenfield, riverside, oakline] = await tx.insert(customers).values([
      {
        accountNumber: "CUS-1001",
        name: "Greenfield Grocers Ltd",
        email: "accounts@greenfieldgrocers.example",
        phone: "+44 20 7946 1001",
        creditLimit: "10000.00",
        outstandingBalance: "7850.00",
      },
      {
        accountNumber: "CUS-1002",
        name: "Riverside Market",
        email: "orders@riversidemarket.example",
        phone: "+44 20 7946 1002",
        creditLimit: "15000.00",
        outstandingBalance: "3200.00",
      },
      {
        accountNumber: "CUS-1003",
        name: "Oakline Stores",
        email: "buying@oaklinestores.example",
        phone: "+44 20 7946 1003",
        creditLimit: "5000.00",
        outstandingBalance: "4900.00",
      },
    ]).returning();

    const [coffee, tea, cereal, oil, juice] = await tx.insert(products).values([
      { sku: "SKU-101", name: "Arabica Coffee 1kg", description: "Wholesale case of premium coffee", unitPrice: "42.00" },
      { sku: "SKU-102", name: "English Breakfast Tea 80ct", description: "Wholesale tea box", unitPrice: "18.50" },
      { sku: "SKU-103", name: "Wholegrain Cereal 500g", description: "Retail cereal pack", unitPrice: "12.00" },
      { sku: "SKU-104", name: "Sunflower Oil 1L", description: "Wholesale cooking oil", unitPrice: "9.75" },
      { sku: "SKU-105", name: "Orange Juice 1L", description: "Wholesale juice bottle", unitPrice: "19.00" },
    ]).returning();

    await tx.insert(inventory).values([
      { productId: coffee.id, quantityOnHand: 120, reorderLevel: 40 },
      { productId: tea.id, quantityOnHand: 250, reorderLevel: 80 },
      { productId: cereal.id, quantityOnHand: 18, reorderLevel: 30 },
      { productId: oil.id, quantityOnHand: 0, reorderLevel: 50 },
      { productId: juice.id, quantityOnHand: 75, reorderLevel: 25 },
    ]);

    const [order1048, order1049, order1050] = await tx.insert(orders).values([
      {
        orderNumber: "ORD-1048",
        customerId: greenfield.id,
        status: "processing",
        paymentStatus: "partially_paid",
        requestedDeliveryDate: new Date("2026-12-22T10:00:00Z"),
        totalAmount: "930.00",
        notes: "Priority retail replenishment",
      },
      {
        orderNumber: "ORD-1049",
        customerId: riverside.id,
        status: "confirmed",
        paymentStatus: "paid",
        requestedDeliveryDate: new Date("2026-12-23T10:00:00Z"),
        totalAmount: "564.00",
      },
      {
        orderNumber: "ORD-1050",
        customerId: oakline.id,
        status: "confirmed",
        paymentStatus: "unpaid",
        requestedDeliveryDate: new Date("2026-12-24T10:00:00Z"),
        totalAmount: "485.00",
        notes: "Credit review may be required for additional items",
      },
    ]).returning();

    await tx.insert(orderItems).values([
      { orderId: order1048.id, productId: coffee.id, quantity: 10, unitPrice: "42.00" },
      { orderId: order1048.id, productId: tea.id, quantity: 20, unitPrice: "18.50" },
      { orderId: order1048.id, productId: cereal.id, quantity: 20, unitPrice: "12.00" },
      { orderId: order1049.id, productId: coffee.id, quantity: 8, unitPrice: "42.00" },
      { orderId: order1049.id, productId: juice.id, quantity: 12, unitPrice: "19.00" },
      { orderId: order1050.id, productId: tea.id, quantity: 10, unitPrice: "18.50" },
      { orderId: order1050.id, productId: oil.id, quantity: 30, unitPrice: "10.00" },
    ]);

    const [invoice1048, invoice1049, invoice1050] = await tx.insert(invoices).values([
      {
        invoiceNumber: "INV-1048",
        customerId: greenfield.id,
        orderId: order1048.id,
        amount: "930.00",
        amountPaid: "400.00",
        dueDate: new Date("2026-12-28T00:00:00Z"),
        status: "partially_paid",
      },
      {
        invoiceNumber: "INV-1049",
        customerId: riverside.id,
        orderId: order1049.id,
        amount: "564.00",
        amountPaid: "564.00",
        dueDate: new Date("2026-12-20T00:00:00Z"),
        status: "paid",
      },
      {
        invoiceNumber: "INV-1050",
        customerId: oakline.id,
        orderId: order1050.id,
        amount: "485.00",
        amountPaid: "0.00",
        dueDate: new Date("2026-12-15T00:00:00Z"),
        status: "overdue",
      },
    ]).returning();

    await tx.insert(payments).values([
      {
        invoiceId: invoice1048.id,
        amount: "400.00",
        reference: "PAY-GB-4001",
        paidAt: new Date("2026-12-17T14:00:00Z"),
      },
      {
        invoiceId: invoice1049.id,
        amount: "564.00",
        reference: "PAY-RM-5641",
        paidAt: new Date("2026-12-18T11:30:00Z"),
      },
    ]);

    await tx.insert(deliveries).values([
      {
        orderId: order1048.id,
        carrier: "ParcelForce",
        trackingNumber: "PF1048GB",
        status: "in_transit",
        estimatedDeliveryAt: new Date("2026-12-22T16:00:00Z"),
      },
      {
        orderId: order1049.id,
        carrier: "DHL",
        trackingNumber: "DHL1049RM",
        status: "pending",
        estimatedDeliveryAt: new Date("2026-12-23T16:00:00Z"),
      },
      {
        orderId: order1050.id,
        carrier: null,
        trackingNumber: null,
        status: "pending",
        estimatedDeliveryAt: new Date("2026-12-24T16:00:00Z"),
      },
    ]);

    await tx.insert(approvals).values([
      {
        type: "credit_override",
        status: "pending",
        customerId: greenfield.id,
        orderId: order1048.id,
        reason: "Potential additional order would exceed available customer credit.",
        requestedBy: "ops-agent",
      },
      {
        type: "order_change",
        status: "pending",
        customerId: oakline.id,
        orderId: order1050.id,
        reason: "Customer requested an out-of-stock substitution.",
        requestedBy: "ops-agent",
      },
    ]);
  });

  console.log("Primyst Wholesale seed complete.");
  await sql.end();
}

seed().catch(async (error) => {
  console.error(error);
  await sql.end();
  process.exit(1);
});
