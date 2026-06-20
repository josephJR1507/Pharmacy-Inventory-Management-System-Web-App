import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deductStockFIFO, addStock } from "@/services/inventory.service";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const transferSchema = z.object({
  toBranchId: z.string(),
  productId: z.string(),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "BRANCH_MANAGER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const branchId = session.user.branchId;

  const transfers = await prisma.inventoryTransfer.findMany({
    where: {
      OR: [{ fromBranchId: branchId }, { toBranchId: branchId }],
    },
    include: {
      product: { select: { name: true, brand: true } },
      fromBranch: { select: { name: true } },
      toBranch: { select: { name: true } },
      initiatedBy: { select: { firstName: true, lastName: true } },
      receivedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ success: true, data: transfers });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "BRANCH_MANAGER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = transferSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const fromBranchId = session.user.branchId;
  const { toBranchId, productId, quantity, notes } = parsed.data;

  if (fromBranchId === toBranchId) {
    return NextResponse.json(
      { error: "Cannot transfer to the same branch" },
      { status: 400 }
    );
  }

  // Check stock availability
  const inventory = await prisma.inventory.findUnique({
    where: { productId_branchId: { productId, branchId: fromBranchId } },
  });

  if (!inventory || inventory.quantity < quantity) {
    return NextResponse.json(
      { error: `Insufficient stock: have ${inventory?.quantity || 0}, need ${quantity}` },
      { status: 400 }
    );
  }

  // Create transfer record
  const transfer = await prisma.inventoryTransfer.create({
    data: {
      fromBranchId,
      toBranchId,
      productId,
      quantity,
      status: "COMPLETED",
      initiatedById: session.user.id,
      receivedById: session.user.id,
      notes: notes || null,
    },
  });

  // Deduct from source branch via FIFO
  const deductions = await deductStockFIFO(productId, fromBranchId, quantity);

  // Calculate weighted average cost from deducted batches
  let totalCost = 0;
  for (const d of deductions) {
    const batch = await prisma.batch.findUnique({ where: { id: d.batchId } });
    if (batch) totalCost += batch.costPrice * d.quantityDeducted;
  }
  const avgCost = quantity > 0 ? totalCost / quantity : 0;

  // Add to destination branch
  await addStock({
    productId,
    branchId: toBranchId,
    quantity,
    costPrice: avgCost,
    batchNumber: `TRANSFER-${transfer.id.slice(0, 8)}`,
    receivedById: session.user.id,
    notes: `Transfer from source branch`,
  });

  // Log adjustments
  await prisma.stockAdjustment.create({
    data: {
      productId,
      branchId: fromBranchId,
      adjustmentType: "TRANSFER_OUT",
      quantity: -quantity,
      reason: `Transfer to branch (${transfer.id.slice(0, 8)})`,
      adjustedById: session.user.id,
    },
  });

  await prisma.stockAdjustment.create({
    data: {
      productId,
      branchId: toBranchId,
      adjustmentType: "TRANSFER_IN",
      quantity,
      reason: `Transfer from branch (${transfer.id.slice(0, 8)})`,
      adjustedById: session.user.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: fromBranchId,
      action: "TRANSFER_STOCK",
      entityType: "InventoryTransfer",
      entityId: transfer.id,
      newValues: JSON.stringify({ productId, quantity, toBranchId }),
    },
  });

  return NextResponse.json({ success: true, data: transfer }, { status: 201 });
}
