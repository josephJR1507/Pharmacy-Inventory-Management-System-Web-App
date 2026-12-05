import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hasMinRole, canManageRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "BRANCH_MANAGER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  if (id === session.user.id) {
    return NextResponse.json(
      { error: "You cannot deactivate your own account" },
      { status: 400 }
    );
  }

  const existingUser = await prisma.user.findUnique({ where: { id } });
  if (!existingUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (!canManageRole(session.user.role as Role, existingUser.role)) {
    return NextResponse.json(
      { error: "You cannot deactivate a user with equal or higher role" },
      { status: 403 }
    );
  }

  const newStatus = !existingUser.isActive;

  await prisma.user.update({
    where: { id },
    data: { isActive: newStatus },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: newStatus ? "REACTIVATE" : "DEACTIVATE",
      entityType: "User",
      entityId: id,
    },
  });

  return NextResponse.json({
    success: true,
    message: newStatus ? "User reactivated" : "User deactivated",
  });
}
