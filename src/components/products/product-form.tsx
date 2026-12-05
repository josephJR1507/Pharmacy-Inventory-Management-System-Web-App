"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

type Category = { id: string; name: string };
type SupplierOption = { id: string; name: string };

type UnitRow = {
  unitName: string;
  conversionFactor: number;
  sellingPrice: number;
  isBaseUnit: boolean;
};

type SupplierRow = {
  supplierId: string;
  costPrice: number;
  isPreferred: boolean;
};

type ProductData = {
  id?: string;
  name: string;
  genericName: string | null;
  brand: string | null;
  categoryId: string | null;
  barcode: string | null;
  sku: string | null;
  description: string | null;
  requiresRx: boolean;
  units: UnitRow[];
  productSuppliers?: { supplierId: string; costPrice: number; isPreferred: boolean }[];
};

export function ProductForm({ product }: { product?: ProductData }) {
  const router = useRouter();
  const isEdit = !!product?.id;
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);

  const [form, setForm] = useState({
    name: product?.name || "",
    genericName: product?.genericName || "",
    brand: product?.brand || "",
    categoryId: product?.categoryId || "",
    barcode: product?.barcode || "",
    sku: product?.sku || "",
    description: product?.description || "",
    requiresRx: product?.requiresRx || false,
  });

  const [units, setUnits] = useState<UnitRow[]>(
    product?.units?.length
      ? product.units
      : [{ unitName: "Piece", conversionFactor: 1, sellingPrice: 0, isBaseUnit: true }]
  );

  const [supplierLinks, setSupplierLinks] = useState<SupplierRow[]>(
    product?.productSuppliers?.map((ps) => ({
      supplierId: ps.supplierId,
      costPrice: ps.costPrice,
      isPreferred: ps.isPreferred,
    })) || []
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/suppliers").then((r) => r.json()),
    ]).then(([catJson, supJson]) => {
      if (catJson.success) setCategories(catJson.data);
      if (supJson.success) setSuppliers(supJson.data);
    });
  }, []);

  const addUnit = () => {
    setUnits([
      ...units,
      { unitName: "", conversionFactor: 1, sellingPrice: 0, isBaseUnit: false },
    ]);
  };

  const removeUnit = (index: number) => {
    if (units[index].isBaseUnit) {
      toast.error("Cannot remove base unit");
      return;
    }
    setUnits(units.filter((_, i) => i !== index));
  };

  const updateUnit = (index: number, field: keyof UnitRow, value: unknown) => {
    const updated = [...units];
    if (field === "isBaseUnit" && value === true) {
      updated.forEach((u) => (u.isBaseUnit = false));
    }
    (updated[index] as Record<string, unknown>)[field] = value;
    if (field === "isBaseUnit" && value === true) {
      updated[index].conversionFactor = 1;
    }
    setUnits(updated);
  };

  const addSupplier = () => {
    setSupplierLinks([
      ...supplierLinks,
      { supplierId: "", costPrice: 0, isPreferred: false },
    ]);
  };

  const removeSupplier = (index: number) => {
    setSupplierLinks(supplierLinks.filter((_, i) => i !== index));
  };

  const updateSupplier = (
    index: number,
    field: keyof SupplierRow,
    value: unknown
  ) => {
    const updated = [...supplierLinks];
    (updated[index] as Record<string, unknown>)[field] = value;
    setSupplierLinks(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const hasBase = units.some((u) => u.isBaseUnit);
    if (!hasBase) {
      toast.error("You must mark one unit as the base unit");
      return;
    }

    const emptyUnits = units.some((u) => !u.unitName);
    if (emptyUnits) {
      toast.error("All units must have a name");
      return;
    }

    setSaving(true);

    const payload = {
      ...form,
      categoryId: form.categoryId || undefined,
      barcode: form.barcode || undefined,
      sku: form.sku || undefined,
      genericName: form.genericName || undefined,
      brand: form.brand || undefined,
      description: form.description || undefined,
      units,
      suppliers: supplierLinks.filter((s) => s.supplierId),
    };

    const url = isEdit ? `/api/products/${product.id}` : "/api/products";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    setSaving(false);

    if (json.success) {
      toast.success(isEdit ? "Product updated" : "Product created");
      router.push("/products");
      router.refresh();
    } else {
      toast.error(json.error || "Something went wrong");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Info */}
      <Card>
        <CardHeader>
          <CardTitle>Product Information</CardTitle>
          <CardDescription>Basic product details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Product Name *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="genericName">Generic Name</Label>
              <Input
                id="genericName"
                value={form.genericName}
                onChange={(e) =>
                  setForm({ ...form, genericName: e.target.value })
                }
                placeholder="e.g. Paracetamol"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brand">Brand</Label>
              <Input
                id="brand"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select
                items={[{ value: "none", label: "No category" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
                value={form.categoryId || null}
                onValueChange={(v) =>
                  setForm({ ...form, categoryId: v === "none" ? "" : (v ?? "") })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Category</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="barcode">Barcode</Label>
              <Input
                id="barcode"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                placeholder="Enter or scan barcode"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sku">SKU</Label>
              <Input
                id="sku"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="requiresRx"
                checked={form.requiresRx}
                onChange={(e) =>
                  setForm({ ...form, requiresRx: e.target.checked })
                }
                className="h-4 w-4 rounded border-gray-300"
              />
              <Label htmlFor="requiresRx">Requires Prescription</Label>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      {/* Units */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Selling Units</CardTitle>
              <CardDescription>
                Define how this product is sold (e.g. Piece, Strip, Box).
                The base unit must have a conversion factor of 1.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addUnit}>
              <Plus className="mr-1 h-4 w-4" />
              Add Unit
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {units.map((unit, i) => (
              <div
                key={i}
                className="flex items-end gap-3 p-3 rounded-lg border bg-surface-bg"
              >
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Unit Name</Label>
                  <Input
                    value={unit.unitName}
                    onChange={(e) => updateUnit(i, "unitName", e.target.value)}
                    placeholder="e.g. Piece"
                    required
                  />
                </div>
                <div className="w-32 space-y-1">
                  <Label className="text-xs">= Base Units</Label>
                  <Input
                    type="number"
                    min={1}
                    value={unit.conversionFactor}
                    onChange={(e) =>
                      updateUnit(i, "conversionFactor", parseInt(e.target.value) || 1)
                    }
                    disabled={unit.isBaseUnit}
                    required
                  />
                </div>
                <div className="w-32 space-y-1">
                  <Label className="text-xs">Sell Price (₱)</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={unit.sellingPrice}
                    onChange={(e) =>
                      updateUnit(i, "sellingPrice", parseFloat(e.target.value) || 0)
                    }
                    required
                  />
                </div>
                <div className="flex items-center gap-2 pb-1">
                  <input
                    type="radio"
                    name="baseUnit"
                    checked={unit.isBaseUnit}
                    onChange={() => updateUnit(i, "isBaseUnit", true)}
                    className="h-4 w-4"
                  />
                  <Label className="text-xs whitespace-nowrap">Base</Label>
                </div>
                {!unit.isBaseUnit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeUnit(i)}
                    className="text-status-error-text shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Example: If 1 Box = 10 Strips and 1 Strip = 10 Pieces, set Piece as
            base (factor=1), Strip factor=10, Box factor=100.
          </p>
        </CardContent>
      </Card>

      {/* Suppliers */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Suppliers</CardTitle>
              <CardDescription>
                Link suppliers and their cost prices for this product
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addSupplier}
            >
              <Plus className="mr-1 h-4 w-4" />
              Add Supplier
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {supplierLinks.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No suppliers linked. You can add them later.
            </p>
          ) : (
            <div className="space-y-3">
              {supplierLinks.map((link, i) => (
                <div key={i} className="flex items-end gap-3 p-3 rounded-lg border bg-surface-bg">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Supplier</Label>
                    <Select
                      items={suppliers.map((s) => ({ value: s.id, label: s.name }))}
                      value={link.supplierId || null}
                      onValueChange={(v) =>
                        updateSupplier(i, "supplierId", v ?? "")
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-36 space-y-1">
                    <Label className="text-xs">Cost Price (₱)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={link.costPrice}
                      onChange={(e) =>
                        updateSupplier(
                          i,
                          "costPrice",
                          parseFloat(e.target.value) || 0
                        )
                      }
                    />
                  </div>
                  <div className="flex items-center gap-2 pb-1">
                    <input
                      type="checkbox"
                      checked={link.isPreferred}
                      onChange={(e) =>
                        updateSupplier(i, "isPreferred", e.target.checked)
                      }
                      className="h-4 w-4"
                    />
                    <Label className="text-xs">Preferred</Label>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeSupplier(i)}
                    className="text-status-error-text shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/products")}
        >
          Cancel
        </Button>
        <Button
          type="submit"
         
          disabled={saving}
        >
          {saving
            ? "Saving..."
            : isEdit
              ? "Update Product"
              : "Create Product"}
        </Button>
      </div>
    </form>
  );
}
