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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Plus, Search, Eye, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

type ProductUnit = {
  unitName: string;
  sellingPrice: number;
  isBaseUnit: boolean;
  conversionFactor: number;
};

type Product = {
  id: string;
  name: string;
  genericName: string | null;
  brand: string | null;
  barcode: string | null;
  sku: string | null;
  isActive: boolean;
  category: { id: string; name: string } | null;
  units: ProductUnit[];
  inventory: { quantity: number; reorderLevel: number }[];
};

type Category = { id: string; name: string };

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [total, setTotal] = useState(0);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (categoryFilter) params.set("categoryId", categoryFilter);

    const res = await fetch(`/api/products?${params}`);
    const json = await res.json();
    if (json.success) {
      setProducts(json.data);
      setTotal(json.pagination.total);
    }
    setLoading(false);
  }, [search, categoryFilter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setCategories(json.data);
      });
  }, []);

  const getBaseUnit = (units: ProductUnit[]) =>
    units.find((u) => u.isBaseUnit);

  const getStock = (product: Product) => {
    const inv = product.inventory[0];
    if (!inv) return 0;
    return inv.quantity;
  };

  const getReorderLevel = (product: Product) => {
    const inv = product.inventory[0];
    if (!inv) return 0;
    return inv.reorderLevel;
  };

  const formatPrice = (price: number) =>
    `₱${price.toFixed(2)}`;

  const formatStock = (product: Product) => {
    const stock = getStock(product);
    const baseUnit = getBaseUnit(product.units);
    if (!baseUnit) return `${stock}`;

    const largestUnit = [...product.units].sort(
      (a, b) => b.conversionFactor - a.conversionFactor
    )[0];

    if (largestUnit.conversionFactor === 1) {
      return `${stock} ${baseUnit.unitName}${stock !== 1 ? "s" : ""}`;
    }

    const largeCount = Math.floor(stock / largestUnit.conversionFactor);
    const remainder = stock % largestUnit.conversionFactor;

    if (largeCount > 0 && remainder > 0) {
      return `${largeCount} ${largestUnit.unitName}${largeCount !== 1 ? "s" : ""}, ${remainder} ${baseUnit.unitName}${remainder !== 1 ? "s" : ""}`;
    }
    if (largeCount > 0) {
      return `${largeCount} ${largestUnit.unitName}${largeCount !== 1 ? "s" : ""}`;
    }
    return `${stock} ${baseUnit.unitName}${stock !== 1 ? "s" : ""}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Products</h1>
          <p className="text-muted-foreground">Everything you sell, with its units and prices</p>
        </div>
        <Link href="/products/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Product
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <CardTitle>All Products</CardTitle>
              <CardDescription>{total} product{total !== 1 && "s"}</CardDescription>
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
              <Select
                items={[{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
                value={categoryFilter || "all"}
                onValueChange={(v) => setCategoryFilter(v === "all" ? "" : (v ?? ""))}
              >
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Loading...</p>
          ) : products.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              {search || categoryFilter
                ? "No products match your filters."
                : "No products yet. Add your first product."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const stock = getStock(product);
                  const reorder = getReorderLevel(product);
                  const isLow = reorder > 0 && stock <= reorder;

                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{product.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {[product.genericName, product.brand]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        {product.category?.name || "—"}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {product.units.map((u) => (
                            <div key={u.unitName}>
                              {formatPrice(u.sellingPrice)}/{u.unitName}
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={isLow ? "text-status-error-text font-medium" : ""}>
                          {formatStock(product)}
                        </span>
                        {isLow && (
                          <Badge className="ml-2 bg-status-error-bg text-status-error-text" variant="secondary">
                            Low
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            product.isActive
                              ? "bg-brand/15 text-brand"
                              : "bg-surface-bg text-muted-foreground"
                          }
                          variant="secondary"
                        >
                          {product.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Link href={`/products/${product.id}`}>
                            <Button variant="outline" size="sm">
                              <Eye className="h-4 w-4" />
                            View
                            </Button>
                          </Link>
                          <Link href={`/products/${product.id}?edit=true`}>
                            <Button variant="outline" size="sm">
                              <Pencil className="h-4 w-4" />
                            Edit
                            </Button>
                          </Link>
                          {product.isActive && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={async () => {
                                if (!confirm(`Deactivate "${product.name}"? It will no longer be sold.`)) return;
                                const res = await fetch(`/api/products/${product.id}`, { method: "DELETE" });
                                const json = await res.json();
                                if (json.success) {
                                  toast.success("Product deactivated");
                                  fetchProducts();
                                } else {
                                  toast.error(json.error || "Failed to deactivate");
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                              Deactivate
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
