import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addStock } from "@/services/inventory.service";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const receiveItemSchema = z.object({
  productId: z.string(),
  batchNumber: z.string().optional(),
  expirationDate: z.string().optional(),
  quantityReceived: z.number().int().positive(),
  unitId: z.string().optional(),
  costPrice: z.number().nonnegative(),
});

const receiveSchema = z.object({
  supplierId: z.string().optional(),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(receiveItemSchema).min(1),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "INVENTORY_STAFF")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const [receivings, total] = await Promise.all([
    prisma.stockReceiving.findMany({
      where: { branchId: session.user.branchId },
      include: {
        supplier: { select: { name: true } },
        receivedBy: { select: { firstName: true, lastName: true } },
        items: {
          include: {
            product: { select: { name: true } },
            productUnit: { select: { unitName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.stockReceiving.count({
      where: { branchId: session.user.branchId },
    }),
  ]);

  return NextResponse.json({
    success: true,
    data: receivings,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "INVENTORY_STAFF")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = receiveSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { items, ...headerData } = parsed.data;
  const branchId = session.user.branchId;

  // Create stock receiving record
  const receiving = await prisma.stockReceiving.create({
    data: {
      branchId,
      supplierId: headerData.supplierId || null,
      receivedById: session.user.id,
      referenceNumber: headerData.referenceNumber || null,
      notes: headerData.notes || null,
      status: "COMPLETED",
      items: {
        create: items.map((item) => ({
          productId: item.productId,
          productUnitId: item.unitId || null,
          batchNumber: item.batchNumber || null,
          expirationDate: item.expirationDate
            ? new Date(item.expirationDate)
            : null,
          quantityReceived: item.quantityReceived,
          costPrice: item.costPrice,
        })),
      },
    },
  });

  // For each item, convert to base units and add stock
  for (const item of items) {
    let baseQuantity = item.quantityReceived;

    // If a unit is specified, convert to base units
    if (item.unitId) {
      const unit = await prisma.productUnit.findUnique({
        where: { id: item.unitId },
      });
      if (unit) {
        baseQuantity = item.quantityReceived * unit.conversionFactor;
      }
    }

    await addStock({
      productId: item.productId,
      branchId,
      quantity: baseQuantity,
      costPrice: item.costPrice,
      batchNumber: item.batchNumber,
      expirationDate: item.expirationDate
        ? new Date(item.expirationDate)
        : undefined,
      supplierId: headerData.supplierId,
      receivedById: session.user.id,
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId,
      action: "RECEIVE_STOCK",
      entityType: "StockReceiving",
      entityId: receiving.id,
      newValues: JSON.stringify({
        itemCount: items.length,
        supplier: headerData.supplierId,
      }),
    },
  });

  return NextResponse.json(
    { success: true, data: receiving },
    { status: 201 }
  );
}
