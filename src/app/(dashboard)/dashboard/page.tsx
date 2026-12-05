import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Package, ShoppingCart, Users, AlertTriangle } from "lucide-react";

export default async function DashboardPage() {
  const session = await auth();
  const branchId = session?.user?.branchId;

  const [productCount, todayTransactions, customerCount, lowStockCount] =
    await Promise.all([
      prisma.product.count({ where: { isActive: true } }),
      prisma.transaction.count({
        where: {
          branchId: branchId!,
          createdAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
          },
          status: "COMPLETED",
        },
      }),
      prisma.customer.count({ where: { isActive: true } }),
      prisma.inventory.findMany({
        where: { branchId: branchId! },
        select: { quantity: true, reorderLevel: true },
      }).then((items) =>
        items.filter((i) => i.reorderLevel > 0 && i.quantity <= i.reorderLevel).length
      ).catch(() => 0),
    ]);

  const stats = [
    {
      title: "Total Products",
      value: productCount,
      icon: Package,
      accent: "text-accent-amber",
    },
    {
      title: "Today's Sales",
      value: todayTransactions,
      icon: ShoppingCart,
      accent: "text-accent-warm",
    },
    {
      title: "Customers",
      value: customerCount,
      icon: Users,
      accent: "text-accent-warm",
    },
    {
      title: "Low Stock",
      value: lowStockCount,
      icon: AlertTriangle,
      accent: "text-status-warning-text",
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Dashboard
        </h1>
        <p className="text-muted-foreground mt-1">
          Welcome back, {session?.user?.name}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title} className="hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-200">
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-muted-foreground font-medium">
                    {stat.title}
                  </p>
                  <p className="text-4xl font-bold tracking-tight text-foreground mt-2">
                    {stat.value}
                  </p>
                </div>
                <stat.icon className={`h-6 w-6 ${stat.accent} opacity-70`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>No transactions yet</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Transactions will appear here once you start using the POS.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Alerts</CardTitle>
            <CardDescription>Stock and expiry notifications</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              No alerts at this time.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
