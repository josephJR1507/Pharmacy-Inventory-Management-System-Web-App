import {
  Home, ShoppingCart, Package, Boxes, Users, UserCircle, Truck, BarChart3,
  Settings, Bell, Tags, Receipt, Building2, ScrollText,
} from "lucide-react";
import { hasMinRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  minRole: Role;
};

// Grouped by the job being done. Shared by the desktop and mobile menus.
const navGroups: { title: string | null; items: NavItem[] }[] = [
  {
    title: null,
    items: [
      { label: "Home", href: "/dashboard", icon: Home, minRole: "CASHIER" },
      { label: "Alerts", href: "/notifications", icon: Bell, minRole: "CASHIER" },
    ],
  },
  {
    title: "Selling",
    items: [
      { label: "New sale", href: "/pos", icon: ShoppingCart, minRole: "CASHIER" },
      { label: "Sales history", href: "/transactions", icon: Receipt, minRole: "CASHIER" },
      { label: "Customers", href: "/customers", icon: UserCircle, minRole: "CASHIER" },
    ],
  },
  {
    title: "Stock",
    items: [
      { label: "Stock levels", href: "/inventory", icon: Boxes, minRole: "INVENTORY_STAFF" },
      { label: "Products", href: "/products", icon: Package, minRole: "INVENTORY_STAFF" },
      { label: "Categories", href: "/categories", icon: Tags, minRole: "PHARMACIST" },
      { label: "Suppliers", href: "/suppliers", icon: Truck, minRole: "PHARMACIST" },
    ],
  },
  {
    title: "Management",
    items: [
      { label: "Reports", href: "/reports", icon: BarChart3, minRole: "BRANCH_MANAGER" },
      { label: "Branches", href: "/branches", icon: Building2, minRole: "ADMIN" },
      { label: "Staff accounts", href: "/users", icon: Users, minRole: "ADMIN" },
      { label: "Activity log", href: "/audit-logs", icon: ScrollText, minRole: "ADMIN" },
      { label: "Settings", href: "/settings", icon: Settings, minRole: "ADMIN" },
    ],
  },
];

export function getNavGroups(role: Role) {
  return navGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => hasMinRole(role, i.minRole)) }))
    .filter((g) => g.items.length > 0);
}
