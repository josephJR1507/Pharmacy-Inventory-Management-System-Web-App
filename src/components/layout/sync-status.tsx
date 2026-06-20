"use client";

import { useEffect, useState, useCallback } from "react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Cloud, CloudOff, RefreshCw, Check } from "lucide-react";
import toast from "react-hot-toast";

type SyncData = {
  pendingCount: number;
  lastSyncedAt: string | null;
  isConfigured: boolean;
};

export function SyncStatus() {
  const { isOnline } = useOnlineStatus();
  const [syncData, setSyncData] = useState<SyncData | null>(null);
  const [syncing, setSyncing] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/sync");
      const json = await res.json();
      if (json.success) setSyncData(json.data);
    } catch {
      // offline, ignore
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  // Auto-sync when coming back online
  useEffect(() => {
    if (isOnline && syncData?.pendingCount && syncData.pendingCount > 0 && syncData.isConfigured) {
      handleSync();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "push" }),
      });
      const json = await res.json();
      if (json.success) {
        if (json.data.synced > 0) {
          toast.success(`Synced ${json.data.synced} items to cloud`);
        }
        if (json.data.error) {
          toast.error(json.data.error);
        }
      }
    } catch {
      // offline, will retry later
    }
    setSyncing(false);
    fetchStatus();
  };

  const pending = syncData?.pendingCount || 0;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
            className="relative inline-flex items-center justify-center h-9 w-9 rounded-md hover:bg-surface-bg disabled:opacity-50 cursor-pointer"
            onClick={isOnline && pending > 0 ? handleSync : undefined}
            disabled={syncing}
          >
            {syncing ? (
              <RefreshCw className="h-4 w-4 animate-spin text-brand-primary" />
            ) : !isOnline ? (
              <CloudOff className="h-4 w-4 text-status-warning-text" />
            ) : pending > 0 ? (
              <Cloud className="h-4 w-4 text-brand-primary" />
            ) : (
              <Check className="h-4 w-4 text-brand-teal" />
            )}
            {pending > 0 && !syncing && (
              <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full bg-brand-primary text-white text-[10px] flex items-center justify-center px-1">
                {pending > 99 ? "99+" : pending}
              </span>
            )}
        </TooltipTrigger>
        <TooltipContent>
          {syncing
            ? "Syncing to cloud..."
            : !isOnline
              ? "Offline — changes saved locally"
              : pending > 0
                ? `${pending} changes pending sync — click to sync`
                : "All synced"}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
