// Makes a consistent copy of the database, even while the app is in use.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const KEEP = 60;
const PREFIX = "woodwards-auto-";

function setting(name) {
  if (process.env[name]) return process.env[name];
  const envPath = path.join(root, ".env");
  if (!existsSync(envPath)) return "";
  const match = readFileSync(envPath, "utf8").match(new RegExp(`^${name}=(.*)$`, "m"));
  return match ? match[1].trim().replace(/^["']|["']$/g, "") : "";
}

export async function backupDatabase(reason = "scheduled") {
  const Database = require("better-sqlite3");
  const dir = path.join(root, "backups");
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const file = path.join(dir, `${PREFIX}${stamp}-${reason}.db`);

  const db = new Database(path.join(root, "prisma", "dev.db"), { readonly: true, fileMustExist: true });
  await db.backup(file);
  db.close();

  const copy = new Database(file, { readonly: true });
  const result = copy.pragma("integrity_check", { simple: true });
  copy.close();
  if (result !== "ok") throw new Error(`Backup failed its check: ${result}`);
  console.log(`Backup saved: ${file}`);

  // Only automatic backups are pruned; other files in the folder are left alone
  const old = readdirSync(dir).filter((f) => f.startsWith(PREFIX)).sort().slice(0, -KEEP);
  for (const f of old) rmSync(path.join(dir, f));

  const second = setting("BACKUP_COPY_DIR");
  if (second) {
    try {
      if (!existsSync(second)) throw new Error("folder not found");
      copyFileSync(file, path.join(second, path.basename(file)));
      console.log(`Second copy saved in: ${second}`);
    } catch (error) {
      console.error(`WARNING: the second copy was not saved to ${second} (${error.message})`);
    }
  }
  return file;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await backupDatabase(process.argv[2] || "manual");
}
