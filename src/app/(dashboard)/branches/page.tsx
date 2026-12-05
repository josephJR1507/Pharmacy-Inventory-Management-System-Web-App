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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Plus,
  Pencil,
  Building2,
  PhilippinePeso,
  ShoppingCart,
  Users,
  AlertTriangle,
} from "lucide-react";
import toast from "react-hot-toast";

type BranchComparison = {
  id: string;
  name: string;
  address: string | null;
  todaySales: number;
  todayTransactions: number;
  monthlySales: number;
  monthlyTransactions: number;
  totalProducts: number;
  lowStockCount: number;
  staffCount: number;
};

type Branch = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  _count: { users: number; inventory: number };
};

export default function BranchesPage() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [comparison, setComparison] = useState<BranchComparison[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editBranch, setEditBranch] = useState<Branch | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [branchRes, compareRes] = await Promise.all([
      fetch("/api/branches").then((r) => r.json()),
      fetch("/api/branches/compare").then((r) => r.json()),
    ]);
    if (branchRes.success) setBranches(branchRes.data);
    if (compareRes.success) setComparison(compareRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditBranch(null);
    setForm({ name: "", address: "", phone: "", email: "" });
    setDialogOpen(true);
  };

  const openEdit = (b: Branch) => {
    setEditBranch(b);
    setForm({
      name: b.name,
      address: b.address || "",
      phone: b.phone || "",
      email: b.email || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const url = editBranch ? `/api/branches/${editBranch.id}` : "/api/branches";
    const method = editBranch ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setSaving(false);

    if (json.success) {
      toast.success(editBranch ? "Branch updated" : "Branch created");
      setDialogOpen(false);
      fetchData();
    } else {
      toast.error(json.error || "Something went wrong");
    }
  };

  const fmt = (n: number) =>
    `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;

  const totalMonthlySales = comparison.reduce((s, b) => s + b.monthlySales, 0);
  const totalTodaySales = comparison.reduce((s, b) => s + b.todaySales, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Branches</h1>
          <p className="text-muted-foreground">Multi-branch management and comparison</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Branch
        </Button>
      </div>

      {loading ? (
        <p className="text-muted-foreground py-12 text-center">Loading...</p>
      ) : (
        <>
          {/* Summary */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Branches</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-accent-warm" />
                  <span className="text-2xl font-bold">{comparison.length}</span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Today&apos;s Sales (All)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <PhilippinePeso className="h-5 w-5 text-accent-warm" />
                  <span className="text-2xl font-bold text-accent-warm">{fmt(totalTodaySales)}</span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Monthly Sales (All)</CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-2xl font-bold">{fmt(totalMonthlySales)}</span>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Staff</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-accent-warm" />
                  <span className="text-2xl font-bold">
                    {comparison.reduce((s, b) => s + b.staffCount, 0)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sales Chart */}
          {comparison.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Monthly Sales by Branch</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={comparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" strokeOpacity={0.4} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v) => [fmt(Number(v)), "Sales"]} />
                    <Bar dataKey="monthlySales" fill="#E8864A" radius={[4, 4, 0, 0]} name="Monthly Sales" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Branch Comparison Table */}
          <Card>
            <CardHeader>
              <CardTitle>Branch Performance</CardTitle>
              <CardDescription>Current month comparison</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Branch</TableHead>
                    <TableHead>Today&apos;s Sales</TableHead>
                    <TableHead>Monthly Sales</TableHead>
                    <TableHead>Transactions</TableHead>
                    <TableHead>Products</TableHead>
                    <TableHead>Low Stock</TableHead>
                    <TableHead>Staff</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {comparison.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{b.name}</p>
                          {b.address && (
                            <p className="text-xs text-muted-foreground">{b.address}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium text-accent-warm">
                        {fmt(b.todaySales)}
                      </TableCell>
                      <TableCell>{fmt(b.monthlySales)}</TableCell>
                      <TableCell>
                        <span className="text-sm">{b.todayTransactions} today</span>
                        <br />
                        <span className="text-xs text-muted-foreground">{b.monthlyTransactions} this month</span>
                      </TableCell>
                      <TableCell>{b.totalProducts}</TableCell>
                      <TableCell>
                        {b.lowStockCount > 0 ? (
                          <Badge className="bg-status-warning-bg text-status-warning-text" variant="secondary">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            {b.lowStockCount}
                          </Badge>
                        ) : (
                          <Badge className="bg-accent-warm/15 text-accent-warm" variant="secondary">OK</Badge>
                        )}
                      </TableCell>
                      <TableCell>{b.staffCount}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            const branch = branches.find((br) => br.id === b.id);
                            if (branch) openEdit(branch);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editBranch ? "Edit Branch" : "Add Branch"}</DialogTitle>
            <DialogDescription>
              {editBranch ? "Update branch information" : "Create a new pharmacy branch"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="branchName">Branch Name *</Label>
              <Input
                id="branchName"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                placeholder="e.g. Woodwards Pharmacy - SM Branch"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="branchAddress">Address</Label>
              <Input
                id="branchAddress"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="branchPhone">Phone</Label>
                <Input
                  id="branchPhone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="branchEmail">Email</Label>
                <Input
                  id="branchEmail"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
               
                disabled={saving}
              >
                {saving ? "Saving..." : editBranch ? "Update" : "Create Branch"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
