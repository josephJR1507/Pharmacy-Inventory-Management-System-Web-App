"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Clock,
  PackageX,
  CheckCheck,
  RefreshCw,
  Trash2,
  Bell,
} from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

type Notification = {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  productId: string | null;
  createdAt: string;
  product: { name: string } | null;
};

const typeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  LOW_STOCK: AlertTriangle,
  EXPIRING: Clock,
  EXPIRED: PackageX,
  SYSTEM: Bell,
};

const typeColors: Record<string, string> = {
  LOW_STOCK: "border-l-status-warning-text bg-status-warning-bg/50",
  EXPIRING: "border-l-status-warning-text bg-status-warning-bg/40",
  EXPIRED: "border-l-status-error-text bg-status-error-bg/50",
  SYSTEM: "border-l-brand-primary bg-brand-primary/10",
};

const typeBadgeColors: Record<string, string> = {
  LOW_STOCK: "bg-status-warning-bg text-status-warning-text",
  EXPIRING: "bg-status-warning-bg text-status-warning-text",
  EXPIRED: "bg-status-error-bg text-status-error-text",
  SYSTEM: "bg-brand-primary/20 text-brand-teal",
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [unreadCount, setUnreadCount] = useState(0);
  const [checking, setChecking] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filter !== "all") params.set("filter", filter);

    const res = await fetch(`/api/notifications?${params}`);
    const json = await res.json();
    if (json.success) {
      setNotifications(json.data);
      setUnreadCount(json.unreadCount);
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const deleteNotification = async (id: string) => {
    await fetch(`/api/notifications/${id}`, { method: "DELETE" });
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markAllRead" }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    toast.success("All notifications marked as read");
  };

  const runCheck = async () => {
    setChecking(true);
    const res = await fetch("/api/notifications/check", { method: "POST" });
    const json = await res.json();
    setChecking(false);

    if (json.success) {
      toast.success(json.message);
      fetchNotifications();
    } else {
      toast.error(json.error || "Check failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Notifications</h1>
          <p className="text-muted-foreground">
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}`
              : "All caught up"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={runCheck}
            disabled={checking}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            {checking ? "Checking..." : "Check Now"}
          </Button>
          {unreadCount > 0 && (
            <Button variant="outline" onClick={markAllRead}>
              <CheckCheck className="mr-2 h-4 w-4" />
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList>
            <TabsTrigger value="all">
              All
            </TabsTrigger>
            <TabsTrigger value="unread">
              Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {loading ? (
        <p className="text-muted-foreground py-12 text-center">Loading...</p>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Bell className="h-12 w-12 mx-auto mb-3 text-surface-border" />
            <p className="text-muted-foreground text-lg">No notifications</p>
            <p className="text-muted-foreground text-sm mt-1">
              Click &quot;Check Now&quot; to scan for low stock and expiring products
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((notif) => {
            const Icon = typeIcons[notif.type] || Bell;
            const colorClass = typeColors[notif.type] || "border-l-surface-border";
            const badgeColor = typeBadgeColors[notif.type] || "bg-surface-bg";

            return (
              <Card
                key={notif.id}
                className={`border-l-4 ${colorClass} ${
                  notif.isRead ? "opacity-60" : ""
                }`}
              >
                <CardContent className="py-4 px-5">
                  <div className="flex items-start gap-4">
                    <div className="mt-0.5">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3
                          className={`text-sm font-medium ${
                            notif.isRead ? "text-muted-foreground" : "text-foreground"
                          }`}
                        >
                          {notif.title}
                        </h3>
                        <Badge
                          variant="secondary"
                          className={`${badgeColor} text-xs`}
                        >
                          {notif.type.replace("_", " ")}
                        </Badge>
                        {!notif.isRead && (
                          <span className="h-2 w-2 rounded-full bg-brand-secondary/300" />
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{notif.message}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(new Date(notif.createdAt), "MMM dd, yyyy hh:mm a")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {notif.productId && (
                        <Link href={`/products/${notif.productId}`}>
                          <Button variant="ghost" size="sm" className="text-xs">
                            View Product
                          </Button>
                        </Link>
                      )}
                      {!notif.isRead && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs"
                          onClick={() => markAsRead(notif.id)}
                        >
                          Mark Read
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground"
                        onClick={() => deleteNotification(notif.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
