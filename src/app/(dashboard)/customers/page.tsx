"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Search, Eye, Pencil, UserX } from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

type DiscountInfo = {
  id: string;
  name: string;
  type: string;
  value: number;
};

type Customer = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  address: string | null;
  birthday: string | null;
  notes: string | null;
  discountId: string | null;
  discount: DiscountInfo | null;
  isActive: boolean;
  createdAt: string;
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [discounts, setDiscounts] = useState<DiscountInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    address: "",
    birthday: "",
    notes: "",
    discountId: "",
  });
  const [customDiscount, setCustomDiscount] = useState(false);
  const [customPercent, setCustomPercent] = useState(0);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    const res = await fetch(`/api/customers?${params}`);
    const json = await res.json();
    if (json.success) setCustomers(json.data);
    setLoading(false);
  }, [search]);

  useEffect(() => {
    fetchCustomers();
    fetch("/api/discounts")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setDiscounts(json.data);
      });
  }, [fetchCustomers]);

  const openCreate = () => {
    setEditCustomer(null);
    setForm({ firstName: "", lastName: "", phone: "", address: "", birthday: "", notes: "", discountId: "" });
    setCustomDiscount(false);
    setCustomPercent(0);
    setDialogOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditCustomer(c);
    setForm({
      firstName: c.firstName,
      lastName: c.lastName,
      phone: c.phone || "",
      address: c.address || "",
      birthday: c.birthday ? format(new Date(c.birthday), "yyyy-MM-dd") : "",
      notes: c.notes || "",
      discountId: c.discountId || "",
    });
    setCustomDiscount(false);
    setCustomPercent(0);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    let discountId = form.discountId || null;

    // Create a custom discount preset if custom % was entered
    if (customDiscount && customPercent > 0) {
      const discRes = await fetch("/api/settings/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Custom ${customPercent}%`,
          type: "PERCENTAGE",
          value: customPercent,
        }),
      });
      const discJson = await discRes.json();
      if (discJson.success) {
        discountId = discJson.data.id;
      } else {
        toast.error("Failed to create custom discount");
        setSaving(false);
        return;
      }
    }

    const url = editCustomer ? `/api/customers/${editCustomer.id}` : "/api/customers";
    const method = editCustomer ? "PATCH" : "POST";

    const payload = {
      ...form,
      discountId,
    };

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    setSaving(false);

    if (json.success) {
      toast.success(editCustomer ? "Customer updated" : "Customer added");
      setDialogOpen(false);
      fetchCustomers();
      // Refresh discounts list so the new custom one shows up
      fetch("/api/discounts")
        .then((r) => r.json())
        .then((j) => { if (j.success) setDiscounts(j.data); });
    } else {
      toast.error(json.error || "Something went wrong");
    }
  };

  const handleDeactivate = async (c: Customer) => {
    if (!confirm(`Deactivate ${c.firstName} ${c.lastName}?`)) return;
    const res = await fetch(`/api/customers/${c.id}`, { method: "DELETE" });
    const json = await res.json();
    if (json.success) {
      toast.success("Customer deactivated");
      fetchCustomers();
    } else {
      toast.error(json.error || "Failed to deactivate");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Customers</h1>
          <p className="text-muted-foreground">Regular buyers and their discounts</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Customer
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <CardTitle>All Customers</CardTitle>
              <CardDescription>
                {customers.length} customer{customers.length !== 1 && "s"}
              </CardDescription>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 w-64"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Loading...</p>
          ) : customers.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              {search ? "No customers match your search." : "No customers yet."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Discount</TableHead>
                  <TableHead>Birthday</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">
                      {c.firstName} {c.lastName}
                    </TableCell>
                    <TableCell>{c.phone || "—"}</TableCell>
                    <TableCell>
                      {c.discount ? (
                        <Badge variant="success">
                          {c.discount.name}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">None</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.birthday
                        ? format(new Date(c.birthday), "MMM dd, yyyy")
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Link href={`/customers/${c.id}`}>
                          <Button variant="outline" size="sm">
                            <Eye className="h-4 w-4" />
                            View
                          </Button>
                        </Link>
                        <Button variant="outline" size="sm" onClick={() => openEdit(c)}>
                          <Pencil className="h-4 w-4" />
                            Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeactivate(c)}
                        >
                          <UserX className="h-4 w-4" />
                            Deactivate
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editCustomer ? "Edit Customer" : "Add Customer"}
            </DialogTitle>
            <DialogDescription>
              {editCustomer ? "Update customer information" : "Register a new customer"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name *</Label>
                <Input
                  id="firstName"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name *</Label>
                <Input
                  id="lastName"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="birthday">Birthday</Label>
                <Input
                  id="birthday"
                  type="date"
                  value={form.birthday}
                  onChange={(e) => setForm({ ...form, birthday: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Default Discount</Label>
              <Select
                items={[
                  { value: "none", label: "No discount" },
                  ...discounts.map((d) => ({ value: d.id, label: `${d.name} (${d.type === "PERCENTAGE" ? `${d.value}%` : `₱${d.value}`})` })),
                  { value: "custom", label: "Custom percentage..." },
                ]}
                value={customDiscount ? "custom" : form.discountId || "none"}
                onValueChange={(v) => {
                  if (v === "custom") {
                    setCustomDiscount(true);
                    setForm({ ...form, discountId: "" });
                  } else {
                    setCustomDiscount(false);
                    setCustomPercent(0);
                    setForm({ ...form, discountId: v === "none" ? "" : (v ?? "") });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No discount" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Discount</SelectItem>
                  {discounts.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name} ({d.type === "PERCENTAGE" ? `${d.value}%` : `₱${d.value}`})
                    </SelectItem>
                  ))}
                  <SelectItem value="custom">Custom Percentage...</SelectItem>
                </SelectContent>
              </Select>
              {customDiscount && (
                <div className="flex items-center gap-2 pt-1">
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={customPercent}
                    onChange={(e) => setCustomPercent(parseFloat(e.target.value) || 0)}
                    placeholder="e.g. 15"
                    className="w-24"
                  />
                  <span className="text-sm text-muted-foreground">% discount</span>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                This discount auto-applies when this customer is selected at POS
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editCustomer ? "Update" : "Add Customer"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
