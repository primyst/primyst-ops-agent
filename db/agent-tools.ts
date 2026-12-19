import { z } from "zod";
import {
  checkInventory,
  getCustomer,
  getInvoice,
  getOrder,
  listPendingApprovals,
} from "./tools";
import {
  canConfirmOrder,
  requestOrderApproval,
  reserveOrderStock,
} from "./business-rules";

export const agentToolDefinitions = {
  getCustomer: {
    description: "Look up a wholesale customer by account number or exact name.",
    inputSchema: z.object({
      accountNumber: z.string().optional(),
      name: z.string().optional(),
    }),
    execute: getCustomer,
  },

  getOrder: {
    description: "Retrieve an order with customer, items, delivery and invoice details.",
    inputSchema: z.object({
      orderNumber: z.string(),
    }),
    execute: getOrder,
  },

  checkInventory: {
    description: "Check current stock, reorder level and stock state for a SKU or product.",
    inputSchema: z.object({
      sku: z.string().optional(),
      productName: z.string().optional(),
    }),
    execute: checkInventory,
  },

  getInvoice: {
    description: "Retrieve an invoice, payment amount, balance due, due date and status.",
    inputSchema: z.object({
      invoiceNumber: z.string(),
    }),
    execute: getInvoice,
  },

  listPendingApprovals: {
    description: "List business approvals that are currently waiting for review.",
    inputSchema: z.object({}),
    execute: listPendingApprovals,
  },

  canConfirmOrder: {
    description: "Check whether an order can proceed based on customer status, credit and stock.",
    inputSchema: z.object({
      orderId: z.string().uuid(),
    }),
    execute: canConfirmOrder,
  },

  requestOrderApproval: {
    description: "Create a pending approval when an operation needs human review.",
    inputSchema: z.object({
      orderId: z.string().uuid(),
      type: z.enum(["credit_override", "order_change", "refund", "address_change", "other"]),
      reason: z.string().min(5).max(500),
      requestedBy: z.string().min(1).max(80),
    }),
    execute: requestOrderApproval,
  },

  reserveOrderStock: {
    description: "Reserve stock for an order after business checks have passed.",
    inputSchema: z.object({
      orderId: z.string().uuid(),
    }),
    execute: reserveOrderStock,
  },
};
