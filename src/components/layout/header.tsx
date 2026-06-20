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
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { LogOut, Menu, Pill, Bell } from "lucide-react";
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
      <header className="flex h-[72px] items-center justify-between border-b border-surface-border bg-surface-bg px-4 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            className="lg:hidden p-2 rounded-xl hover:bg-brand-teal/5 transition-colors"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5 text-brand-teal" />
          </button>
          <div className="flex items-center gap-2 lg:hidden">
            <Pill className="h-5 w-5 text-brand-teal" />
            <span className="font-bold text-sm text-brand-teal">Woodwards</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user?.branchName && (
            <Badge variant="outline" className="hidden sm:flex border-surface-border text-muted-foreground">
              {user.branchName}
            </Badge>
          )}
          <SyncStatus />
          <Link href="/notifications">
            <button className="relative p-2 rounded-xl hover:bg-brand-teal/5 transition-colors">
              <Bell className="h-5 w-5 text-muted-foreground" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-status-error-text text-white text-[10px] flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2.5 px-3 py-2 rounded-2xl hover:bg-brand-teal/5 outline-none cursor-pointer transition-colors duration-200">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-brand-secondary text-brand-teal text-xs font-semibold">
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
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="text-status-error-text cursor-pointer"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign Out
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
