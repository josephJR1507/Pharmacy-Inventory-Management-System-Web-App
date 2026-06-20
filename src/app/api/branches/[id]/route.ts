import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";
import { startOfMonth, endOfMonth } from "date-fns";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  const branch = await prisma.branch.findUnique({
    where: { id },
    include: {
      users: {
        where: { isActive: true },
        select: { id: true, firstName: true, lastName: true, role: true },
      },
      _count: { select: { inventory: true, transactions: true } },
    },
  });

  if (!branch) {
    return NextResponse.json({ error: "Branch not found" }, { status: 404 });
  }

  // Performance stats for this month
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const [monthlySales, monthlyTxnCount, inventoryValue] = await Promise.all([
    prisma.transaction.aggregate({
      where: {
        branchId: id,
        status: "COMPLETED",
        createdAt: { gte: monthStart, lte: monthEnd },
      },
      _sum: { total: true },
    }),
    prisma.transaction.count({
      where: {
        branchId: id,
        status: "COMPLETED",
        createdAt: { gte: monthStart, lte: monthEnd },
      },
    }),
    prisma.inventory.findMany({
      where: { branchId: id },
      include: {
        product: {
          select: {
            units: {
              where: { isBaseUnit: true },
              select: { sellingPrice: true },
            },
          },
        },
      },
    }),
  ]);

  const totalInventoryValue = inventoryValue.reduce((sum, inv) => {
    const price = inv.product.units[0]?.sellingPrice || 0;
    return sum + inv.quantity * price;
  }, 0);

  return NextResponse.json({
    success: true,
    data: {
      ...branch,
      performance: {
        monthlySales: monthlySales._sum.total || 0,
        monthlyTransactions: monthlyTxnCount,
        inventoryValue: totalInventoryValue,
      },
    },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "OWNER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) {
      data[key] = value === "" ? null : value;
    }
  }

  const branch = await prisma.branch.update({ where: { id }, data });

  return NextResponse.json({ success: true, data: branch });
}
