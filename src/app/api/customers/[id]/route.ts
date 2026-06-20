import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const updateSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  birthday: z.string().nullable().optional(),
  notes: z.string().optional(),
  discountId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      discount: { select: { id: true, name: true, type: true, value: true } },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const [transactions, txnTotal] = await Promise.all([
    prisma.transaction.findMany({
      where: { customerId: id },
      include: {
        items: {
          include: {
            product: { select: { name: true } },
            productUnit: { select: { unitName: true } },
          },
        },
        cashier: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.transaction.count({ where: { customerId: id } }),
  ]);

  const totalSpent = await prisma.transaction.aggregate({
    where: { customerId: id, status: "COMPLETED" },
    _sum: { total: true },
  });

  return NextResponse.json({
    success: true,
    data: {
      ...customer,
      transactions,
      stats: {
        totalTransactions: txnTotal,
        totalSpent: totalSpent._sum.total || 0,
      },
      pagination: {
        page,
        limit,
        total: txnTotal,
        pages: Math.ceil(txnTotal / limit),
      },
    },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "CASHIER")) {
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

  const updateData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) {
      if (key === "birthday") {
        updateData[key] = value ? new Date(value as string) : null;
      } else {
        updateData[key] = value === "" ? null : value;
      }
    }
  }

  const customer = await prisma.customer.update({
    where: { id },
    data: updateData,
  });

  return NextResponse.json({ success: true, data: customer });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  await prisma.customer.update({
    where: { id },
    data: { isActive: false },
  });

  return NextResponse.json({ success: true, message: "Customer deactivated" });
}
