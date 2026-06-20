import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { startOfMonth, endOfMonth, startOfDay, endOfDay } from "date-fns";

export async function GET() {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const branches = await prisma.branch.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });

  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const comparison = await Promise.all(
    branches.map(async (branch) => {
      const [
        monthlySales,
        monthlyTxns,
        todaySales,
        todayTxns,
        totalProducts,
        lowStockCount,
        staffCount,
      ] = await Promise.all([
        prisma.transaction.aggregate({
          where: {
            branchId: branch.id,
            status: "COMPLETED",
            createdAt: { gte: monthStart, lte: monthEnd },
          },
          _sum: { total: true },
        }),
        prisma.transaction.count({
          where: {
            branchId: branch.id,
            status: "COMPLETED",
            createdAt: { gte: monthStart, lte: monthEnd },
          },
        }),
        prisma.transaction.aggregate({
          where: {
            branchId: branch.id,
            status: "COMPLETED",
            createdAt: { gte: todayStart, lte: todayEnd },
          },
          _sum: { total: true },
        }),
        prisma.transaction.count({
          where: {
            branchId: branch.id,
            status: "COMPLETED",
            createdAt: { gte: todayStart, lte: todayEnd },
          },
        }),
        prisma.inventory.count({
          where: { branchId: branch.id, quantity: { gt: 0 } },
        }),
        prisma.inventory.findMany({
          where: { branchId: branch.id },
          select: { quantity: true, reorderLevel: true },
        }).then((items) =>
          items.filter((i) => i.reorderLevel > 0 && i.quantity <= i.reorderLevel).length
        ),
        prisma.user.count({
          where: { branchId: branch.id, isActive: true },
        }),
      ]);

      return {
        id: branch.id,
        name: branch.name,
        address: branch.address,
        todaySales: todaySales._sum.total || 0,
        todayTransactions: todayTxns,
        monthlySales: monthlySales._sum.total || 0,
        monthlyTransactions: monthlyTxns,
        totalProducts,
        lowStockCount,
        staffCount,
      };
    })
  );

  return NextResponse.json({ success: true, data: comparison });
}
