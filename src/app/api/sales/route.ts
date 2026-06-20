import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createSale } from "@/services/transaction.service";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const saleItemSchema = z.object({
  productId: z.string(),
  productUnitId: z.string(),
  unitName: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  discountAmount: z.number().nonnegative().default(0),
});

const createSaleSchema = z.object({
  customerId: z.string().optional(),
  items: z.array(saleItemSchema).min(1),
  discountAmount: z.number().nonnegative().default(0),
  discountType: z.string().optional(),
  paymentMethod: z.enum(["CASH", "GCASH"]),
  amountPaid: z.number().nonnegative(),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "CASHIER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const date = searchParams.get("date");

  const where: Record<string, unknown> = {
    branchId: session.user.branchId,
  };

  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    where.createdAt = { gte: start, lte: end };
  }

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: {
        customer: { select: { firstName: true, lastName: true } },
        cashier: { select: { firstName: true, lastName: true } },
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
    prisma.transaction.count({ where }),
  ]);

  return NextResponse.json({
    success: true,
    data: transactions,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "CASHIER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createSaleSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const transaction = await createSale({
      branchId: session.user.branchId,
      cashierId: session.user.id,
      ...parsed.data,
    });

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        branchId: session.user.branchId,
        action: "CREATE_SALE",
        entityType: "Transaction",
        entityId: transaction?.id,
        newValues: JSON.stringify({
          transactionNumber: transaction?.transactionNumber,
          total: transaction?.total,
        }),
      },
    });

    return NextResponse.json(
      { success: true, data: transaction },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to process sale";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
