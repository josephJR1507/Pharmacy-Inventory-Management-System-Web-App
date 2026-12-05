import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import bcryptjs from "bcryptjs";
import { hasMinRole, canManageRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { z } from "zod";
import { passwordSchema, branchIdSchema } from "@/lib/user-validation";

const updateUserSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  password: passwordSchema.optional(),
  role: z
    .enum([
      "OWNER",
      "ADMIN",
      "BRANCH_MANAGER",
      "PHARMACIST",
      "CASHIER",
      "INVENTORY_STAFF",
    ])
    .optional(),
  branchId: branchIdSchema.optional(),
  isActive: z.boolean().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    include: { branch: { select: { name: true } } },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { passwordHash, ...sanitized } = user;
  return NextResponse.json({ success: true, data: sanitized });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = updateUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existingUser = await prisma.user.findUnique({ where: { id } });
  if (!existingUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (!canManageRole(session.user.role as Role, existingUser.role)) {
    return NextResponse.json(
      { error: "You cannot modify a user with equal or higher role" },
      { status: 403 }
    );
  }

  if (
    parsed.data.role &&
    !canManageRole(session.user.role as Role, parsed.data.role as Role)
  ) {
    return NextResponse.json(
      { error: "You cannot assign a role equal or higher than yours" },
      { status: 403 }
    );
  }

  if (parsed.data.email && parsed.data.email !== existingUser.email) {
    const emailTaken = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });
    if (emailTaken) {
      return NextResponse.json(
        { error: "Email already in use" },
        { status: 409 }
      );
    }
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.firstName) updateData.firstName = parsed.data.firstName;
  if (parsed.data.lastName) updateData.lastName = parsed.data.lastName;
  if (parsed.data.email) updateData.email = parsed.data.email;
  if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone || null;
  if (parsed.data.role) updateData.role = parsed.data.role;
  if (parsed.data.branchId) updateData.branchId = parsed.data.branchId;
  if (parsed.data.isActive !== undefined)
    updateData.isActive = parsed.data.isActive;
  if (parsed.data.password) {
    updateData.passwordHash = await bcryptjs.hash(parsed.data.password, 12);
  }

  const user = await prisma.user.update({
    where: { id },
    data: updateData,
    include: { branch: { select: { name: true } } },
  });

  const { passwordHash, ...sanitized } = user;

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "UPDATE",
      entityType: "User",
      entityId: id,
      oldValues: JSON.stringify({
        firstName: existingUser.firstName,
        lastName: existingUser.lastName,
        email: existingUser.email,
        role: existingUser.role,
        isActive: existingUser.isActive,
      }),
      newValues: JSON.stringify(parsed.data),
    },
  });

  return NextResponse.json({ success: true, data: sanitized });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  if (id === session.user.id) {
    return NextResponse.json(
      { error: "You cannot delete your own account" },
      { status: 400 }
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          transactions: true,
          stockReceivings: true,
          stockAdjustments: true,
          batchesReceived: true,
          transfersInitiated: true,
          transfersReceived: true,
          refunds: true,
          auditLogs: true,
        },
      },
    },
  });
  if (!existingUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (!canManageRole(session.user.role as Role, existingUser.role)) {
    return NextResponse.json(
      { error: "You cannot delete a user with equal or higher role" },
      { status: 403 }
    );
  }

  // Permanent delete is only for accounts that were never used. Anyone with
  // recorded activity must be deactivated so that history stays attributed.
  if (Object.values(existingUser._count).some((count) => count > 0)) {
    return NextResponse.json(
      {
        error:
          "This user has recorded activity and cannot be permanently deleted. Deactivate the account instead.",
      },
      { status: 409 }
    );
  }

  // One transaction, so the audit entry exists only if the delete succeeds
  await prisma.$transaction([
    prisma.user.delete({ where: { id } }),
    prisma.auditLog.create({
      data: {
        userId: session.user.id,
        branchId: session.user.branchId,
        action: "DELETE",
        entityType: "User",
        entityId: id,
        oldValues: JSON.stringify({
          firstName: existingUser.firstName,
          lastName: existingUser.lastName,
          email: existingUser.email,
          role: existingUser.role,
        }),
      },
    }),
  ]);

  return NextResponse.json({ success: true, message: "User permanently deleted" });
}
