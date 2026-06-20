import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { hasMinRole } from "@/types";
import fs from "node:fs";
import path from "node:path";

export async function GET() {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const backupDir = path.resolve(process.cwd(), "backups");

  if (!fs.existsSync(backupDir)) {
    return NextResponse.json({ success: true, data: [] });
  }

  const files = fs.readdirSync(backupDir)
    .filter((f) => f.endsWith(".db"))
    .map((f) => {
      const stats = fs.statSync(path.join(backupDir, f));
      return {
        name: f,
        size: stats.size,
        createdAt: stats.mtime.toISOString(),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return NextResponse.json({ success: true, data: files });
}

export async function POST() {
  const session = await auth();
  if (!session?.user || !hasMinRole(session.user.role as Role, "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const dbPath = path.resolve(process.cwd(), "prisma", "dev.db");
  const backupDir = path.resolve(process.cwd(), "backups");

  if (!fs.existsSync(dbPath)) {
    return NextResponse.json({ error: "Database file not found" }, { status: 500 });
  }

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const backupName = `woodwards-backup-${timestamp}.db`;
  const backupPath = path.join(backupDir, backupName);

  fs.copyFileSync(dbPath, backupPath);

  const stats = fs.statSync(backupPath);

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      branchId: session.user.branchId,
      action: "BACKUP",
      entityType: "System",
      newValues: JSON.stringify({ filename: backupName, size: stats.size }),
    },
  });

  return NextResponse.json({
    success: true,
    data: {
      name: backupName,
      size: stats.size,
      createdAt: stats.mtime.toISOString(),
    },
    message: "Backup created successfully",
  });
}
