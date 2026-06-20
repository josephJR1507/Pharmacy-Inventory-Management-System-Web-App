import { prisma } from "@/lib/db";

/**
 * Queues a local change for cloud sync.
 * Called after every write operation to track what needs to be pushed.
 */
export async function queueForSync(params: {
  branchId: string;
  tableName: string;
  recordId: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  data: Record<string, unknown>;
}): Promise<void> {
  // Check if there's already a pending entry for this record
  const existing = await prisma.syncQueue.findFirst({
    where: {
      tableName: params.tableName,
      recordId: params.recordId,
      synced: false,
    },
  });

  if (existing) {
    // Merge: update the data and action
    const finalAction =
      existing.action === "INSERT" && params.action === "UPDATE"
        ? "INSERT" // Keep as INSERT if original was INSERT
        : existing.action === "INSERT" && params.action === "DELETE"
          ? null // Cancel out: remove from queue entirely
          : params.action;

    if (finalAction === null) {
      await prisma.syncQueue.delete({ where: { id: existing.id } });
      return;
    }

    await prisma.syncQueue.update({
      where: { id: existing.id },
      data: {
        action: finalAction,
        data: JSON.stringify(params.data),
      },
    });
  } else {
    await prisma.syncQueue.create({
      data: {
        branchId: params.branchId,
        tableName: params.tableName,
        recordId: params.recordId,
        action: params.action,
        data: JSON.stringify(params.data),
      },
    });
  }
}

/**
 * Returns pending sync items in chronological order.
 */
export async function getPendingSyncItems(limit = 100) {
  return prisma.syncQueue.findMany({
    where: { synced: false },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
}

/**
 * Marks items as synced after successful cloud push.
 */
export async function markAsSynced(ids: string[]): Promise<void> {
  await prisma.syncQueue.updateMany({
    where: { id: { in: ids } },
    data: { synced: true, syncedAt: new Date() },
  });
}

/**
 * Attempts to push pending items to the cloud API.
 * Returns the number of successfully synced items.
 */
export async function pushToCloud(): Promise<{
  synced: number;
  failed: number;
  error?: string;
}> {
  const cloudUrl = process.env.CLOUD_API_URL;
  const cloudKey = process.env.CLOUD_API_KEY;

  if (!cloudUrl) {
    return { synced: 0, failed: 0, error: "CLOUD_API_URL not configured" };
  }

  const pending = await getPendingSyncItems();

  if (pending.length === 0) {
    return { synced: 0, failed: 0 };
  }

  try {
    const res = await fetch(`${cloudUrl}/api/sync/receive`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cloudKey ? { Authorization: `Bearer ${cloudKey}` } : {}),
      },
      body: JSON.stringify({
        items: pending.map((item) => ({
          id: item.id,
          tableName: item.tableName,
          recordId: item.recordId,
          action: item.action,
          data: item.data,
          branchId: item.branchId,
          createdAt: item.createdAt,
        })),
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const text = await res.text();
      return { synced: 0, failed: pending.length, error: `Cloud returned ${res.status}: ${text}` };
    }

    const result = await res.json();
    const syncedIds = result.syncedIds || pending.map((p) => p.id);

    await markAsSynced(syncedIds);

    return {
      synced: syncedIds.length,
      failed: pending.length - syncedIds.length,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Sync failed";
    return { synced: 0, failed: pending.length, error: msg };
  }
}

/**
 * Get sync status summary.
 */
export async function getSyncStatus() {
  const [pendingCount, lastSynced] = await Promise.all([
    prisma.syncQueue.count({ where: { synced: false } }),
    prisma.syncQueue.findFirst({
      where: { synced: true },
      orderBy: { syncedAt: "desc" },
      select: { syncedAt: true },
    }),
  ]);

  return {
    pendingCount,
    lastSyncedAt: lastSynced?.syncedAt || null,
    isConfigured: !!process.env.CLOUD_API_URL,
  };
}

/**
 * Cleanup old synced records (older than 30 days).
 */
export async function cleanupSyncQueue(): Promise<number> {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const result = await prisma.syncQueue.deleteMany({
    where: {
      synced: true,
      syncedAt: { lt: thirtyDaysAgo },
    },
  });

  return result.count;
}
