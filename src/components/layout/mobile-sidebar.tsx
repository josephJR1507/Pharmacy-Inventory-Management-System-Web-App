"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { hasMinRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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

export function MobileSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const userRole = (session?.user?.role ?? "CASHIER") as Role;

  const filteredItems = navItems.filter((item) =>
    hasMinRole(userRole, item.minRole)
  );

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="left" className="w-[250px] p-0 bg-[#0F1219] border-r border-surface-border">
        <SheetHeader className="flex h-16 items-center px-5 border-b border-surface-border">
          <div className="flex items-center gap-3">
            <SheetTitle>
              <AnimatedLogo />
            </SheetTitle>
          </div>
        </SheetHeader>
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {filteredItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-200",
                  isActive
                    ? "bg-accent-warm/10 text-accent-warm"
                    : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                )}
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
