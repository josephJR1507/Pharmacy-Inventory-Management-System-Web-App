import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { adjustStock } from "@/services/inventory.service";
import type { Role, AdjustmentType } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const adjustmentSchema = z.object({
  productId: z.string(),
  batchId: z.string().optional(),
  adjustmentType: z.enum([
    "ADJUSTMENT",
    "DAMAGE",
    "LOSS",
    "RETURN",
    "EXPIRED",
  ]),
  quantity: z.number().int(),
  reason: z.string().min(1),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "INVENTORY_STAFF")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const [adjustments, total] = await Promise.all([
    prisma.stockAdjustment.findMany({
      where: { branchId: session.user.branchId },
      include: {
        product: { select: { name: true } },
        batch: { select: { batchNumber: true } },
        adjustedBy: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.stockAdjustment.count({
      where: { branchId: session.user.branchId },
    }),
  ]);

  return NextResponse.json({
    success: true,
    data: adjustments,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = adjustmentSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.quantity === 0) {
    return NextResponse.json(
      { error: "Quantity cannot be zero" },
      { status: 400 }
    );
  }

  try {
    await adjustStock({
      productId: parsed.data.productId,
      branchId: session.user.branchId,
      batchId: parsed.data.batchId,
      adjustmentType: parsed.data.adjustmentType as AdjustmentType,
      quantity: parsed.data.quantity,
      reason: parsed.data.reason,
      adjustedById: session.user.id,
    });

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        branchId: session.user.branchId,
        action: "STOCK_ADJUSTMENT",
        entityType: "StockAdjustment",
        entityId: parsed.data.productId,
        newValues: JSON.stringify(parsed.data),
      },
    });

    return NextResponse.json(
      { success: true, message: "Adjustment recorded" },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to adjust stock";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
