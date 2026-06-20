"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { hasMinRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { AnimatedLogo } from "./animated-logo";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Users,
  UserCircle,
  Truck,
  BarChart3,
  Settings,
  Bell,
  Tags,
  Receipt,
  Building2,
  ScrollText,
} from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  minRole: Role;
};

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, minRole: "CASHIER" },
  { label: "Sales", href: "/pos", icon: ShoppingCart, minRole: "CASHIER" },
  { label: "Transactions", href: "/transactions", icon: Receipt, minRole: "CASHIER" },
  { label: "Inventory", href: "/inventory", icon: Boxes, minRole: "INVENTORY_STAFF" },
  { label: "Products", href: "/products", icon: Package, minRole: "INVENTORY_STAFF" },
  { label: "Categories", href: "/categories", icon: Tags, minRole: "PHARMACIST" },
  { label: "Customers", href: "/customers", icon: UserCircle, minRole: "CASHIER" },
  { label: "Suppliers", href: "/suppliers", icon: Truck, minRole: "PHARMACIST" },
  { label: "Reports", href: "/reports", icon: BarChart3, minRole: "BRANCH_MANAGER" },
  { label: "Branches", href: "/branches", icon: Building2, minRole: "ADMIN" },
  { label: "Users", href: "/users", icon: Users, minRole: "ADMIN" },
  { label: "Audit Logs", href: "/audit-logs", icon: ScrollText, minRole: "ADMIN" },
  { label: "Notifications", href: "/notifications", icon: Bell, minRole: "CASHIER" },
  { label: "Settings", href: "/settings", icon: Settings, minRole: "ADMIN" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const userRole = (session?.user?.role ?? "CASHIER") as Role;

  const filteredItems = navItems.filter((item) =>
    hasMinRole(userRole, item.minRole)
  );

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-[260px] bg-gradient-to-b from-brand-teal to-[#2D5F5A] rounded-r-sidebar">
      {/* Animated Logo */}
      <div className="flex h-20 items-center px-5 border-b border-white/8">
        <AnimatedLogo />
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-0.5">
        {filteredItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[13px] font-medium transition-all duration-200",
                isActive
                  ? "bg-white/15 text-white shadow-[0_2px_8px_rgba(0,0,0,0.1)]"
                  : "text-white/65 hover:bg-white/8 hover:text-white"
              )}
            >
              <item.icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0 transition-transform duration-200",
                  isActive && "scale-110"
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom brand mark */}
      <div className="px-5 py-4 border-t border-white/8">
        <p className="text-[10px] text-white/30 tracking-widest uppercase">
          Pharmacy Management
        </p>
      </div>
    </aside>
  );
}
