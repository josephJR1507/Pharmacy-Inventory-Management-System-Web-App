"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  TrendingUp,
  PhilippinePeso,
  ShoppingCart,
  AlertTriangle,
  Package,
  Calendar,
  Download,
  Lightbulb,
} from "lucide-react";
import { format } from "date-fns";
import {
  downloadCSV,
  getSalesInferences,
  getProductInferences,
  getInventoryInferences,
  getExpiringInferences,
} from "@/lib/report-utils";

type SalesReport = {
  summary: {
    totalSales: number;
    totalTransactions: number;
    totalDiscount: number;
    totalCost: number;
    totalProfit: number;
    averageTransaction: number;
  };
  dailySales: { date: string; sales: number; transactions: number }[];
  paymentBreakdown: { cash: number; gcash: number };
};

type ProductReport = {
  bestSelling: {
    productId: string;
    name: string;
    brand: string | null;
    totalQty: number;
    totalRevenue: number;
  }[];
  slowMoving: {
    productId: string;
    name: string;
    brand: string | null;
    totalQty: number;
    totalRevenue: number;
  }[];
};

type InventoryReport = {
  items: {
    productName: string;
    brand: string | null;
    quantity: number;
    unitName: string;
    reorderLevel: number;
    retailPrice: number;
    costPrice: number;
    retailValue: number;
    costValue: number;
    isLow: boolean;
  }[];
  summary: {
    totalProducts: number;
    totalRetailValue: number;
    totalCostValue: number;
    lowStockCount: number;
  };
};

type ExpiryItem = {
  productName: string;
  brand: string | null;
  batchNumber: string | null;
  expirationDate: string;
  quantityRemaining: number;
  unitName: string;
  supplier: string | null;
};

type ExpiringReport = {
  expired: ExpiryItem[];
  expiringSoon: ExpiryItem[];
  summary: { expiredCount: number; expiringSoonCount: number };
};

const PERIODS = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "last30", label: "Last 30 Days" },
  { value: "year", label: "This Year" },
  { value: "custom", label: "Custom Range" },
];

const PIE_COLORS = ["#E8864A", "#D4935C"];

export default function ReportsPage() {
  const [tab, setTab] = useState("sales");
  const [period, setPeriod] = useState("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);

  const [salesData, setSalesData] = useState<SalesReport | null>(null);
  const [productsData, setProductsData] = useState<ProductReport | null>(null);
  const [inventoryData, setInventoryData] = useState<InventoryReport | null>(null);
  const [expiringData, setExpiringData] = useState<ExpiringReport | null>(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ type: tab, period });
    if (period === "custom") {
      if (customFrom) params.set("from", customFrom);
      if (customTo) params.set("to", customTo);
    }

    const res = await fetch(`/api/reports?${params}`);
    const json = await res.json();

    if (json.success) {
      switch (tab) {
        case "sales":
          setSalesData(json.data);
          break;
        case "products":
          setProductsData(json.data);
          break;
        case "inventory":
          setInventoryData(json.data);
          break;
        case "expiring":
          setExpiringData(json.data);
          break;
      }
    }
    setLoading(false);
  }, [tab, period, customFrom, customTo]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const fmt = (n: number) => `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleDownload = () => {
    const dateSuffix = format(new Date(), "yyyy-MM-dd");

    if (tab === "sales" && salesData) {
      downloadCSV(`sales-report-${dateSuffix}`, [
        "Date", "Sales (₱)", "Transactions",
      ], salesData.dailySales.map((d) => [d.date, d.sales.toFixed(2), d.transactions]));
    }

    if (tab === "products" && productsData) {
      const allProducts = [...productsData.bestSelling];
      downloadCSV(`product-report-${dateSuffix}`, [
        "Product", "Brand", "Qty Sold", "Revenue (₱)",
      ], allProducts.map((p) => [p.name, p.brand || "", p.totalQty, p.totalRevenue.toFixed(2)]));
    }

    if (tab === "inventory" && inventoryData) {
      downloadCSV(`inventory-report-${dateSuffix}`, [
        "Product", "Brand", "Stock", "Unit", "Reorder Level", "Retail Price", "Retail Value", "Cost Value", "Status",
      ], inventoryData.items.map((i) => [
        i.productName, i.brand || "", i.quantity, i.unitName, i.reorderLevel,
        i.retailPrice.toFixed(2), i.retailValue.toFixed(2), i.costValue.toFixed(2), i.isLow ? "LOW" : "OK",
      ]));
    }

    if (tab === "expiring" && expiringData) {
      const allBatches = [
        ...expiringData.expired.map((b) => ({ ...b, status: "EXPIRED" })),
        ...expiringData.expiringSoon.map((b) => ({ ...b, status: "EXPIRING" })),
      ];
      downloadCSV(`expiring-report-${dateSuffix}`, [
        "Product", "Brand", "Batch", "Expiry Date", "Remaining", "Unit", "Supplier", "Status",
      ], allBatches.map((b) => [
        b.productName, b.brand || "", b.batchNumber || "", format(new Date(b.expirationDate), "yyyy-MM-dd"),
        b.quantityRemaining, b.unitName, b.supplier || "", b.status,
      ]));
    }
  };

  const getInferences = (): string[] => {
    if (tab === "sales" && salesData) return getSalesInferences(salesData);
    if (tab === "products" && productsData) return getProductInferences(productsData);
    if (tab === "inventory" && inventoryData) return getInventoryInferences(inventoryData);
    if (tab === "expiring" && expiringData) return getExpiringInferences(expiringData);
    return [];
  };

  const inferences = loading ? [] : getInferences();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Reports</h1>
          <p className="text-muted-foreground">Analytics and business insights</p>
        </div>
        {!loading && (
          <Button variant="outline" onClick={handleDownload}>
            <Download className="mr-2 h-4 w-4" />
            Download CSV
          </Button>
        )}
      </div>

      {/* Report type tabs + Period selector */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="sales">Sales</TabsTrigger>
            <TabsTrigger value="products">Products</TabsTrigger>
            <TabsTrigger value="inventory">Inventory</TabsTrigger>
            <TabsTrigger value="expiring">Expiring</TabsTrigger>
          </TabsList>
        </Tabs>

        {(tab === "sales" || tab === "products") && (
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <Select value={period} onValueChange={(v) => { if (v) setPeriod(v); }}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {period === "custom" && (
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-36"
                />
                <span className="text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-36"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-muted-foreground py-12 text-center">Loading report...</p>
      ) : (
        <>
          {/* INFERENCES */}
          {inferences.length > 0 && (
            <Card className="border-accent-warm/10">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-5 w-5 text-accent-warm" />
                  <CardTitle className="text-base">Insights</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {inferences.map((text, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="text-accent-warm mt-0.5">•</span>
                      <span className="text-foreground/80">{text}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* SALES REPORT */}
          {tab === "sales" && salesData && (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Total Sales</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <PhilippinePeso className="h-5 w-5 text-accent-warm" />
                      <span className="text-2xl font-bold text-accent-warm">
                        {fmt(salesData.summary.totalSales)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Profit</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-accent-warm" />
                      <span className="text-2xl font-bold text-accent-warm">
                        {fmt(salesData.summary.totalProfit)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Transactions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="h-5 w-5 text-accent-warm" />
                      <span className="text-2xl font-bold">
                        {salesData.summary.totalTransactions}
                      </span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Avg per Transaction</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-2xl font-bold">
                      {fmt(salesData.summary.averageTransaction)}
                    </span>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle>Daily Sales</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {salesData.dailySales.length > 0 ? (
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={salesData.dailySales}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" strokeOpacity={0.4} />
                          <XAxis dataKey="date" fontSize={12} />
                          <YAxis fontSize={12} />
                          <Tooltip
                            formatter={(value) => [fmt(Number(value)), "Sales"]}
                          />
                          <Bar dataKey="sales" fill="#E8864A" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-muted-foreground text-center py-12">No sales data</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Payment Methods</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {salesData.summary.totalSales > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height={200}>
                          <PieChart>
                            <Pie
                              data={[
                                { name: "Cash", value: salesData.paymentBreakdown.cash },
                                { name: "GCash", value: salesData.paymentBreakdown.gcash },
                              ].filter((d) => d.value > 0)}
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={80}
                              dataKey="value"
                              label={({ name, percent }) =>
                                `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                              }
                            >
                              {PIE_COLORS.map((color, i) => (
                                <Cell key={i} fill={color} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(v) => fmt(Number(v))} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="space-y-2 mt-2">
                          <div className="flex justify-between text-sm">
                            <span className="flex items-center gap-2">
                              <span className="w-3 h-3 rounded bg-emerald-600" /> Cash
                            </span>
                            <span>{fmt(salesData.paymentBreakdown.cash)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="flex items-center gap-2">
                              <span className="w-3 h-3 rounded bg-cyan-600" /> GCash
                            </span>
                            <span>{fmt(salesData.paymentBreakdown.gcash)}</span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="text-muted-foreground text-center py-12">No data</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Total Discounts Given</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-xl font-bold text-status-warning-text">
                      {fmt(salesData.summary.totalDiscount)}
                    </span>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Cost of Goods Sold</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-xl font-bold">
                      {fmt(salesData.summary.totalCost)}
                    </span>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* PRODUCTS REPORT */}
          {tab === "products" && productsData && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Best-Selling Products</CardTitle>
                  <CardDescription>Top 20 by revenue</CardDescription>
                </CardHeader>
                <CardContent>
                  {productsData.bestSelling.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No sales data for this period</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead>Qty Sold</TableHead>
                          <TableHead className="text-right">Revenue</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {productsData.bestSelling.map((p, i) => (
                          <TableRow key={p.productId}>
                            <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                            <TableCell>
                              <span className="font-medium">{p.name}</span>
                              {p.brand && (
                                <span className="text-xs text-muted-foreground ml-1">({p.brand})</span>
                              )}
                            </TableCell>
                            <TableCell>{p.totalQty}</TableCell>
                            <TableCell className="text-right font-medium">
                              {fmt(p.totalRevenue)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Slow-Moving Products</CardTitle>
                  <CardDescription>Bottom 20 by revenue</CardDescription>
                </CardHeader>
                <CardContent>
                  {productsData.slowMoving.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No sales data for this period</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead>Qty Sold</TableHead>
                          <TableHead className="text-right">Revenue</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {productsData.slowMoving.map((p, i) => (
                          <TableRow key={p.productId}>
                            <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                            <TableCell>
                              <span className="font-medium">{p.name}</span>
                              {p.brand && (
                                <span className="text-xs text-muted-foreground ml-1">({p.brand})</span>
                              )}
                            </TableCell>
                            <TableCell>{p.totalQty}</TableCell>
                            <TableCell className="text-right font-medium">
                              {fmt(p.totalRevenue)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* INVENTORY REPORT */}
          {tab === "inventory" && inventoryData && (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Total Products</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-2xl font-bold">
                      {inventoryData.summary.totalProducts}
                    </span>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Retail Value</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-2xl font-bold text-accent-warm">
                      {fmt(inventoryData.summary.totalRetailValue)}
                    </span>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Cost Value</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-2xl font-bold">
                      {fmt(inventoryData.summary.totalCostValue)}
                    </span>
                  </CardContent>
                </Card>
                <Card className={inventoryData.summary.lowStockCount > 0 ? "border-status-warning-bg bg-status-warning-bg/50" : ""}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Low Stock</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-2xl font-bold text-status-warning-text">
                      {inventoryData.summary.lowStockCount}
                    </span>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Inventory Valuation</CardTitle>
                  <CardDescription>All products with stock values</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Stock</TableHead>
                        <TableHead>Retail Price</TableHead>
                        <TableHead>Retail Value</TableHead>
                        <TableHead>Cost Value</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventoryData.items.map((item, i) => (
                        <TableRow key={i}>
                          <TableCell>
                            <span className="font-medium">{item.productName}</span>
                            {item.brand && (
                              <span className="text-xs text-muted-foreground ml-1">({item.brand})</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {item.quantity} {item.unitName}{item.quantity !== 1 ? "s" : ""}
                          </TableCell>
                          <TableCell>{fmt(item.retailPrice)}</TableCell>
                          <TableCell className="font-medium">{fmt(item.retailValue)}</TableCell>
                          <TableCell>{fmt(item.costValue)}</TableCell>
                          <TableCell>
                            {item.isLow ? (
                              <Badge className="bg-status-warning-bg text-status-warning-text" variant="secondary">
                                <AlertTriangle className="h-3 w-3 mr-1" />Low
                              </Badge>
                            ) : (
                              <Badge className="bg-accent-warm/15 text-accent-warm" variant="secondary">
                                OK
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}

          {/* EXPIRING REPORT */}
          {tab === "expiring" && expiringData && (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <Card className={expiringData.summary.expiredCount > 0 ? "border-status-error-bg bg-status-error-bg/50" : ""}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Expired</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-2xl font-bold text-status-error-text">
                      {expiringData.summary.expiredCount} batch{expiringData.summary.expiredCount !== 1 && "es"}
                    </span>
                  </CardContent>
                </Card>
                <Card className={expiringData.summary.expiringSoonCount > 0 ? "border-status-warning-bg bg-status-warning-bg/40" : ""}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Expiring Within 60 Days</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <span className="text-2xl font-bold text-status-warning-text">
                      {expiringData.summary.expiringSoonCount} batch{expiringData.summary.expiringSoonCount !== 1 && "es"}
                    </span>
                  </CardContent>
                </Card>
              </div>

              {expiringData.expired.length > 0 && (
                <Card className="border-status-error-bg">
                  <CardHeader>
                    <CardTitle className="text-status-error-text">Expired Products</CardTitle>
                    <CardDescription>These batches have passed their expiration date</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead>Batch</TableHead>
                          <TableHead>Expired</TableHead>
                          <TableHead>Remaining</TableHead>
                          <TableHead>Supplier</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {expiringData.expired.map((b, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium">{b.productName}</TableCell>
                            <TableCell>{b.batchNumber || "—"}</TableCell>
                            <TableCell className="text-status-error-text">
                              {format(new Date(b.expirationDate), "MMM dd, yyyy")}
                            </TableCell>
                            <TableCell>{b.quantityRemaining} {b.unitName}{b.quantityRemaining !== 1 ? "s" : ""}</TableCell>
                            <TableCell>{b.supplier || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {expiringData.expiringSoon.length > 0 && (
                <Card className="border-status-warning-bg">
                  <CardHeader>
                    <CardTitle className="text-status-warning-text">Expiring Soon</CardTitle>
                    <CardDescription>These batches expire within the next 60 days</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead>Batch</TableHead>
                          <TableHead>Expires</TableHead>
                          <TableHead>Remaining</TableHead>
                          <TableHead>Supplier</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {expiringData.expiringSoon.map((b, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium">{b.productName}</TableCell>
                            <TableCell>{b.batchNumber || "—"}</TableCell>
                            <TableCell className="text-status-warning-text">
                              {format(new Date(b.expirationDate), "MMM dd, yyyy")}
                            </TableCell>
                            <TableCell>{b.quantityRemaining} {b.unitName}{b.quantityRemaining !== 1 ? "s" : ""}</TableCell>
                            <TableCell>{b.supplier || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {expiringData.expired.length === 0 && expiringData.expiringSoon.length === 0 && (
                <Card>
                  <CardContent className="py-12 text-center text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>No expired or expiring products found.</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
