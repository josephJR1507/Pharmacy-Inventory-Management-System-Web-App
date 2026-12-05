"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLE_LABELS } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import toast from "react-hot-toast";

type UserData = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: Role;
  branchId: string;
};

type Branch = {
  id: string;
  name: string;
};

type FieldErrors = Record<string, string>;

const roles: Role[] = [
  "ADMIN",
  "BRANCH_MANAGER",
  "PHARMACIST",
  "CASHIER",
  "INVENTORY_STAFF",
];

function validateForm(
  form: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: string;
    branchId: string;
  },
  isEdit: boolean
): FieldErrors {
  const errors: FieldErrors = {};

  if (!form.firstName.trim()) errors.firstName = "First name is required";
  if (!form.lastName.trim()) errors.lastName = "Last name is required";

  if (!form.email.trim()) {
    errors.email = "Email is required";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = "Invalid email address";
  }

  if (!isEdit || form.password) {
    if (!isEdit && !form.password) {
      errors.password = "Password is required";
    } else if (form.password.length < 8) {
      errors.password = "Must be at least 8 characters";
    } else if (!/[A-Z]/.test(form.password)) {
      errors.password = "Must contain at least one uppercase letter";
    } else if (!/[a-z]/.test(form.password)) {
      errors.password = "Must contain at least one lowercase letter";
    } else if (!/[0-9]/.test(form.password)) {
      errors.password = "Must contain at least one number";
    }
  }

  if (!form.role) errors.role = "Please select a role";
  if (!form.branchId) errors.branchId = "Please select a branch";

  return errors;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-status-error-text mt-1">{message}</p>;
}

export function UserFormDialog({
  open,
  onOpenChange,
  user,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserData | null;
  onSuccess: () => void;
}) {
  const isEdit = !!user;
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    role: "CASHIER" as Role,
    branchId: "",
  });

  useEffect(() => {
    if (open) {
      setErrors({});
      setSubmitted(false);

      fetch("/api/branches")
        .then((r) => r.json())
        .then((json) => {
          if (json.success) setBranches(json.data);
        })
        .catch(() => {});

      if (user) {
        setForm({
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone || "",
          password: "",
          role: user.role,
          branchId: user.branchId,
        });
      } else {
        setForm({
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          password: "",
          role: "CASHIER",
          branchId: "",
        });
      }
    }
  }, [open, user]);

  // Re-validate on change after first submit attempt
  useEffect(() => {
    if (submitted) {
      setErrors(validateForm(form, isEdit));
    }
  }, [form, submitted, isEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);

    const validationErrors = validateForm(form, isEdit);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setLoading(true);

    const payload: Record<string, unknown> = { ...form };
    if (isEdit && !form.password) {
      delete payload.password;
    }

    const url = isEdit ? `/api/users/${user.id}` : "/api/users";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await res.json();
    setLoading(false);

    if (json.success) {
      toast.success(isEdit ? "User updated" : "User created");
      onOpenChange(false);
      onSuccess();
    } else {
      toast.error(json.error || "Something went wrong");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit User" : "Add New User"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update employee information"
              : "Create a new employee account"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="firstName">First Name *</Label>
              <Input
                id="firstName"
                value={form.firstName}
                onChange={(e) =>
                  setForm({ ...form, firstName: e.target.value })
                }
                className={errors.firstName ? "border-status-error-text" : ""}
              />
              <FieldError message={errors.firstName} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lastName">Last Name *</Label>
              <Input
                id="lastName"
                value={form.lastName}
                onChange={(e) =>
                  setForm({ ...form, lastName: e.target.value })
                }
                className={errors.lastName ? "border-status-error-text" : ""}
              />
              <FieldError message={errors.lastName} />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              autoComplete="off"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={errors.email ? "border-status-error-text" : ""}
            />
            <FieldError message={errors.email} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="phone">Phone (optional)</Label>
            <Input
              id="phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="password">
              {isEdit ? "New Password (leave blank to keep)" : "Password *"}
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className={errors.password ? "border-status-error-text" : ""}
            />
            {errors.password ? (
              <FieldError message={errors.password} />
            ) : (
              <p className="text-xs text-muted-foreground">
                Min 8 characters, with uppercase, lowercase, and a number
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="role">Role *</Label>
            <Select
              items={roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
              value={form.role}
              onValueChange={(value) => {
                if (value) setForm({ ...form, role: value as Role });
              }}
            >
              <SelectTrigger className={errors.role ? "border-status-error-text" : ""}>
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={errors.role} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="branch">Branch *</Label>
            <Select
              items={branches.map((b) => ({ value: b.id, label: b.name }))}
              value={form.branchId || null}
              onValueChange={(value) =>
                setForm({ ...form, branchId: value ?? "" })
              }
            >
              <SelectTrigger className={errors.branchId ? "border-status-error-text" : ""}>
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>
              <SelectContent>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={errors.branchId} />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Saving..."
                : isEdit
                  ? "Update User"
                  : "Create User"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
