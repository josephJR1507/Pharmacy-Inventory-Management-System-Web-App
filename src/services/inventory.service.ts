import { prisma } from "@/lib/db";
import { syncAfterWrite } from "@/lib/sync-helper";
import type { AdjustmentType } from "@/generated/prisma/enums";

/**
 * Deducts stock using FIFO — oldest batches (by receivedAt) are consumed first.
 * quantity is always in BASE units.
 * Returns the batch deductions made, or throws if insufficient stock.
 */
export async function deductStockFIFO(
  productId: string,
  branchId: string,
  quantity: number
): Promise<{ batchId: string; quantityDeducted: number }[]> {
  const batches = await prisma.batch.findMany({
    where: {
      productId,
      branchId,
      quantityRemaining: { gt: 0 },
    },
    orderBy: [{ expirationDate: "asc" }, { receivedAt: "asc" }],
  });

  let remaining = quantity;
  const deductions: { batchId: string; quantityDeducted: number }[] = [];

  for (const batch of batches) {
    if (remaining <= 0) break;

    const deduct = Math.min(batch.quantityRemaining, remaining);
    deductions.push({ batchId: batch.id, quantityDeducted: deduct });
    remaining -= deduct;
  }

  if (remaining > 0) {
    throw new Error(
      `Insufficient stock: need ${quantity} base units, only ${quantity - remaining} available`
    );
  }

  // Apply deductions
  for (const d of deductions) {
    await prisma.batch.update({
      where: { id: d.batchId },
      data: { quantityRemaining: { decrement: d.quantityDeducted } },
    });
  }

  // Update inventory aggregate
  await prisma.inventory.updateMany({
    where: { productId, branchId },
    data: { quantity: { decrement: quantity } },
  });

  return deductions;
}

/**
 * Adds stock by creating a batch and updating the inventory aggregate.
 * quantity is always in BASE units.
 */
export async function addStock(params: {
  productId: string;
  branchId: string;
  quantity: number;
  costPrice: number;
  batchNumber?: string;
  expirationDate?: Date;
  supplierId?: string;
  receivedById?: string;
  notes?: string;
}): Promise<string> {
  const batch = await prisma.batch.create({
    data: {
      productId: params.productId,
      branchId: params.branchId,
      quantityReceived: params.quantity,
      quantityRemaining: params.quantity,
      costPrice: params.costPrice,
      batchNumber: params.batchNumber || null,
      expirationDate: params.expirationDate || null,
      supplierId: params.supplierId || null,
      receivedById: params.receivedById || null,
      notes: params.notes || null,
    },
  });

  // Upsert inventory aggregate
  const existing = await prisma.inventory.findUnique({
    where: { productId_branchId: { productId: params.productId, branchId: params.branchId } },
  });

  if (existing) {
    await prisma.inventory.update({
      where: { id: existing.id },
      data: { quantity: { increment: params.quantity } },
    });
  } else {
    await prisma.inventory.create({
      data: {
        productId: params.productId,
        branchId: params.branchId,
        quantity: params.quantity,
        reorderLevel: 0,
      },
    });
  }

  await syncAfterWrite({
    branchId: params.branchId,
    table: "batches",
    id: batch.id,
    action: "INSERT",
    data: { productId: params.productId, quantity: params.quantity },
  });

  return batch.id;
}

/**
 * Adjusts stock (damage, loss, correction). Positive = add, negative = deduct.
 */
export async function adjustStock(params: {
  productId: string;
  branchId: string;
  batchId?: string;
  adjustmentType: AdjustmentType;
  quantity: number;
  reason?: string;
  adjustedById: string;
}): Promise<void> {
  // If deducting from a specific batch
  if (params.batchId && params.quantity < 0) {
    const batch = await prisma.batch.findUnique({ where: { id: params.batchId } });
    if (!batch || batch.quantityRemaining < Math.abs(params.quantity)) {
      throw new Error("Insufficient batch quantity for this adjustment");
    }
    await prisma.batch.update({
      where: { id: params.batchId },
      data: { quantityRemaining: { increment: params.quantity } },
    });
  } else if (params.quantity < 0) {
    // FIFO deduction for negative adjustments without specific batch
    await deductStockFIFO(params.productId, params.branchId, Math.abs(params.quantity));
    // deductStockFIFO already updates inventory, so skip the inventory update below
    await prisma.stockAdjustment.create({
      data: {
        productId: params.productId,
        branchId: params.branchId,
        batchId: params.batchId || null,
        adjustmentType: params.adjustmentType,
        quantity: params.quantity,
        reason: params.reason || null,
        adjustedById: params.adjustedById,
      },
    });
    return;
  }

  // Update inventory aggregate
  const existing = await prisma.inventory.findUnique({
    where: {
      productId_branchId: {
        productId: params.productId,
        branchId: params.branchId,
      },
    },
  });

  if (existing) {
    await prisma.inventory.update({
      where: { id: existing.id },
      data: { quantity: { increment: params.quantity } },
    });
  }

  await prisma.stockAdjustment.create({
    data: {
      productId: params.productId,
      branchId: params.branchId,
      batchId: params.batchId || null,
      adjustmentType: params.adjustmentType,
      quantity: params.quantity,
      reason: params.reason || null,
      adjustedById: params.adjustedById,
    },
  });
}

/**
 * Recalculates inventory quantity from batches (repair function).
 */
export async function recalculateInventory(
  productId: string,
  branchId: string
): Promise<number> {
  const result = await prisma.batch.aggregate({
    where: { productId, branchId },
    _sum: { quantityRemaining: true },
  });

  const total = result._sum.quantityRemaining || 0;

  await prisma.inventory.updateMany({
    where: { productId, branchId },
    data: { quantity: total },
  });

  return total;
}
