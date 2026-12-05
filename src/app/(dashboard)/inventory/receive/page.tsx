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
import { Plus, Trash2, ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";

type Product = {
  id: string;
  name: string;
  brand: string | null;
  units: { id: string; unitName: string; conversionFactor: number; isBaseUnit: boolean }[];
};

type Supplier = { id: string; name: string };

type ReceiveItem = {
  productId: string;
  unitId: string;
  batchNumber: string;
  expirationDate: string;
  quantityReceived: number;
  costPrice: number;
};

export default function ReceiveStockPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [saving, setSaving] = useState(false);

  const [supplierId, setSupplierId] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ReceiveItem[]>([
    {
      productId: "",
      unitId: "",
      batchNumber: "",
      expirationDate: "",
      quantityReceived: 1,
      costPrice: 0,
    },
  ]);

  useEffect(() => {
    Promise.all([
      fetch("/api/products?limit=500").then((r) => r.json()),
      fetch("/api/suppliers").then((r) => r.json()),
    ]).then(([prodJson, supJson]) => {
      if (prodJson.success) setProducts(prodJson.data);
      if (supJson.success) setSuppliers(supJson.data);
    });
  }, []);

  const addItem = () => {
    setItems([
      ...items,
      {
        productId: "",
        unitId: "",
        batchNumber: "",
        expirationDate: "",
        quantityReceived: 1,
        costPrice: 0,
      },
    ]);
  };

  const removeItem = (index: number) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: keyof ReceiveItem, value: unknown) => {
    const updated = [...items];
    (updated[index] as Record<string, unknown>)[field] = value;

    // Auto-select base unit when product changes
    if (field === "productId") {
      const product = products.find((p) => p.id === value);
      if (product) {
        const baseUnit = product.units.find((u) => u.isBaseUnit);
        if (baseUnit) {
          updated[index].unitId = baseUnit.id;
        }
      }
    }

    setItems(updated);
  };

  const getProductUnits = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    return product?.units || [];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const emptyProducts = items.some((i) => !i.productId);
    if (emptyProducts) {
      toast.error("All items must have a product selected");
      return;
    }

    setSaving(true);

    const res = await fetch("/api/inventory/receive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: supplierId || undefined,
        referenceNumber: referenceNumber || undefined,
        notes: notes || undefined,
        items: items.map((i) => ({
          productId: i.productId,
          unitId: i.unitId || undefined,
          batchNumber: i.batchNumber || undefined,
          expirationDate: i.expirationDate || undefined,
          quantityReceived: i.quantityReceived,
          costPrice: i.costPrice,
        })),
      }),
    });

    const json = await res.json();
    setSaving(false);

    if (json.success) {
      toast.success("Stock received successfully");
      router.push("/inventory");
    } else {
      toast.error(json.error || "Failed to receive stock");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" aria-label="Back to stock levels" title="Back to stock levels" onClick={() => router.push("/inventory")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Receive a delivery</h1>
          <p className="text-muted-foreground">Add the stock that arrived from a supplier</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Header */}
        <Card>
          <CardHeader>
            <CardTitle>Delivery Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Supplier</Label>
                <Select items={[{ value: "none", label: "No supplier" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]} value={supplierId || null} onValueChange={(v) => setSupplierId(v === "none" ? "" : (v ?? ""))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Supplier</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Reference / DR Number</Label>
                <Input
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="e.g. DR-2024-001"
                />
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={1}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Items */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Items Received</CardTitle>
                <CardDescription>
                  Add all products received in this delivery
                </CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addItem}>
                <Plus className="mr-1 h-4 w-4" />
                Add Item
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {items.map((item, i) => (
              <div
                key={i}
                className="p-4 rounded-lg border bg-surface-bg space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">
                    Item {i + 1}
                  </span>
                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => removeItem(i)}
                    >
                      <Trash2 className="h-4 w-4" />
                            Remove
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Product *</Label>
                    <Select
                      items={products.map((p) => ({ value: p.id, label: `${p.name}${p.brand ? ` (${p.brand})` : ""}` }))}
                      value={item.productId || null}
                      onValueChange={(v) => updateItem(i, "productId", v ?? "")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select product" />
                      </SelectTrigger>
                      <SelectContent>
                        {products.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} {p.brand ? `(${p.brand})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Unit</Label>
                    <Select
                      items={getProductUnits(item.productId).map((u) => ({ value: u.id, label: `${u.unitName}${u.isBaseUnit ? " (smallest unit)" : ` (holds ${u.conversionFactor})`}` }))}
                      value={item.unitId || null}
                      onValueChange={(v) => updateItem(i, "unitId", v ?? "")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select unit" />
                      </SelectTrigger>
                      <SelectContent>
                        {getProductUnits(item.productId).map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.unitName}
                            {u.isBaseUnit ? " (smallest unit)" : ` (holds ${u.conversionFactor})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Quantity *</Label>
                    <Input
                      type="number"
                      min={1}
                      value={item.quantityReceived}
                      onChange={(e) =>
                        updateItem(i, "quantityReceived", parseInt(e.target.value) || 1)
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Batch Number</Label>
                    <Input
                      value={item.batchNumber}
                      onChange={(e) => updateItem(i, "batchNumber", e.target.value)}
                      placeholder="e.g. BN-2024-001"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Expiration Date</Label>
                    <Input
                      type="date"
                      value={item.expirationDate}
                      onChange={(e) =>
                        updateItem(i, "expirationDate", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Cost Price (₱ per unit)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.costPrice}
                      onChange={(e) =>
                        updateItem(i, "costPrice", parseFloat(e.target.value) || 0)
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/inventory")}
          >
            Cancel
          </Button>
          <Button
            type="submit"
           
            disabled={saving}
          >
            {saving ? "Saving..." : "Receive Stock"}
          </Button>
        </div>
      </form>
    </div>
  );
}
