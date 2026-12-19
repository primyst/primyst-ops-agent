CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE "customer_status" AS ENUM ('active', 'suspended', 'closed');
CREATE TYPE "product_status" AS ENUM ('active', 'discontinued');
CREATE TYPE "order_status" AS ENUM ('draft', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled');
CREATE TYPE "payment_status" AS ENUM ('unpaid', 'partially_paid', 'paid', 'overdue');
CREATE TYPE "invoice_status" AS ENUM ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void');
CREATE TYPE "delivery_status" AS ENUM ('pending', 'in_transit', 'delivered', 'delayed', 'failed');
CREATE TYPE "approval_status" AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE "approval_type" AS ENUM ('credit_override', 'order_change', 'refund', 'address_change', 'other');

CREATE TABLE "customers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "account_number" varchar(32) NOT NULL UNIQUE,
  "name" varchar(160) NOT NULL,
  "email" varchar(320),
  "phone" varchar(40),
  "credit_limit" numeric(12,2) NOT NULL DEFAULT '0',
  "outstanding_balance" numeric(12,2) NOT NULL DEFAULT '0',
  "status" customer_status NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "products" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "sku" varchar(40) NOT NULL UNIQUE,
  "name" varchar(160) NOT NULL,
  "description" text,
  "unit_price" numeric(12,2) NOT NULL,
  "status" product_status NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "inventory" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "product_id" uuid NOT NULL UNIQUE REFERENCES "products"("id") ON DELETE RESTRICT,
  "quantity_on_hand" integer NOT NULL DEFAULT 0 CHECK ("quantity_on_hand" >= 0),
  "reorder_level" integer NOT NULL DEFAULT 0 CHECK ("reorder_level" >= 0),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_number" varchar(32) NOT NULL UNIQUE,
  "customer_id" uuid NOT NULL REFERENCES "customers"("id") ON DELETE RESTRICT,
  "status" order_status NOT NULL DEFAULT 'draft',
  "payment_status" payment_status NOT NULL DEFAULT 'unpaid',
  "requested_delivery_date" timestamptz,
  "total_amount" numeric(12,2) NOT NULL DEFAULT '0',
  "notes" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "order_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE RESTRICT,
  "quantity" integer NOT NULL CHECK ("quantity" > 0),
  "unit_price" numeric(12,2) NOT NULL
);

CREATE TABLE "invoices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "invoice_number" varchar(32) NOT NULL UNIQUE,
  "customer_id" uuid NOT NULL REFERENCES "customers"("id") ON DELETE RESTRICT,
  "order_id" uuid REFERENCES "orders"("id") ON DELETE RESTRICT,
  "amount" numeric(12,2) NOT NULL CHECK ("amount" >= 0),
  "amount_paid" numeric(12,2) NOT NULL DEFAULT '0' CHECK ("amount_paid" >= 0),
  "due_date" timestamptz NOT NULL,
  "status" invoice_status NOT NULL DEFAULT 'issued',
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "invoice_id" uuid NOT NULL REFERENCES "invoices"("id") ON DELETE RESTRICT,
  "amount" numeric(12,2) NOT NULL CHECK ("amount" > 0),
  "reference" varchar(80) NOT NULL UNIQUE,
  "paid_at" timestamptz NOT NULL
);

CREATE TABLE "deliveries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE RESTRICT,
  "carrier" varchar(100),
  "tracking_number" varchar(100),
  "status" delivery_status NOT NULL DEFAULT 'pending',
  "estimated_delivery_at" timestamptz,
  "delivered_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "approvals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "type" approval_type NOT NULL,
  "status" approval_status NOT NULL DEFAULT 'pending',
  "customer_id" uuid REFERENCES "customers"("id") ON DELETE RESTRICT,
  "order_id" uuid REFERENCES "orders"("id") ON DELETE RESTRICT,
  "reason" text NOT NULL,
  "requested_by" varchar(80) NOT NULL,
  "reviewed_by" varchar(80),
  "reviewed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "activity_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "actor_type" varchar(20) NOT NULL,
  "actor_id" varchar(100),
  "action" varchar(100) NOT NULL,
  "entity_type" varchar(50),
  "entity_id" uuid,
  "metadata" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "conversations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "customer_id" uuid REFERENCES "customers"("id") ON DELETE SET NULL,
  "channel" varchar(30) NOT NULL,
  "external_reference" varchar(160),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "orders_customer_id_idx" ON "orders" ("customer_id");
CREATE INDEX "order_items_order_id_idx" ON "order_items" ("order_id");
CREATE INDEX "invoices_customer_id_idx" ON "invoices" ("customer_id");
CREATE INDEX "invoices_order_id_idx" ON "invoices" ("order_id");
CREATE INDEX "payments_invoice_id_idx" ON "payments" ("invoice_id");
CREATE INDEX "deliveries_order_id_idx" ON "deliveries" ("order_id");
CREATE INDEX "approvals_status_idx" ON "approvals" ("status");
CREATE INDEX "activity_logs_entity_idx" ON "activity_logs" ("entity_type", "entity_id");
CREATE INDEX "conversations_customer_id_idx" ON "conversations" ("customer_id");
