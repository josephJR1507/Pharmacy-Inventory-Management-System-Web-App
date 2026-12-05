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
import { ArrowLeft, Plus, ArrowRightLeft } from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

type Transfer = {
  id: string;
  quantity: number;
  status: string;
  notes: string | null;
  createdAt: string;
  product: { name: string; brand: string | null };
  fromBranch: { name: string };
  toBranch: { name: string };
  initiatedBy: { firstName: string; lastName: string };
  receivedBy: { firstName: string; lastName: string } | null;
};

type Branch = { id: string; name: string };
type Product = { id: string; name: string; brand: string | null };

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  IN_TRANSIT: "bg-brand/20 text-brand",
  COMPLETED: "bg-brand/15 text-brand",
  CANCELLED: "bg-surface-bg text-muted-foreground",
};

export default function TransfersPage() {
  const router = useRouter();
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    toBranchId: "",
    productId: "",
    quantity: 1,
    notes: "",
  });

  const fetchTransfers = useCallback(async () => {
    const res = await fetch("/api/inventory/transfers");
    const json = await res.json();
    if (json.success) setTransfers(json.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTransfers();
    Promise.all([
      fetch("/api/branches").then((r) => r.json()),
      fetch("/api/products?limit=500").then((r) => r.json()),
    ]).then(([branchJson, prodJson]) => {
      if (branchJson.success) setBranches(branchJson.data);
      if (prodJson.success) setProducts(prodJson.data);
    });
  }, [fetchTransfers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const res = await fetch("/api/inventory/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setSaving(false);

    if (json.success) {
      toast.success("Transfer completed");
      setDialogOpen(false);
      setForm({ toBranchId: "", productId: "", quantity: 1, notes: "" });
      fetchTransfers();
    } else {
      toast.error(json.error || "Transfer failed");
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
            <h1 className="text-2xl font-bold text-foreground">Transfer stock</h1>
            <p className="text-muted-foreground">Move stock from this branch to another</p>
          </div>
        </div>
        <Button
         
          onClick={() => setDialogOpen(true)}
          disabled={branches.length < 2}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Transfer
        </Button>
      </div>

      {branches.length < 2 && (
        <Card className="border-status-warning-bg bg-status-warning-bg/50">
          <CardContent className="py-4">
            <p className="text-sm text-status-warning-text">
              You need at least 2 branches to perform transfers. Add another branch first.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Transfer History</CardTitle>
          <CardDescription>
            {transfers.length} transfer{transfers.length !== 1 && "s"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Loading...</p>
          ) : transfers.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <ArrowRightLeft className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No transfers yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transfers.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-sm">
                      {format(new Date(t.createdAt), "MMM dd, yyyy HH:mm")}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{t.product.name}</span>
                      {t.product.brand && (
                        <span className="text-xs text-muted-foreground ml-1">({t.product.brand})</span>
                      )}
                    </TableCell>
                    <TableCell>{t.fromBranch.name}</TableCell>
                    <TableCell>{t.toBranch.name}</TableCell>
                    <TableCell className="font-medium">{t.quantity} units</TableCell>
                    <TableCell>
                      <Badge
                        className={statusColors[t.status] || "bg-surface-bg"}
                        variant="secondary"
                      >
                        {t.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {t.initiatedBy.firstName} {t.initiatedBy.lastName}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* New Transfer Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Inventory Transfer</DialogTitle>
            <DialogDescription>
              Transfer stock from your branch to another branch
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Destination Branch *</Label>
              <Select
                items={branches.map((b) => ({ value: b.id, label: b.name }))}
                value={form.toBranchId || null}
                onValueChange={(v) => setForm({ ...form, toBranchId: v ?? "" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
              <Label>Quantity (in the smallest unit, e.g. pieces) *</Label>
              <Input
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: parseInt(e.target.value) || 1 })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
               
                disabled={saving || !form.toBranchId || !form.productId}
              >
                {saving ? "Transferring..." : "Transfer Stock"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
