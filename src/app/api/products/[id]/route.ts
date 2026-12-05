import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const unitSchema = z.object({
  id: z.string().optional(),
  unitName: z.string().min(1),
  conversionFactor: z.number().int().positive(),
  sellingPrice: z.number().nonnegative(),
  isBaseUnit: z.boolean(),
});

const supplierLinkSchema = z.object({
  supplierId: z.string(),
  costPrice: z.number().nonnegative(),
  isPreferred: z.boolean().optional(),
});

const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  genericName: z.string().optional(),
  brand: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  barcode: z.string().optional(),
  sku: z.string().optional(),
  description: z.string().optional(),
  requiresRx: z.boolean().optional(),
  isActive: z.boolean().optional(),
  units: z.array(unitSchema).optional(),
  suppliers: z.array(supplierLinkSchema).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      units: { orderBy: { conversionFactor: "asc" } },
      productSuppliers: {
        include: { supplier: true },
      },
      inventory: {
        where: { branchId: session.user.branchId },
      },
      batches: {
        where: {
          branchId: session.user.branchId,
          quantityRemaining: { gt: 0 },
        },
        orderBy: { expirationDate: "asc" },
        include: { supplier: { select: { name: true } } },
      },
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: product });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = updateProductSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const { units, suppliers, ...productData } = parsed.data;

  if (productData.barcode && productData.barcode !== existing.barcode) {
    const dup = await prisma.product.findFirst({
      where: { barcode: productData.barcode, id: { not: id } },
    });
    if (dup) {
      return NextResponse.json(
        { error: "Barcode already in use" },
        { status: 409 }
      );
    }
  }

  if (productData.sku && productData.sku !== existing.sku) {
    const dup = await prisma.product.findFirst({
      where: { sku: productData.sku, id: { not: id } },
    });
    if (dup) {
      return NextResponse.json(
        { error: "SKU already in use" },
        { status: 409 }
      );
    }
  }

  // Update product fields
  const updateData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(productData)) {
    if (value !== undefined) {
      updateData[key] = value === "" ? null : value;
    }
  }

  await prisma.product.update({ where: { id }, data: updateData });

  // Update units if provided
  if (units) {
    const hasBaseUnit = units.filter((u) => u.isBaseUnit).length;
    if (hasBaseUnit !== 1) {
      return NextResponse.json(
        { error: "Exactly one base unit is required" },
        { status: 400 }
      );
    }

    await prisma.productUnit.deleteMany({ where: { productId: id } });
    await prisma.productUnit.createMany({
      data: units.map((u) => ({
        productId: id,
        unitName: u.unitName,
        conversionFactor: u.conversionFactor,
        sellingPrice: u.sellingPrice,
        isBaseUnit: u.isBaseUnit,
      })),
    });
  }

  // Update suppliers if provided
  if (suppliers) {
    await prisma.productSupplier.deleteMany({ where: { productId: id } });
    if (suppliers.length > 0) {
      await prisma.productSupplier.createMany({
        data: suppliers.map((s) => ({
          productId: id,
          supplierId: s.supplierId,
          costPrice: s.costPrice,
          isPreferred: s.isPreferred || false,
        })),
      });
    }
  }

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      units: { orderBy: { conversionFactor: "asc" } },
      productSuppliers: {
        include: { supplier: { select: { id: true, name: true } } },
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "UPDATE",
      entityType: "Product",
      entityId: id,
      newValues: JSON.stringify(parsed.data),
    },
  });

  return NextResponse.json({ success: true, data: product });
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

  await prisma.product.update({
    where: { id },
    data: { isActive: false },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "DEACTIVATE",
      entityType: "Product",
      entityId: id,
    },
  });

  return NextResponse.json({ success: true, message: "Product deactivated" });
}
