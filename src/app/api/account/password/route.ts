import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import bcryptjs from "bcryptjs";
import { z } from "zod";
import { passwordSchema } from "@/lib/user-validation";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: passwordSchema,
});

// Any signed-in person can change their own password
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = changePasswordSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const { currentPassword, newPassword } = parsed.data;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (!(await bcryptjs.compare(currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Your current password is not correct" }, { status: 400 });
  }
  if (currentPassword === newPassword) {
    return NextResponse.json({ error: "Choose a password different from your current one" }, { status: 400 });
  }

  const passwordHash = await bcryptjs.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.auditLog.create({
      data: {
        userId: user.id,
        branchId: user.branchId,
        action: "CHANGE_PASSWORD",
        entityType: "User",
        entityId: user.id,
      },
    }),
  ]);

  return NextResponse.json({ success: true, message: "Password changed" });
}
