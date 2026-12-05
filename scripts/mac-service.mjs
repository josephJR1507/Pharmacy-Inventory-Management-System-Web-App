// Writes the macOS login items: one keeps the app running, one backs up the database.
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = process.argv[2] || path.join(os.homedir(), "Library", "LaunchAgents");
const logDir = path.join(os.homedir(), "Library", "Logs");
const log = path.join(logDir, "woodwards-pharmacy.log");

const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const strings = (list) => list.map((s) => `    <string>${xml(s)}</string>`).join("\n");

function plist(label, args, extra) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key>
  <array>
${strings(args)}
  </array>
  <key>WorkingDirectory</key><string>${xml(root)}</string>
  <key>EnvironmentVariables</key>
  <dict><key>NODE_ENV</key><string>production</string></dict>
  <key>StandardOutPath</key><string>${xml(log)}</string>
  <key>StandardErrorPath</key><string>${xml(log)}</string>
${extra}
</dict>
</plist>
`;
}

mkdirSync(outDir, { recursive: true });
mkdirSync(logDir, { recursive: true });

writeFileSync(path.join(outDir, "ph.woodwards.app.plist"), plist(
  "ph.woodwards.app",
  [process.execPath, path.join(root, "node_modules", "next", "dist", "bin", "next"), "start", "-p", "3000"],
  "  <key>RunAtLoad</key><true/>\n  <key>KeepAlive</key><true/>",
));

// Backs up at sign-in and again at 1 PM and 8 PM
const times = [13, 20].map((h) => `    <dict><key>Hour</key><integer>${h}</integer><key>Minute</key><integer>0</integer></dict>`).join("\n");
writeFileSync(path.join(outDir, "ph.woodwards.backup.plist"), plist(
  "ph.woodwards.backup",
  [process.execPath, path.join(root, "scripts", "backup.mjs"), "scheduled"],
  `  <key>RunAtLoad</key><true/>\n  <key>StartCalendarInterval</key>\n  <array>\n${times}\n  </array>`,
));

console.log(`Login items written to ${outDir}`);
