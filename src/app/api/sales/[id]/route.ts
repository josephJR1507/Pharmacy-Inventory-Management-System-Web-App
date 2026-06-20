import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const transaction = await prisma.transaction.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: { select: { name: true, genericName: true, brand: true } },
          productUnit: { select: { unitName: true } },
        },
      },
      customer: { select: { firstName: true, lastName: true, phone: true } },
      cashier: { select: { firstName: true, lastName: true } },
      branch: { select: { name: true, address: true, phone: true } },
      refunds: true,
    },
  });

  if (!transaction) {
    return NextResponse.json(
      { error: "Transaction not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, data: transaction });
}
