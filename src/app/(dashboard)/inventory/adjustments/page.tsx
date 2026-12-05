"use client";

import { useEffect, useState, useCallback } from "react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

type Product = { id: string; name: string; brand: string | null };

type Adjustment = {
  id: string;
  adjustmentType: string;
  quantity: number;
  reason: string | null;
  createdAt: string;
  product: { name: string };
  batch: { batchNumber: string | null } | null;
  adjustedBy: { firstName: string; lastName: string };
};

const ADJUSTMENT_TYPES = [
  { value: "DAMAGE", label: "Damage" },
  { value: "LOSS", label: "Loss" },
  { value: "EXPIRED", label: "Expired" },
  { value: "ADJUSTMENT", label: "Correction" },
  { value: "RETURN", label: "Supplier Return" },
];

const typeColors: Record<string, string> = {
  DAMAGE: "bg-status-error-bg text-status-error-text",
  LOSS: "bg-status-error-bg text-status-error-text",
  EXPIRED: "bg-status-warning-bg text-status-warning-text",
  ADJUSTMENT: "bg-brand/20 text-brand",
  RETURN: "bg-brand/15 text-brand",
};

export default function AdjustmentsPage() {
  const router = useRouter();
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    productId: "",
    adjustmentType: "DAMAGE",
    quantity: -1,
    reason: "",
  });

  const fetchAdjustments = useCallback(async () => {
    const res = await fetch("/api/inventory/adjustments");
    const json = await res.json();
    if (json.success) setAdjustments(json.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAdjustments();
    fetch("/api/products?limit=500")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setProducts(json.data);
      });
  }, [fetchAdjustments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const res = await fetch("/api/inventory/adjustments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setSaving(false);

    if (json.success) {
      toast.success("Adjustment recorded");
      setDialogOpen(false);
      setForm({ productId: "", adjustmentType: "DAMAGE", quantity: -1, reason: "" });
      fetchAdjustments();
    } else {
      toast.error(json.error || "Failed to record adjustment");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" aria-label="Back to stock levels" title="Back to stock levels" onClick={() => router.push("/inventory")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Correct stock</h1>
            <p className="text-muted-foreground">Fix counts after damage, loss, expiry or a recount</p>
          </div>
        </div>
        <Button
         
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Adjustment
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Adjustment History</CardTitle>
          <CardDescription>
            {adjustments.length} adjustment{adjustments.length !== 1 && "s"}{" "}
            recorded
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Loading...</p>
          ) : adjustments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No adjustments recorded yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adjustments.map((adj) => (
                  <TableRow key={adj.id}>
                    <TableCell className="text-sm">
                      {format(new Date(adj.createdAt), "MMM dd, yyyy HH:mm")}
                    </TableCell>
                    <TableCell className="font-medium">
                      {adj.product.name}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={typeColors[adj.adjustmentType] || "bg-surface-bg"}
                        variant="secondary"
                      >
                        {ADJUSTMENT_TYPES.find((t) => t.value === adj.adjustmentType)?.label ||
                          adj.adjustmentType}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={
                        adj.quantity < 0
                          ? "text-status-error-text font-medium"
                          : "text-brand font-medium"
                      }
                    >
                      {adj.quantity > 0 ? "+" : ""}
                      {adj.quantity}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-48 truncate">
                      {adj.reason || "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {adj.adjustedBy.firstName} {adj.adjustedBy.lastName}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* New Adjustment Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Stock Adjustment</DialogTitle>
            <DialogDescription>
              Record a stock adjustment for damage, loss, or correction
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Product *</Label>
              <Select
                items={products.map((p) => ({ value: p.id, label: `${p.name}${p.brand ? ` (${p.brand})` : ""}` }))}
                value={form.productId || null}
                onValueChange={(v) => setForm({ ...form, productId: v ?? "" })}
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
            <div className="space-y-2">
              <Label>Adjustment Type *</Label>
              <Select
                items={ADJUSTMENT_TYPES}
                value={form.adjustmentType}
                onValueChange={(v) => {
                  if (v) setForm({ ...form, adjustmentType: v });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADJUSTMENT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantity (in the smallest unit, e.g. pieces) *</Label>
              <Input
                type="number"
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: parseInt(e.target.value) || 0 })
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                Use negative for deductions (e.g. -5), positive for additions
              </p>
            </div>
            <div className="space-y-2">
              <Label>Reason *</Label>
              <Textarea
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                required
                rows={2}
                placeholder="Describe why this adjustment is needed"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
               
                disabled={saving || !form.productId || !form.reason}
              >
                {saving ? "Saving..." : "Record Adjustment"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
