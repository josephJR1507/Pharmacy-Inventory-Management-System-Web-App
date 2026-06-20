import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  subDays,
  eachDayOfInterval,
  format,
} from "date-fns";

function getDateRange(period: string, customFrom?: string, customTo?: string) {
  const now = new Date();
  switch (period) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "week":
      return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
    case "month":
      return { from: startOfMonth(now), to: endOfMonth(now) };
    case "year":
      return { from: startOfYear(now), to: endOfYear(now) };
    case "last30":
      return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
    case "custom":
      return {
        from: customFrom ? startOfDay(new Date(customFrom)) : startOfMonth(now),
        to: customTo ? endOfDay(new Date(customTo)) : endOfDay(now),
      };
    default:
      return { from: startOfDay(now), to: endOfDay(now) };
  }
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "BRANCH_MANAGER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "sales";
  const period = searchParams.get("period") || "today";
  const from = searchParams.get("from") || undefined;
  const to = searchParams.get("to") || undefined;
  const branchId = session.user.branchId;

  const { from: dateFrom, to: dateTo } = getDateRange(period, from, to);

  switch (type) {
    case "sales":
      return handleSalesReport(branchId, dateFrom, dateTo);
    case "products":
      return handleProductsReport(branchId, dateFrom, dateTo);
    case "inventory":
      return handleInventoryReport(branchId);
    case "expiring":
      return handleExpiringReport(branchId);
    default:
      return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  }
}

async function handleSalesReport(branchId: string, dateFrom: Date, dateTo: Date) {
  const transactions = await prisma.transaction.findMany({
    where: {
      branchId,
      createdAt: { gte: dateFrom, lte: dateTo },
      status: "COMPLETED",
    },
    include: {
      items: {
        include: {
          product: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const totalSales = transactions.reduce((sum, t) => sum + t.total, 0);
  const totalTransactions = transactions.length;
  const totalDiscount = transactions.reduce((sum, t) => sum + t.discountAmount, 0);

  // Compute profit from transaction items vs batch cost
  let totalCost = 0;
  for (const txn of transactions) {
    for (const item of txn.items) {
      if (item.batchId) {
        const batch = await prisma.batch.findUnique({
          where: { id: item.batchId },
          select: { costPrice: true },
        });
        if (batch) {
          const unit = await prisma.productUnit.findUnique({
            where: { id: item.productUnitId },
            select: { conversionFactor: true },
          });
          totalCost += batch.costPrice * item.quantity * (unit?.conversionFactor || 1);
        }
      }
    }
  }

  const totalProfit = totalSales - totalCost;

  // Daily breakdown
  const days = eachDayOfInterval({ start: dateFrom, end: dateTo });
  const dailySales = days.map((day) => {
    const dayStart = startOfDay(day);
    const dayEnd = endOfDay(day);
    const dayTxns = transactions.filter(
      (t) => new Date(t.createdAt) >= dayStart && new Date(t.createdAt) <= dayEnd
    );
    return {
      date: format(day, "MMM dd"),
      sales: dayTxns.reduce((sum, t) => sum + t.total, 0),
      transactions: dayTxns.length,
    };
  });

  // Payment method breakdown
  const cashTotal = transactions
    .filter((t) => t.paymentMethod === "CASH")
    .reduce((sum, t) => sum + t.total, 0);
  const gcashTotal = transactions
    .filter((t) => t.paymentMethod === "GCASH")
    .reduce((sum, t) => sum + t.total, 0);

  return NextResponse.json({
    success: true,
    data: {
      summary: {
        totalSales,
        totalTransactions,
        totalDiscount,
        totalCost,
        totalProfit,
        averageTransaction: totalTransactions > 0 ? totalSales / totalTransactions : 0,
      },
      dailySales,
      paymentBreakdown: {
        cash: cashTotal,
        gcash: gcashTotal,
      },
    },
  });
}

async function handleProductsReport(branchId: string, dateFrom: Date, dateTo: Date) {
  const items = await prisma.transactionItem.findMany({
    where: {
      transaction: {
        branchId,
        createdAt: { gte: dateFrom, lte: dateTo },
        status: "COMPLETED",
      },
    },
    include: {
      product: { select: { id: true, name: true, brand: true } },
      productUnit: { select: { unitName: true, conversionFactor: true } },
    },
  });

  // Aggregate by product
  const productMap = new Map<
    string,
    { name: string; brand: string | null; totalQty: number; totalRevenue: number; unitsSold: number }
  >();

  for (const item of items) {
    const key = item.productId;
    const existing = productMap.get(key);
    const baseQty = item.quantity * (item.productUnit?.conversionFactor || 1);

    if (existing) {
      existing.totalQty += baseQty;
      existing.totalRevenue += item.subtotal;
      existing.unitsSold += item.quantity;
    } else {
      productMap.set(key, {
        name: item.product.name,
        brand: item.product.brand,
        totalQty: baseQty,
        totalRevenue: item.subtotal,
        unitsSold: item.quantity,
      });
    }
  }

  const productList = Array.from(productMap.entries()).map(([id, data]) => ({
    productId: id,
    ...data,
  }));

  const bestSelling = [...productList].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 20);
  const slowMoving = [...productList].sort((a, b) => a.totalRevenue - b.totalRevenue).slice(0, 20);

  return NextResponse.json({
    success: true,
    data: { bestSelling, slowMoving },
  });
}

async function handleInventoryReport(branchId: string) {
  const inventory = await prisma.inventory.findMany({
    where: { branchId, product: { isActive: true } },
    include: {
      product: {
        select: {
          name: true,
          brand: true,
          units: {
            where: { isBaseUnit: true },
            select: { unitName: true, sellingPrice: true },
          },
          productSuppliers: {
            where: { isPreferred: true },
            select: { costPrice: true },
            take: 1,
          },
        },
      },
    },
    orderBy: { product: { name: "asc" } },
  });

  let totalRetailValue = 0;
  let totalCostValue = 0;

  const items = inventory.map((inv) => {
    const baseUnit = inv.product.units[0];
    const retailPrice = baseUnit?.sellingPrice || 0;
    const costPrice = inv.product.productSuppliers[0]?.costPrice || 0;
    const retailValue = inv.quantity * retailPrice;
    const costValue = inv.quantity * costPrice;

    totalRetailValue += retailValue;
    totalCostValue += costValue;

    return {
      productName: inv.product.name,
      brand: inv.product.brand,
      quantity: inv.quantity,
      unitName: baseUnit?.unitName || "unit",
      reorderLevel: inv.reorderLevel,
      retailPrice,
      costPrice,
      retailValue,
      costValue,
      isLow: inv.reorderLevel > 0 && inv.quantity <= inv.reorderLevel,
    };
  });

  const lowStockItems = items.filter((i) => i.isLow);

  return NextResponse.json({
    success: true,
    data: {
      items,
      lowStockItems,
      summary: {
        totalProducts: items.length,
        totalRetailValue,
        totalCostValue,
        lowStockCount: lowStockItems.length,
      },
    },
  });
}

async function handleExpiringReport(branchId: string) {
  const now = new Date();
  const sixtyDays = new Date();
  sixtyDays.setDate(sixtyDays.getDate() + 60);

  const batches = await prisma.batch.findMany({
    where: {
      branchId,
      quantityRemaining: { gt: 0 },
      expirationDate: { not: null, lte: sixtyDays },
    },
    include: {
      product: {
        select: {
          name: true,
          brand: true,
          units: {
            where: { isBaseUnit: true },
            select: { unitName: true },
          },
        },
      },
      supplier: { select: { name: true } },
    },
    orderBy: { expirationDate: "asc" },
  });

  const expired = batches.filter(
    (b) => b.expirationDate && b.expirationDate < now
  );
  const expiringSoon = batches.filter(
    (b) => b.expirationDate && b.expirationDate >= now
  );

  return NextResponse.json({
    success: true,
    data: {
      expired: expired.map((b) => ({
        productName: b.product.name,
        brand: b.product.brand,
        batchNumber: b.batchNumber,
        expirationDate: b.expirationDate,
        quantityRemaining: b.quantityRemaining,
        unitName: b.product.units[0]?.unitName || "unit",
        supplier: b.supplier?.name || null,
      })),
      expiringSoon: expiringSoon.map((b) => ({
        productName: b.product.name,
        brand: b.product.brand,
        batchNumber: b.batchNumber,
        expirationDate: b.expirationDate,
        quantityRemaining: b.quantityRemaining,
        unitName: b.product.units[0]?.unitName || "unit",
        supplier: b.supplier?.name || null,
      })),
      summary: {
        expiredCount: expired.length,
        expiringSoonCount: expiringSoon.length,
      },
    },
  });
}
