"use client";

import { useState, useEffect, useCallback } from "react";

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  const checkConnection = useCallback(async () => {
    try {
      // Ping our own API as a connectivity check
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const res = await fetch("/api/sync", {
        method: "GET",
        signal: controller.signal,
      });
      clearTimeout(timeout);

      setIsOnline(res.ok);
    } catch {
      setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    }
    setLastChecked(new Date());
  }, []);

  useEffect(() => {
    // Browser events
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Set initial state
    setIsOnline(navigator.onLine);

    // Periodic check every 30 seconds
    const interval = setInterval(checkConnection, 30000);
    checkConnection();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(interval);
    };
  }, [checkConnection]);

  return { isOnline, lastChecked, checkConnection };
}
