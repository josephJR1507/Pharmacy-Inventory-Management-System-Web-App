import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const unitSchema = z.object({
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

const createProductSchema = z.object({
  name: z.string().min(1),
  genericName: z.string().optional(),
  brand: z.string().optional(),
  categoryId: z.string().optional(),
  barcode: z.string().optional(),
  sku: z.string().optional(),
  description: z.string().optional(),
  requiresRx: z.boolean().optional(),
  units: z.array(unitSchema).min(1),
  suppliers: z.array(supplierLinkSchema).optional(),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";
  const categoryId = searchParams.get("categoryId");
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "50");

  const where: Record<string, unknown> = { isActive: true };

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { genericName: { contains: search } },
      { brand: { contains: search } },
      { barcode: { contains: search } },
      { sku: { contains: search } },
    ];
  }

  if (categoryId) {
    where.categoryId = categoryId;
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        units: { orderBy: { conversionFactor: "asc" } },
        productSuppliers: {
          include: { supplier: { select: { id: true, name: true } } },
        },
        inventory: {
          where: { branchId: session.user.branchId },
          select: { quantity: true, reorderLevel: true },
        },
      },
      orderBy: { name: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  return NextResponse.json({
    success: true,
    data: products,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createProductSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { units, suppliers, ...productData } = parsed.data;

  const hasBaseUnit = units.filter((u) => u.isBaseUnit).length;
  if (hasBaseUnit !== 1) {
    return NextResponse.json(
      { error: "Exactly one base unit is required" },
      { status: 400 }
    );
  }

  const baseUnit = units.find((u) => u.isBaseUnit)!;
  if (baseUnit.conversionFactor !== 1) {
    return NextResponse.json(
      { error: "Base unit conversion factor must be 1" },
      { status: 400 }
    );
  }

  if (productData.barcode) {
    const existing = await prisma.product.findUnique({
      where: { barcode: productData.barcode },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Barcode already in use" },
        { status: 409 }
      );
    }
  }

  if (productData.sku) {
    const existing = await prisma.product.findUnique({
      where: { sku: productData.sku },
    });
    if (existing) {
      return NextResponse.json(
        { error: "SKU already in use" },
        { status: 409 }
      );
    }
  }

  const product = await prisma.product.create({
    data: {
      name: productData.name,
      genericName: productData.genericName || null,
      brand: productData.brand || null,
      categoryId: productData.categoryId || null,
      barcode: productData.barcode || null,
      sku: productData.sku || null,
      description: productData.description || null,
      requiresRx: productData.requiresRx || false,
      units: {
        create: units.map((u) => ({
          unitName: u.unitName,
          conversionFactor: u.conversionFactor,
          sellingPrice: u.sellingPrice,
          isBaseUnit: u.isBaseUnit,
        })),
      },
      ...(suppliers && suppliers.length > 0
        ? {
            productSuppliers: {
              create: suppliers.map((s) => ({
                supplierId: s.supplierId,
                costPrice: s.costPrice,
                isPreferred: s.isPreferred || false,
              })),
            },
          }
        : {}),
    },
    include: {
      category: true,
      units: { orderBy: { conversionFactor: "asc" } },
      productSuppliers: {
        include: { supplier: { select: { id: true, name: true } } },
      },
    },
  });

  // Create inventory record for current branch
  await prisma.inventory.create({
    data: {
      productId: product.id,
      branchId: session.user.branchId,
      quantity: 0,
      reorderLevel: 0,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "CREATE",
      entityType: "Product",
      entityId: product.id,
      newValues: JSON.stringify({ name: product.name, brand: product.brand }),
    },
  });

  return NextResponse.json(
    { success: true, data: product },
    { status: 201 }
  );
}
