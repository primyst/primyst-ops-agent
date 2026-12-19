import { tool } from "ai";
import { z } from "zod";
import {
  checkInventory,
  getCustomer,
  getInvoice,
  getInventoryAlerts,
  getOrder,
  listPendingApprovals,
} from "../db/tools";
import { canConfirmOrder } from "../db/business-rules";

export const agentTools = {
  getCustomer: tool({
    description: "Look up a wholesale customer by account number or name.",
    inputSchema: z.object({
      accountNumber: z.string().optional(),
      name: z.string().optional(),
    }),
    execute: getCustomer,
  }),

  getOrder: tool({
    description: "Retrieve an order with customer, items, delivery and invoice details.",
    inputSchema: z.object({
      orderNumber: z.string(),
    }),
    execute: getOrder,
  }),

  checkInventory: tool({
    description: "Check current stock, reorder level and stock state for a specific SKU or product.",
    inputSchema: z.object({
      sku: z.string().optional(),
      productName: z.string().optional(),
    }),
    execute: checkInventory,
  }),

  getInventoryAlerts: tool({
    description: "List every active product that is low in stock or out of stock. Use this for broad inventory-status questions without requiring a SKU.",
    inputSchema: z.object({}),
    execute: getInventoryAlerts,
  }),

  getInvoice: tool({
    description: "Retrieve an invoice, payment amount, balance due, due date and status.",
    inputSchema: z.object({
      invoiceNumber: z.string(),
    }),
    execute: getInvoice,
  }),

  listPendingApprovals: tool({
    description: "List business approvals that are currently waiting for review.",
    inputSchema: z.object({}),
    execute: listPendingApprovals,
  }),

  canConfirmOrder: tool({
    description: "Check whether an order can proceed based on customer status, available credit and stock. This does not change any data.",
    inputSchema: z.object({
      orderId: z.string().uuid(),
    }),
    execute: ({ orderId }) => canConfirmOrder(orderId),
  }),
};
