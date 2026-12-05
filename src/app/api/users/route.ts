import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import bcryptjs from "bcryptjs";
import { hasMinRole, canManageRole } from "@/types";
import type { Role } from "@/generated/prisma/enums";
import { z } from "zod";

const createUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  role: z.enum([
    "OWNER",
    "ADMIN",
    "BRANCH_MANAGER",
    "PHARMACIST",
    "CASHIER",
    "INVENTORY_STAFF",
  ], { message: "Please select a role" }),
  branchId: z.string().min(1, "Please select a branch"),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    include: { branch: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  const sanitized = users.map(({ passwordHash, ...user }) => user);

  return NextResponse.json({ success: true, data: sanitized });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { firstName, lastName, email, phone, password, role, branchId } =
    parsed.data;

  if (!canManageRole(session.user.role as Role, role as Role)) {
    return NextResponse.json(
      { error: "You cannot create a user with equal or higher role" },
      { status: 403 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "Email already in use" },
      { status: 409 }
    );
  }

  const passwordHash = await bcryptjs.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      firstName,
      lastName,
      email,
      phone: phone || null,
      passwordHash,
      role: role as Role,
      branchId,
    },
    include: { branch: { select: { name: true } } },
  });

  const { passwordHash: _, ...sanitized } = user;

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "CREATE",
      entityType: "User",
      entityId: user.id,
      newValues: JSON.stringify({ firstName, lastName, email, role }),
    },
  });

  return NextResponse.json({ success: true, data: sanitized }, { status: 201 });
}
