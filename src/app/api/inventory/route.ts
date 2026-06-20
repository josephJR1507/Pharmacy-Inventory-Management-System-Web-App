import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "INVENTORY_STAFF")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";
  const filter = searchParams.get("filter") || "all"; // all, low, expiring

  const branchId = session.user.branchId;

  const inventoryItems = await prisma.inventory.findMany({
    where: {
      branchId,
      product: {
        isActive: true,
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { genericName: { contains: search } },
                { barcode: { contains: search } },
              ],
            }
          : {}),
      },
    },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          genericName: true,
          brand: true,
          barcode: true,
          category: { select: { name: true } },
          units: {
            orderBy: { conversionFactor: "asc" },
            select: { unitName: true, conversionFactor: true, isBaseUnit: true },
          },
        },
      },
    },
    orderBy: { product: { name: "asc" } },
  });

  let filtered = inventoryItems;

  if (filter === "low") {
    filtered = inventoryItems.filter(
      (i) => i.reorderLevel > 0 && i.quantity <= i.reorderLevel
    );
  }

  // Get expiring batches if needed
  let expiringProducts: string[] = [];
  if (filter === "expiring") {
    const sixtyDaysFromNow = new Date();
    sixtyDaysFromNow.setDate(sixtyDaysFromNow.getDate() + 60);

    const expiringBatches = await prisma.batch.findMany({
      where: {
        branchId,
        quantityRemaining: { gt: 0 },
        expirationDate: { lte: sixtyDaysFromNow },
      },
      select: { productId: true },
      distinct: ["productId"],
    });

    expiringProducts = expiringBatches.map((b) => b.productId);
    filtered = inventoryItems.filter((i) =>
      expiringProducts.includes(i.productId)
    );
  }

  // Get expiring batch info for all items
  const sixtyDaysFromNow = new Date();
  sixtyDaysFromNow.setDate(sixtyDaysFromNow.getDate() + 60);

  const expiringBatches = await prisma.batch.findMany({
    where: {
      branchId,
      quantityRemaining: { gt: 0 },
      expirationDate: { lte: sixtyDaysFromNow },
    },
    select: { productId: true, expirationDate: true, quantityRemaining: true },
    orderBy: { expirationDate: "asc" },
  });

  const expiryMap = new Map<string, { date: Date; qty: number }>();
  for (const b of expiringBatches) {
    if (!expiryMap.has(b.productId) && b.expirationDate) {
      expiryMap.set(b.productId, {
        date: b.expirationDate,
        qty: b.quantityRemaining,
      });
    }
  }

  const data = filtered.map((item) => ({
    ...item,
    nearestExpiry: expiryMap.get(item.productId) || null,
  }));

  return NextResponse.json({ success: true, data });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const { productId, reorderLevel } = body;

  if (!productId || typeof reorderLevel !== "number") {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  await prisma.inventory.updateMany({
    where: { productId, branchId: session.user.branchId },
    data: { reorderLevel },
  });

  return NextResponse.json({ success: true, message: "Reorder level updated" });
}
