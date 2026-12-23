import {
  integer, jsonb, numeric, pgEnum, pgTable, text, timestamp,
  uniqueIndex, uuid, varchar,
} from "drizzle-orm/pg-core";

export const channel = pgEnum("channel", ["whatsapp", "email", "website", "manual"]);
export const intakeStatus = pgEnum("intake_status", ["received", "needs_review", "converted", "rejected", "failed"]);
export const customerStatus = pgEnum("customer_status", ["active", "suspended", "closed"]);
export const orderStatus = pgEnum("order_status", ["draft", "confirmed", "processing", "dispatched", "delivered", "cancelled"]);
export const approvalStatus = pgEnum("approval_status", ["pending", "approved", "rejected", "cancelled"]);
export const approvalType = pgEnum("approval_type", ["credit_override", "order_change", "other"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const money = (name: string) => numeric(name, { precision: 12, scale: 2 });

export const customers = pgTable("customers", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountNumber: varchar("account_number", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 40 }),
  creditLimit: money("credit_limit").notNull().default("0"),
  outstandingBalance: money("outstanding_balance").notNull().default("0"),
  status: customerStatus("status").notNull().default("active"),
  createdAt: createdAt(),
});

export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  sku: varchar("sku", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  // Words customers actually use for this product, e.g. "big rice"
  aliases: jsonb("aliases").$type<string[]>().notNull().default([]),
  unitPrice: money("unit_price").notNull(),
  createdAt: createdAt(),
});

export const inventory = pgTable("inventory", {
  productId: uuid("product_id").primaryKey().references(() => products.id),
  quantityOnHand: integer("quantity_on_hand").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Extraction = {
  customerName: string | null;
  lines: { rawText: string; productId: string | null; quantity: number | null }[];
  issues: string[];
};

// Every order from every channel lands here first
export const intakeMessages = pgTable("intake_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  channel: channel("channel").notNull(),
  externalId: varchar("external_id", { length: 200 }),
  sender: varchar("sender", { length: 320 }),
  rawText: text("raw_text").notNull(),
  extraction: jsonb("extraction").$type<Extraction>(),
  status: intakeStatus("status").notNull().default("received"),
  customerId: uuid("customer_id").references(() => customers.id),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("intake_channel_external_unique").on(t.channel, t.externalId)]);

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderNumber: varchar("order_number", { length: 32 }).notNull().unique(),
  customerId: uuid("customer_id").notNull().references(() => customers.id),
  // Unique, so one message can't become two orders
  intakeMessageId: uuid("intake_message_id").unique().references(() => intakeMessages.id),
  status: orderStatus("status").notNull().default("draft"),
  totalAmount: money("total_amount").notNull().default("0"),
  notes: text("notes"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id),
  quantity: integer("quantity").notNull(),
  unitPrice: money("unit_price").notNull(),
});

export const approvals = pgTable("approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: approvalType("type").notNull(),
  status: approvalStatus("status").notNull().default("pending"),
  customerId: uuid("customer_id").references(() => customers.id),
  orderId: uuid("order_id").references(() => orders.id),
  reason: text("reason").notNull(),
  requestedBy: varchar("requested_by", { length: 80 }).notNull(),
  reviewedBy: varchar("reviewed_by", { length: 80 }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorType: varchar("actor_type", { length: 20 }).notNull(),
  actorId: varchar("actor_id", { length: 100 }),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 50 }),
  entityId: uuid("entity_id"),
  metadata: text("metadata"),
  createdAt: createdAt(),
});

export * from "./auth";
