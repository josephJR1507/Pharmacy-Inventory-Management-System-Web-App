"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import type { Role } from "@/generated/prisma/enums";
import { getNavGroups } from "./nav";

export function NavMenu({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user?.role ?? "CASHIER") as Role;

  return (
    <nav aria-label="Main menu" className="flex-1 overflow-y-auto px-3 py-3">
      {getNavGroups(role).map((group) => (
        <div key={group.title ?? "top"} className="mb-3">
          {group.title && (
            <p className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {group.title}
            </p>
          )}
          {group.items.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] outline-none transition-colors focus-visible:ring-3 focus-visible:ring-brand/40",
                  isActive
                    ? "bg-brand font-bold text-white"
                    : "text-foreground hover:bg-brand-tint hover:text-brand-deep"
                )}
              >
                <item.icon className={cn("h-5 w-5 shrink-0", !isActive && "text-brand")} />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
