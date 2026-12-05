"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Search, PackagePlus, PackageMinus, AlertTriangle, ArrowLeftRight } from "lucide-react";
import { useSession } from "next-auth/react";
import { hasMinRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { format } from "date-fns";
import toast from "react-hot-toast";

type InventoryUnit = {
  unitName: string;
  conversionFactor: number;
  isBaseUnit: boolean;
};

type InventoryItem = {
  id: string;
  productId: string;
  quantity: number;
  reorderLevel: number;
  product: {
    id: string;
    name: string;
    genericName: string | null;
    brand: string | null;
    barcode: string | null;
    category: { name: string } | null;
    units: InventoryUnit[];
  };
  nearestExpiry: { date: string; qty: number } | null;
};

export default function InventoryPage() {
  const { data: session } = useSession();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [reorderDialog, setReorderDialog] = useState<InventoryItem | null>(null);
  const [reorderValue, setReorderValue] = useState(0);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (filter !== "all") params.set("filter", filter);

    const res = await fetch(`/api/inventory?${params}`);
    const json = await res.json();
    if (json.success) setItems(json.data);
    setLoading(false);
  }, [search, filter]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const formatStock = (item: InventoryItem) => {
    const baseUnit = item.product.units.find((u) => u.isBaseUnit);
    const unitName = baseUnit?.unitName || "unit";
    return `${item.quantity} ${unitName}${item.quantity !== 1 ? "s" : ""}`;
  };

  const handleReorderSave = async () => {
    if (!reorderDialog) return;
    const res = await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: reorderDialog.productId,
        reorderLevel: reorderValue,
      }),
    });
    const json = await res.json();
    if (json.success) {
      toast.success("Reorder level updated");
      setReorderDialog(null);
      fetchInventory();
    } else {
      toast.error(json.error || "Failed to update");
    }
  };

  const lowCount = items.filter(
    (i) => i.reorderLevel > 0 && i.quantity <= i.reorderLevel
  ).length;

  const expiringCount = items.filter((i) => i.nearestExpiry).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Stock levels</h1>
          <p className="text-muted-foreground">How much of each product is on the shelf</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Link href="/inventory/receive">
            <Button>
              <PackagePlus className="mr-2 h-4 w-4" />
              Receive a delivery
            </Button>
          </Link>
          <Link href="/inventory/adjustments">
            <Button variant="outline">
              <PackageMinus className="mr-2 h-4 w-4" />
              Correct stock
            </Button>
          </Link>
          {hasMinRole((session?.user?.role ?? "CASHIER") as Role, "BRANCH_MANAGER") && (
            <Link href="/inventory/transfers">
              <Button variant="outline">
                <ArrowLeftRight className="mr-2 h-4 w-4" />
                Transfer to branch
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Products
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{items.length}</p>
          </CardContent>
        </Card>
        <Card className={lowCount > 0 ? "border-status-warning-bg bg-status-warning-bg/50" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Low Stock Items
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-3xl font-bold ${lowCount > 0 ? "text-status-warning-text" : ""}`}>{lowCount}</p>
          </CardContent>
        </Card>
        <Card className={expiringCount > 0 ? "border-status-error-bg bg-status-error-bg/50" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Expiring Soon
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-3xl font-bold ${expiringCount > 0 ? "text-status-error-text" : ""}`}>{expiringCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <CardTitle>Stock Levels</CardTitle>
              <CardDescription>Current inventory across all products</CardDescription>
            </div>
            <div className="flex gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 w-64"
                />
              </div>
              <Tabs value={filter} onValueChange={setFilter}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="low">Low Stock</TabsTrigger>
                  <TabsTrigger value="expiring">Expiring</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Loading...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No inventory items found.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Reorder Level</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Nearest Expiry</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const isLow =
                    item.reorderLevel > 0 && item.quantity <= item.reorderLevel;
                  const isExpiring = !!item.nearestExpiry;
                  const isExpired = item.nearestExpiry
                    ? new Date(item.nearestExpiry.date) < new Date()
                    : false;

                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{item.product.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {[item.product.genericName, item.product.brand]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.product.category?.name || "—"}
                      </TableCell>
                      <TableCell className={isLow ? "text-status-error-text font-medium" : ""}>
                        {formatStock(item)}
                      </TableCell>
                      <TableCell>
                        <button
                          className="text-sm text-brand hover:underline cursor-pointer"
                          onClick={() => {
                            setReorderDialog(item);
                            setReorderValue(item.reorderLevel);
                          }}
                        >
                          {item.reorderLevel > 0 ? item.reorderLevel : "Set"}
                        </button>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {isLow && (
                            <Badge className="bg-status-warning-bg text-status-warning-text" variant="secondary">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Low
                            </Badge>
                          )}
                          {isExpired && (
                            <Badge className="bg-status-error-bg text-status-error-text" variant="secondary">
                              Expired
                            </Badge>
                          )}
                          {isExpiring && !isExpired && (
                            <Badge className="bg-status-warning-bg text-status-warning-text" variant="secondary">
                              Expiring
                            </Badge>
                          )}
                          {item.quantity <= 0 && !isLow && (
                            <Badge variant="destructive">Out of stock</Badge>
                          )}
                          {item.quantity > 0 && !isLow && !isExpiring && (
                            <Badge className="bg-brand/15 text-brand" variant="secondary">
                              OK
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.nearestExpiry
                          ? format(
                              new Date(item.nearestExpiry.date),
                              "MMM dd, yyyy"
                            )
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/products/${item.productId}`}>
                          <Button variant="ghost" size="sm">
                            View
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Reorder Level Dialog */}
      <Dialog
        open={!!reorderDialog}
        onOpenChange={() => setReorderDialog(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Set Reorder Level</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {reorderDialog?.product.name} — alert when stock falls to this level
            (counted in the smallest unit, e.g. pieces)
          </p>
          <div className="space-y-2">
            <Label htmlFor="reorderLevel">Reorder Level</Label>
            <Input
              id="reorderLevel"
              type="number"
              min={0}
              value={reorderValue}
              onChange={(e) => setReorderValue(parseInt(e.target.value) || 0)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setReorderDialog(null)}>
              Cancel
            </Button>
            <Button
             
              onClick={handleReorderSave}
            >
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
