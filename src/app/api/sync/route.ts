import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  pushToCloud,
  getSyncStatus,
  cleanupSyncQueue,
} from "@/services/sync.service";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";

// GET: Sync status
export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = await getSyncStatus();

  return NextResponse.json({ success: true, data: status });
}

// POST: Trigger sync push to cloud
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "CASHIER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action = (body as Record<string, string>).action || "push";

  if (action === "push") {
    const result = await pushToCloud();
    return NextResponse.json({ success: true, data: result });
  }

  if (action === "cleanup") {
    if (!hasMinRole(session.user.role as Role, "ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    const cleaned = await cleanupSyncQueue();
    return NextResponse.json({
      success: true,
      data: { cleaned },
      message: `Cleaned up ${cleaned} old sync records`,
    });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
