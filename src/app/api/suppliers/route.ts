import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const supplierSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const suppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    include: { _count: { select: { productSuppliers: true } } },
  });

  return NextResponse.json({ success: true, data: suppliers });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = supplierSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = {
    ...parsed.data,
    email: parsed.data.email || null,
    contactPerson: parsed.data.contactPerson || null,
    phone: parsed.data.phone || null,
    address: parsed.data.address || null,
    notes: parsed.data.notes || null,
  };

  const supplier = await prisma.supplier.create({ data });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "CREATE",
      entityType: "Supplier",
      entityId: supplier.id,
      newValues: JSON.stringify({ name: supplier.name }),
    },
  });

  return NextResponse.json(
    { success: true, data: supplier },
    { status: 201 }
  );
}
