"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { hasMinRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { AnimatedLogo } from "./animated-logo";
import {
  LayoutDashboard, ShoppingCart, Package, Boxes, Users, UserCircle,
  Truck, BarChart3, Settings, Bell, Tags, Receipt, Building2, ScrollText,
} from "lucide-react";

type NavItem = { label: string; href: string; icon: React.ComponentType<{ className?: string }>; minRole: Role };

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
  const filteredItems = navItems.filter((item) => hasMinRole(userRole, item.minRole));

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-[250px] bg-[#151110]/80 backdrop-blur-xl border-r border-white/[0.06]">
      <div className="flex h-16 items-center px-5 border-b border-white/[0.06]">
        <AnimatedLogo />
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {filteredItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200",
                isActive
                  ? "bg-accent-warm/10 text-accent-warm border border-accent-warm/10"
                  : "text-white/40 hover:bg-white/[0.04] hover:text-white/70 border border-transparent"
              )}
            >
              <item.icon className={cn("h-[18px] w-[18px] shrink-0", isActive && "drop-shadow-[0_0_6px_rgba(232,134,74,0.4)]")} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="px-5 py-3 border-t border-white/[0.06]">
        <p className="text-[10px] text-white/20 tracking-widest uppercase">Pharmacy Management</p>
      </div>
    </aside>
  );
}
