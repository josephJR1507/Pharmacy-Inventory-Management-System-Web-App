"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Pencil } from "lucide-react";
import { ProductForm } from "@/components/products/product-form";
import { format } from "date-fns";

type ProductDetail = {
  id: string;
  name: string;
  genericName: string | null;
  brand: string | null;
  barcode: string | null;
  sku: string | null;
  description: string | null;
  requiresRx: boolean;
  isActive: boolean;
  categoryId: string | null;
  category: { id: string; name: string } | null;
  units: {
    id: string;
    unitName: string;
    conversionFactor: number;
    sellingPrice: number;
    isBaseUnit: boolean;
  }[];
  productSuppliers: {
    supplierId: string;
    costPrice: number;
    isPreferred: boolean;
    supplier: { id: string; name: string };
  }[];
  inventory: { quantity: number; reorderLevel: number }[];
  batches: {
    id: string;
    batchNumber: string | null;
    expirationDate: string | null;
    costPrice: number;
    quantityRemaining: number;
    receivedAt: string;
    supplier: { name: string } | null;
  }[];
};

export default function ProductDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const isEditMode = searchParams.get("edit") === "true";

  useEffect(() => {
    fetch(`/api/products/${params.id}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setProduct(json.data);
        setLoading(false);
      });
  }, [params.id]);

  if (loading) {
    return <p className="text-muted-foreground py-8 text-center">Loading product...</p>;
  }

  if (!product) {
    return <p className="text-muted-foreground py-8 text-center">Product not found.</p>;
  }

  if (isEditMode) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Edit Product</h1>
          <p className="text-muted-foreground">Update {product.name}</p>
        </div>
        <ProductForm product={product} />
      </div>
    );
  }

  const stock = product.inventory[0]?.quantity || 0;
  const reorderLevel = product.inventory[0]?.reorderLevel || 0;
  const baseUnit = product.units.find((u) => u.isBaseUnit);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" aria-label="Back to products" title="Back to products" onClick={() => router.push("/products")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{product.name}</h1>
            <p className="text-muted-foreground">
              {[product.genericName, product.brand].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => router.push(`/products/${product.id}?edit=true`)}
        >
          <Pencil className="mr-2 h-4 w-4" />
          Edit Product
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Details */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Product Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Category</span>
                <p className="font-medium">{product.category?.name || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Barcode</span>
                <p className="font-medium">{product.barcode || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">SKU</span>
                <p className="font-medium">{product.sku || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Requires Prescription</span>
                <p className="font-medium">{product.requiresRx ? "Yes" : "No"}</p>
              </div>
            </div>
            {product.description && (
              <>
                <Separator />
                <div>
                  <span className="text-sm text-muted-foreground">Description</span>
                  <p className="text-sm mt-1">{product.description}</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Stock Info */}
        <Card>
          <CardHeader>
            <CardTitle>Stock</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm text-muted-foreground">Current Stock</span>
              <p className="text-2xl font-bold">
                {stock} {baseUnit?.unitName || "units"}
              </p>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Reorder Level</span>
              <p className="font-medium">
                {reorderLevel > 0 ? `${reorderLevel} ${baseUnit?.unitName || "units"}` : "Not set"}
              </p>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Status</span>
              <div className="mt-1">
                {reorderLevel > 0 && stock <= reorderLevel ? (
                  <Badge className="bg-status-error-bg text-status-error-text" variant="secondary">Low Stock</Badge>
                ) : (
                  <Badge className="bg-brand/15 text-brand" variant="secondary">In Stock</Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pricing */}
      <Card>
        <CardHeader>
          <CardTitle>Selling Units & Pricing</CardTitle>
          <CardDescription>How this product is sold</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Unit</TableHead>
                <TableHead>Conversion</TableHead>
                <TableHead>Selling Price</TableHead>
                <TableHead>Type</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {product.units.map((unit) => (
                <TableRow key={unit.id}>
                  <TableCell className="font-medium">{unit.unitName}</TableCell>
                  <TableCell>
                    1 {unit.unitName} = {unit.conversionFactor}{" "}
                    {baseUnit?.unitName || "base"}
                    {unit.conversionFactor > 1 ? "s" : ""}
                  </TableCell>
                  <TableCell>₱{unit.sellingPrice.toFixed(2)}</TableCell>
                  <TableCell>
                    {unit.isBaseUnit && (
                      <Badge variant="secondary" className="bg-brand/20 text-brand">
                        Base Unit
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Suppliers */}
      {product.productSuppliers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Suppliers</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Cost Price</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {product.productSuppliers.map((ps) => (
                  <TableRow key={ps.supplierId}>
                    <TableCell className="font-medium">
                      {ps.supplier.name}
                    </TableCell>
                    <TableCell>₱{ps.costPrice.toFixed(2)}</TableCell>
                    <TableCell>
                      {ps.isPreferred && (
                        <Badge variant="secondary" className="bg-brand/15 text-brand">
                          Preferred
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Batches */}
      {product.batches.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Active Batches</CardTitle>
            <CardDescription>
              Batches with remaining stock (FIFO order)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch #</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Remaining</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Received</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {product.batches.map((batch) => (
                  <TableRow key={batch.id}>
                    <TableCell className="font-medium">
                      {batch.batchNumber || "—"}
                    </TableCell>
                    <TableCell>{batch.supplier?.name || "—"}</TableCell>
                    <TableCell>
                      {batch.quantityRemaining} {baseUnit?.unitName || "units"}
                    </TableCell>
                    <TableCell>₱{batch.costPrice.toFixed(2)}</TableCell>
                    <TableCell>
                      {batch.expirationDate
                        ? format(new Date(batch.expirationDate), "MMM dd, yyyy")
                        : "—"}
                    </TableCell>
                    <TableCell>
                      {format(new Date(batch.receivedAt), "MMM dd, yyyy")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
