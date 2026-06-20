import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import { z } from "zod";

const refundSchema = z.object({
  reason: z.string().min(1),
  amount: z.number().positive(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "PHARMACIST")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = refundSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const transaction = await prisma.transaction.findUnique({ where: { id } });

  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  if (transaction.status !== "COMPLETED") {
    return NextResponse.json(
      { error: "Only completed transactions can be refunded" },
      { status: 400 }
    );
  }

  if (parsed.data.amount > transaction.total) {
    return NextResponse.json(
      { error: "Refund amount exceeds transaction total" },
      { status: 400 }
    );
  }

  // Refund is written off — stock does NOT return to inventory
  await prisma.refund.create({
    data: {
      transactionId: id,
      refundedById: session.user.id,
      reason: parsed.data.reason,
      amount: parsed.data.amount,
      status: "COMPLETED",
    },
  });

  await prisma.transaction.update({
    where: { id },
    data: { status: "REFUNDED" },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "REFUND_TRANSACTION",
      entityType: "Transaction",
      entityId: id,
      newValues: JSON.stringify({
        amount: parsed.data.amount,
        reason: parsed.data.reason,
      }),
    },
  });

  return NextResponse.json({ success: true, message: "Refund processed" });
}
