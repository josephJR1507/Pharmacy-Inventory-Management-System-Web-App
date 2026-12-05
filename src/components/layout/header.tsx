"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ROLE_LABELS } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { LogOut, Menu, Pill, Bell, KeyRound } from "lucide-react";
import { MobileSidebar } from "./mobile-sidebar";
import { SyncStatus } from "./sync-status";

export function Header() {
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const user = session?.user;
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : "?";

  useEffect(() => {
    if (!session?.user) return;
    const fetchUnread = () => {
      fetch("/api/notifications?filter=unread&limit=1")
        .then((r) => r.json())
        .then((json) => {
          if (json.success) setUnreadCount(json.unreadCount);
        })
        .catch(() => {});
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 60000);
    return () => clearInterval(interval);
  }, [session?.user]);

  return (
    <>
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-surface-border bg-white px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            aria-label="Open menu"
            className="lg:hidden p-2 rounded-lg hover:bg-brand-tint transition-colors"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5 text-muted-foreground" />
          </button>
          <div className="flex items-center gap-2 lg:hidden">
            <Pill className="h-5 w-5 text-brand" />
            <span className="font-bold text-sm">Woodwards</span>
          </div>
          {user?.branchName && (
            <p className="hidden lg:block text-sm text-muted-foreground">
              Branch: <span className="font-bold text-foreground">{user.branchName}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-1">
          <SyncStatus />
          <Link href="/notifications" aria-label="Alerts" title="Alerts" className="relative p-2 rounded-lg hover:bg-brand-tint transition-colors">
              <Bell className="h-5 w-5 text-brand-deep" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-status-error-text text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-brand-tint outline-none cursor-pointer transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-brand/40">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-brand text-white text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="hidden sm:block text-left">
                <p className="text-sm font-medium text-foreground">{user?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {user?.role ? ROLE_LABELS[user.role as Role] : ""}
                </p>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/account" />} className="cursor-pointer">
                  <KeyRound className="mr-2 h-4 w-4" />
                  Change password
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () => {
                    // Go to /login on whatever address this device used, not the server's own
                    await signOut({ redirect: false });
                    window.location.assign("/login");
                  }}
                  className="text-status-error-text cursor-pointer"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </>
  );
}
