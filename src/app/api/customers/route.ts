import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const customerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  address: z.string().optional(),
  birthday: z.string().optional(),
  notes: z.string().optional(),
  discountId: z.string().nullable().optional(),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";

  const where: Record<string, unknown> = { isActive: true };
  if (search) {
    where.OR = [
      { firstName: { contains: search } },
      { lastName: { contains: search } },
      { phone: { contains: search } },
    ];
  }

  const customers = await prisma.customer.findMany({
    where,
    include: {
      discount: { select: { id: true, name: true, type: true, value: true } },
    },
    orderBy: { firstName: "asc" },
    take: 20,
  });

  return NextResponse.json({ success: true, data: customers });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "CASHIER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = customerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const customer = await prisma.customer.create({
    data: {
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      phone: parsed.data.phone || null,
      address: parsed.data.address || null,
      birthday: parsed.data.birthday ? new Date(parsed.data.birthday) : null,
      notes: parsed.data.notes || null,
      discountId: parsed.data.discountId || null,
    },
    include: {
      discount: { select: { id: true, name: true, type: true, value: true } },
    },
  });

  return NextResponse.json(
    { success: true, data: customer },
    { status: 201 }
  );
}
