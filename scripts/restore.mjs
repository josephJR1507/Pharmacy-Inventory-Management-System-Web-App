// Replaces the database with a backup. The app must be stopped first.
import { copyFileSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { backupDatabase } from "./backup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const source = process.argv[2] ? path.resolve(process.argv[2]) : "";

if (!source || !existsSync(source)) {
  console.error("Backup file not found.");
  process.exit(1);
}

const Database = require("better-sqlite3");
const check = new Database(source, { readonly: true });
const healthy = check.pragma("integrity_check", { simple: true }) === "ok";
const hasUsers = check.prepare("select count(*) as n from sqlite_master where name = 'users'").get().n === 1;
check.close();
if (!healthy || !hasUsers) {
  console.error("That file is not a usable Woodwards backup. Nothing was changed.");
  process.exit(1);
}

const target = path.join(root, "prisma", "dev.db");
if (existsSync(target)) await backupDatabase("before-restore");
for (const extra of ["-journal", "-wal", "-shm"]) rmSync(target + extra, { force: true });
copyFileSync(source, target);
console.log(`Restored from: ${source}`);
