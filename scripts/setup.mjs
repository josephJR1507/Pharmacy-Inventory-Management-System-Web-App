// First-time setup and updates. Safe to run again: it never overwrites .env or existing data.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { backupDatabase } from "./backup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const envPath = path.join(root, ".env");
const dbPath = path.join(root, "prisma", "dev.db");

function run(bin, args, extraEnv = {}) {
  execFileSync(process.execPath, [path.join(root, "node_modules", bin), ...args], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
}

function countUsers() {
  const Database = require("better-sqlite3");
  const db = new Database(dbPath, { readonly: true });
  const { total } = db.prepare("select count(*) as total from users").get();
  db.close();
  return total;
}

function ask(question, { hidden = false } = {}) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
    if (hidden) rl._writeToOutput = () => {};
  });
}

function passwordProblem(password) {
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[A-Z]/.test(password)) return "Add an uppercase letter.";
  if (!/[a-z]/.test(password)) return "Add a lowercase letter.";
  if (!/[0-9]/.test(password)) return "Add a number.";
  return null;
}

async function askForOwner() {
  if (process.env.SETUP_ADMIN_EMAIL && process.env.SETUP_ADMIN_PASSWORD) {
    return { email: process.env.SETUP_ADMIN_EMAIL, password: process.env.SETUP_ADMIN_PASSWORD };
  }
  console.log("\nCreate the owner account for this pharmacy.");
  let email = "";
  while (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) email = await ask("Owner email: ");
  for (;;) {
    const password = await ask("Owner password (typing stays hidden): ", { hidden: true });
    const problem = passwordProblem(password);
    if (problem) { console.log(problem); continue; }
    if (password !== (await ask("Type the password again: ", { hidden: true }))) {
      console.log("The passwords do not match.");
      continue;
    }
    return { email, password };
  }
}

if (!existsSync(envPath)) {
  writeFileSync(envPath, [
    'DATABASE_URL="file:./prisma/dev.db"',
    `NEXTAUTH_SECRET="${randomBytes(32).toString("base64")}"`,
    "# Lets other devices on the shop network sign in using this computer's address",
    "AUTH_TRUST_HOST=true",
    "# Optional: a second folder for backups, such as a USB drive or a cloud folder",
    'BACKUP_COPY_DIR=""',
    "",
  ].join("\n"), { mode: 0o600 });
  console.log("Created the settings file (.env) with a new secret key.");
}

console.log("\n== Preparing the database");
run("prisma/build/index.js", ["generate"]);
if (existsSync(dbPath)) await backupDatabase("before-setup");
run("prisma/build/index.js", ["db", "push"]);

if (countUsers() === 0) {
  const owner = await askForOwner();
  run("tsx/dist/cli.mjs", ["prisma/seed.mts"], { ADMIN_EMAIL: owner.email, ADMIN_PASSWORD: owner.password });
} else {
  console.log("Existing accounts found. Keeping them as they are.");
}

console.log("\n== Building the app (this takes a few minutes and needs internet)");
run("next/dist/bin/next", ["build"]);
console.log("\nSetup finished.");
