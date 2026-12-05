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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Pencil,
  Trash2,
  Download,
  HardDrive,
  Tag,
  Shield,
} from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

type Discount = {
  id: string;
  name: string;
  type: string;
  value: number;
  isActive: boolean;
};

type BackupFile = {
  name: string;
  size: number;
  createdAt: string;
};

export default function SettingsPage() {
  const [tab, setTab] = useState("discounts");

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Settings</h1>
        <p className="text-muted-foreground">Discounts, backups and system options</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="discounts">
            <Tag className="h-4 w-4 mr-1.5" />
            Discounts
          </TabsTrigger>
          <TabsTrigger value="backup">
            <HardDrive className="h-4 w-4 mr-1.5" />
            Backup
          </TabsTrigger>
          <TabsTrigger value="audit">
            <Shield className="h-4 w-4 mr-1.5" />
            Audit Logs
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "discounts" && <DiscountsSection />}
      {tab === "backup" && <BackupSection />}
      {tab === "audit" && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              View the full audit log at{" "}
              <a href="/audit-logs" className="text-brand font-medium hover:underline">
                Audit Logs
              </a>
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function DiscountsSection() {
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDiscount, setEditDiscount] = useState<Discount | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    type: "PERCENTAGE",
    value: 0,
  });

  const fetchDiscounts = useCallback(async () => {
    const res = await fetch("/api/settings/discounts");
    const json = await res.json();
    if (json.success) setDiscounts(json.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDiscounts();
  }, [fetchDiscounts]);

  const openCreate = () => {
    setEditDiscount(null);
    setForm({ name: "", type: "PERCENTAGE", value: 0 });
    setDialogOpen(true);
  };

  const openEdit = (d: Discount) => {
    setEditDiscount(d);
    setForm({ name: d.name, type: d.type, value: d.value });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const url = editDiscount
      ? `/api/settings/discounts/${editDiscount.id}`
      : "/api/settings/discounts";
    const method = editDiscount ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setSaving(false);

    if (json.success) {
      toast.success(editDiscount ? "Discount updated" : "Discount created");
      setDialogOpen(false);
      fetchDiscounts();
    } else {
      toast.error(json.error || "Failed");
    }
  };

  const toggleActive = async (d: Discount) => {
    const res = await fetch(`/api/settings/discounts/${d.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !d.isActive }),
    });
    const json = await res.json();
    if (json.success) {
      toast.success(d.isActive ? "Discount disabled" : "Discount enabled");
      fetchDiscounts();
    }
  };

  const handleDelete = async (d: Discount) => {
    if (!confirm(`Delete "${d.name}"?`)) return;
    const res = await fetch(`/api/settings/discounts/${d.id}`, { method: "DELETE" });
    const json = await res.json();
    if (json.success) {
      toast.success("Discount deleted");
      fetchDiscounts();
    } else {
      toast.error(json.error || "Failed");
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Discount Presets</CardTitle>
              <CardDescription>
                Manage discounts available at the POS
              </CardDescription>
            </div>
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Add Discount
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground py-8 text-center">Loading...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {discounts.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {d.type === "PERCENTAGE" ? "Percentage" : "Fixed Amount"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {d.type === "PERCENTAGE" ? `${d.value}%` : `₱${d.value.toFixed(2)}`}
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => toggleActive(d)}
                        className="cursor-pointer"
                      >
                        <Badge variant={d.isActive ? "success" : "secondary"}>
                          {d.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="outline" size="sm" onClick={() => openEdit(d)}>
                          <Pencil className="h-4 w-4" />
                            Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDelete(d)}
                        >
                          <Trash2 className="h-4 w-4" />
                            Delete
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editDiscount ? "Edit Discount" : "Add Discount"}</DialogTitle>
            <DialogDescription>
              {editDiscount ? "Update discount preset" : "Create a new discount preset"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Senior Citizen (20%)"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                items={[{ value: "PERCENTAGE", label: "Percentage (%)" }, { value: "FIXED", label: "Fixed Amount (₱)" }]}
                value={form.type}
                onValueChange={(v) => { if (v) setForm({ ...form, type: v }); }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                  <SelectItem value="FIXED">Fixed Amount (₱)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Value</Label>
              <Input
                type="number"
                min={0}
                step={form.type === "PERCENTAGE" ? "1" : "0.01"}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: parseFloat(e.target.value) || 0 })}
                required
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editDiscount ? "Update" : "Create"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function BackupSection() {
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const fetchBackups = useCallback(async () => {
    const res = await fetch("/api/settings/backup");
    const json = await res.json();
    if (json.success) setBackups(json.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchBackups();
  }, [fetchBackups]);

  const createBackup = async () => {
    setCreating(true);
    const res = await fetch("/api/settings/backup", { method: "POST" });
    const json = await res.json();
    setCreating(false);

    if (json.success) {
      toast.success("Backup created successfully");
      fetchBackups();
    } else {
      toast.error(json.error || "Backup failed");
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Database Backups</CardTitle>
            <CardDescription>
              Create and manage database backups. Backups are saved in the
              &quot;backups&quot; folder.
            </CardDescription>
          </div>
          <Button onClick={createBackup} disabled={creating}>
            <Download className="mr-2 h-4 w-4" />
            {creating ? "Creating..." : "Create Backup"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-muted-foreground py-8 text-center">Loading...</p>
        ) : backups.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <HardDrive className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>No backups yet</p>
            <p className="text-sm mt-1">Click &quot;Create Backup&quot; to save a copy of your database</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Filename</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {backups.map((b) => (
                <TableRow key={b.name}>
                  <TableCell className="font-mono text-sm">{b.name}</TableCell>
                  <TableCell>{formatSize(b.size)}</TableCell>
                  <TableCell>
                    {format(new Date(b.createdAt), "MMM dd, yyyy hh:mm a")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
