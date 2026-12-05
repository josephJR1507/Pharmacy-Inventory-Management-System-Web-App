import Link from "next/link";
import { format } from "date-fns";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasMinRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { ShoppingCart, PackagePlus, Boxes, Receipt, Package, BarChart3, Check, ChevronRight } from "lucide-react";

const peso = (n: number) =>
  `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function DashboardPage() {
  const session = await auth();
  const branchId = session?.user?.branchId as string;
  const role = (session?.user?.role ?? "CASHIER") as Role;
  const can = (min: Role) => hasMinRole(role, min);

  const startOfDay = new Date(new Date().setHours(0, 0, 0, 0));
  const in60Days = new Date(startOfDay.getTime() + 60 * 24 * 60 * 60 * 1000);

  const [today, inventory, expiringCount, recentSales, supplierCount, productCount, batchCount, saleCount] =
    await Promise.all([
      prisma.transaction.aggregate({
        where: { branchId, createdAt: { gte: startOfDay }, status: "COMPLETED" },
        _sum: { total: true },
        _count: true,
      }),
      prisma.inventory.findMany({
        where: { branchId },
        select: { id: true, quantity: true, reorderLevel: true, product: { select: { name: true } } },
      }),
      prisma.batch.count({
        where: { branchId, quantityRemaining: { gt: 0 }, expirationDate: { lte: in60Days } },
      }),
      prisma.transaction.findMany({
        where: { branchId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, transactionNumber: true, total: true, status: true, createdAt: true },
      }),
      prisma.supplier.count({ where: { isActive: true } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.batch.count({ where: { branchId } }),
      prisma.transaction.count({ where: { branchId } }),
    ]);

  const lowStock = inventory.filter((i) => i.reorderLevel > 0 && i.quantity <= i.reorderLevel);

  const tasks = [
    { label: "Start a sale", help: "Ring up a customer", href: "/pos", icon: ShoppingCart, min: "CASHIER" },
    { label: "Receive a delivery", help: "Add stock from a supplier", href: "/inventory/receive", icon: PackagePlus, min: "INVENTORY_STAFF" },
    { label: "Check stock", help: "See what is left on the shelf", href: "/inventory", icon: Boxes, min: "INVENTORY_STAFF" },
    { label: "Add a product", help: "Put a new item in the catalog", href: "/products/new", icon: Package, min: "PHARMACIST" },
    { label: "Find a past sale", help: "Reprint, void or refund", href: "/transactions", icon: Receipt, min: "CASHIER" },
    { label: "View reports", help: "Sales, profit and expiry", href: "/reports", icon: BarChart3, min: "BRANCH_MANAGER" },
  ].filter((t) => can(t.min as Role));

  // These happen in order: each one needs the step before it
  const setupSteps = [
    { label: "Add a supplier", help: "Who you buy stock from", href: "/suppliers", done: supplierCount > 0 },
    { label: "Add your products", help: "Name, units and selling price", href: "/products/new", done: productCount > 0 },
    { label: "Receive your first delivery", help: "This puts quantities on the shelf", href: "/inventory/receive", done: batchCount > 0 },
    { label: "Make your first sale", help: "Search a product, then take payment", href: "/pos", done: saleCount > 0 },
  ];
  const showSetup = can("PHARMACIST") && setupSteps.some((s) => !s.done);
  const nextStep = setupSteps.findIndex((s) => !s.done);

  const stats = [
    { title: "Sales today", value: peso(today._sum.total ?? 0), note: `${today._count} completed`, href: "/transactions", warn: false },
    { title: "Running low", value: String(lowStock.length), note: "products at or below reorder level", href: "/inventory", warn: lowStock.length > 0 },
    { title: "Expiring soon", value: String(expiringCount), note: "batches expired or due within 60 days", href: "/inventory", warn: expiringCount > 0 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Hello, {session?.user?.name}</h1>
        <p className="mt-1 text-base text-muted-foreground">What would you like to do?</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tasks.map((task, i) => (
          <Link
            key={task.href}
            href={task.href}
            className={`flex items-center gap-4 rounded-card border p-5 shadow-card outline-none transition-shadow hover:shadow-card-hover focus-visible:ring-3 focus-visible:ring-brand/40 ${
              i === 0 ? "border-brand bg-brand text-white" : "border-surface-border bg-white"
            }`}
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${i === 0 ? "bg-white text-brand" : "bg-brand-tint text-brand"}`}>
              <task.icon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">{task.label}</span>
              <span className={`block text-sm ${i === 0 ? "text-white" : "text-muted-foreground"}`}>{task.help}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0" />
          </Link>
        ))}
      </div>

      {showSetup && (
        <Card>
          <CardHeader>
            <CardTitle>Set up your pharmacy</CardTitle>
            <CardDescription>Follow these steps in order to start selling.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="divide-y divide-surface-border">
              {setupSteps.map((step, i) => (
                <li key={step.href} className="flex items-center gap-4 py-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-brand font-bold ${step.done ? "bg-brand text-white" : "bg-white text-brand"}`}>
                    {step.done ? <Check className="h-5 w-5" aria-label="Done" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold">{step.label}</span>
                    <span className="block text-sm text-muted-foreground">{step.help}</span>
                  </span>
                  {!step.done && (
                    <Link
                      href={step.href}
                      className={`rounded-button border px-4 py-2 text-sm font-bold ${i === nextStep ? "border-brand bg-brand text-white hover:bg-brand-hover" : "border-input bg-white text-brand-deep hover:bg-brand-tint"}`}
                    >
                      {i === nextStep ? "Do this next" : "Open"}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat) => (
          <Link key={stat.title} href={stat.href} className="rounded-card outline-none focus-visible:ring-3 focus-visible:ring-brand/40">
            <Card className={`h-full gap-1 hover:shadow-card-hover ${stat.warn ? "border-status-warning-text bg-status-warning-bg" : ""}`}>
              <p className="text-sm font-bold text-muted-foreground">{stat.title}</p>
              <p className="text-3xl font-bold tabular-nums">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.note}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Latest sales</CardTitle>
          </CardHeader>
          <CardContent>
            {recentSales.length === 0 ? (
              <p className="text-muted-foreground">No sales yet. Completed sales will show up here.</p>
            ) : (
              <ul className="divide-y divide-surface-border">
                {recentSales.map((sale) => (
                  <li key={sale.id} className="flex items-center justify-between gap-3 py-3">
                    <span>
                      <span className="block font-bold">{sale.transactionNumber}</span>
                      <span className="block text-sm text-muted-foreground">
                        {format(sale.createdAt, "MMM d, h:mm a")}
                        {sale.status !== "COMPLETED" && ` · ${sale.status.toLowerCase()}`}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">{peso(sale.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reorder these</CardTitle>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <p className="text-muted-foreground">Nothing is running low right now.</p>
            ) : (
              <ul className="divide-y divide-surface-border">
                {lowStock.slice(0, 5).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="font-bold">{item.product.name}</span>
                    <span className="text-sm font-bold text-status-warning-text">{item.quantity} left</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
