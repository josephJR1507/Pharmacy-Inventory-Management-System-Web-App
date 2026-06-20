import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  const transaction = await prisma.transaction.findUnique({
    where: { id },
    include: { items: { include: { productUnit: true } } },
  });

  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  if (transaction.status !== "COMPLETED") {
    return NextResponse.json(
      { error: "Only completed transactions can be voided" },
      { status: 400 }
    );
  }

  // Void does NOT return stock to inventory (per requirements — written off)
  await prisma.transaction.update({
    where: { id },
    data: { status: "VOIDED" },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "VOID_TRANSACTION",
      entityType: "Transaction",
      entityId: id,
      newValues: JSON.stringify({
        transactionNumber: transaction.transactionNumber,
      }),
    },
  });

  return NextResponse.json({ success: true, message: "Transaction voided" });
}
