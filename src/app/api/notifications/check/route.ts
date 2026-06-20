import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { runNotificationCheck } from "@/services/notification.service";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";

export async function POST() {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "INVENTORY_STAFF")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const result = await runNotificationCheck(session.user.branchId);

  return NextResponse.json({
    success: true,
    data: result,
    message: `Created ${result.lowStockCount} low-stock and ${result.expiringCount} expiry alerts. Sent ${result.smsSent} SMS.`,
  });
}
