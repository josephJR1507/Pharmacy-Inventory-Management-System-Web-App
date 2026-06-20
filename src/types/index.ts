import type { Role } from "@/generated/prisma/enums";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  branchId: string;
  branchName: string;
};

export type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Administrator",
  BRANCH_MANAGER: "Branch Manager",
  PHARMACIST: "Pharmacist",
  CASHIER: "Cashier",
  INVENTORY_STAFF: "Inventory Staff",
};

export const ROLE_HIERARCHY: Record<Role, number> = {
  OWNER: 6,
  ADMIN: 5,
  BRANCH_MANAGER: 4,
  PHARMACIST: 3,
  CASHIER: 2,
  INVENTORY_STAFF: 1,
};

export function canManageRole(managerRole: Role, targetRole: Role): boolean {
  return ROLE_HIERARCHY[managerRole] > ROLE_HIERARCHY[targetRole];
}

export function hasMinRole(userRole: Role, minRole: Role): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}
