import { queueForSync } from "@/services/sync.service";

/**
 * Queue a record for cloud sync after a local write.
 * Call this after prisma.create/update/delete operations on important tables.
 *
 * Non-critical tables (audit_logs, sync_queue, notifications) are not synced.
 */

const SYNCABLE_TABLES = [
  "branches",
  "users",
  "categories",
  "products",
  "product_units",
  "suppliers",
  "product_suppliers",
  "batches",
  "inventory",
  "stock_adjustments",
  "inventory_transfers",
  "stock_receivings",
  "stock_receiving_items",
  "customers",
  "transactions",
  "transaction_items",
  "refunds",
  "discounts",
];

export async function syncAfterWrite(params: {
  branchId: string;
  table: string;
  id: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  data: Record<string, unknown>;
}): Promise<void> {
  if (!SYNCABLE_TABLES.includes(params.table)) return;

  try {
    await queueForSync({
      branchId: params.branchId,
      tableName: params.table,
      recordId: params.id,
      action: params.action,
      data: params.data,
    });
  } catch (error) {
    // Never let sync queueing failure break the main operation
    console.error("[Sync] Failed to queue:", error);
  }
}
