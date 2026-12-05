"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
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
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { Plus, Pencil, UserX, UserCheck, Trash2 } from "lucide-react";
import { hasMinRole } from "@/types";
import toast from "react-hot-toast";
import { UserFormDialog } from "./user-form-dialog";

type UserData = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  branchId: string;
  branch: { name: string };
  createdAt: string;
};

export default function UsersPage() {
  const { data: session } = useSession();
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserData | null>(null);

  const fetchUsers = useCallback(async () => {
    const res = await fetch("/api/users");
    const json = await res.json();
    if (json.success) {
      setUsers(json.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const myRole = (session?.user?.role ?? "CASHIER") as Role;

  const handleToggleActive = async (user: UserData) => {
    const action = user.isActive ? "Deactivate" : "Reactivate";
    if (!confirm(`${action} ${user.firstName} ${user.lastName}?`)) return;

    const res = await fetch(`/api/users/${user.id}/deactivate`, { method: "POST" });
    const json = await res.json();

    if (json.success) {
      toast.success(json.message);
      fetchUsers();
    } else {
      toast.error(json.error || `Failed to ${action.toLowerCase()}`);
    }
  };

  const handleDelete = async (user: UserData) => {
    if (!confirm(`Permanently delete ${user.firstName} ${user.lastName}? This cannot be undone.`)) return;

    const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
    const json = await res.json();

    if (json.success) {
      toast.success("User permanently deleted");
      fetchUsers();
    } else {
      toast.error(json.error || "Failed to delete user");
    }
  };

  const roleBadgeColor = (role: Role) => {
    const colors: Record<string, string> = {
      OWNER: "bg-status-error-bg text-status-error-text",
      ADMIN: "bg-accent-amber/15 text-accent-warm",
      BRANCH_MANAGER: "bg-accent-amber/20 text-accent-warm",
      PHARMACIST: "bg-accent-warm/15 text-accent-warm",
      CASHIER: "bg-status-warning-bg text-status-warning-text",
      INVENTORY_STAFF: "bg-surface-bg text-foreground",
    };
    return colors[role] || "bg-surface-bg text-foreground";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">User Management</h1>
          <p className="text-muted-foreground">
            Manage employee accounts and permissions
          </p>
        </div>
        <Button
         
          onClick={() => {
            setEditUser(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          Add User
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
          <CardDescription>
            {users.length} user{users.length !== 1 && "s"} total
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Loading users...
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.firstName} {user.lastName}
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Badge className={roleBadgeColor(user.role)} variant="secondary">
                        {ROLE_LABELS[user.role]}
                      </Badge>
                    </TableCell>
                    <TableCell>{user.branch.name}</TableCell>
                    <TableCell>
                      <Badge
                        variant={user.isActive ? "default" : "secondary"}
                        className={
                          user.isActive
                            ? "bg-accent-warm/15 text-accent-warm"
                            : "bg-surface-bg text-muted-foreground"
                        }
                      >
                        {user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {user.id !== session?.user?.id && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditUser(user);
                                setDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            {hasMinRole(myRole, "BRANCH_MANAGER") && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleToggleActive(user)}
                                className={user.isActive ? "text-status-warning-text" : "text-accent-warm"}
                                title={user.isActive ? "Deactivate" : "Reactivate"}
                              >
                                {user.isActive ? (
                                  <UserX className="h-4 w-4" />
                                ) : (
                                  <UserCheck className="h-4 w-4" />
                                )}
                              </Button>
                            )}
                            {hasMinRole(myRole, "ADMIN") && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(user)}
                                className="text-status-error-text"
                                title="Permanently delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <UserFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        user={editUser}
        onSuccess={fetchUsers}
      />
    </div>
  );
}
