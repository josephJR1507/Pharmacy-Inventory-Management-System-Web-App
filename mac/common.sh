# Shared by the .command files in this folder
set -euo pipefail
cd "$(dirname "$0")/.."
APP_DIR="$(pwd)"
AGENTS="$HOME/Library/LaunchAgents"
DOMAIN="gui/$(id -u)"

# Keep the window open so messages can be read
trap 'status=$?; echo; if [ $status -ne 0 ]; then echo "Something went wrong. Take a photo of this window before closing it."; fi; read -r -p "Press Return to close." _ || true' EXIT

check_node() {
  if ! command -v node >/dev/null 2>&1; then
    echo "Node.js is not installed. Install the LTS version from https://nodejs.org, then run this again."
    exit 1
  fi
  if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit((a===20&&b>=19)||(a===22&&b>=12)||a>=24?0:1)'; then
    echo "Node.js $(node -v) is too old. Install the current LTS version from https://nodejs.org."
    exit 1
  fi
}

stop_app() {
  launchctl bootout "$DOMAIN/ph.woodwards.app" 2>/dev/null || true
  launchctl bootout "$DOMAIN/ph.woodwards.backup" 2>/dev/null || true
  sleep 2
}

start_app() {
  for name in ph.woodwards.app ph.woodwards.backup; do
    if ! launchctl print "$DOMAIN/$name" >/dev/null 2>&1; then
      launchctl bootstrap "$DOMAIN" "$AGENTS/$name.plist"
    fi
  done
}

wait_for_app() {
  echo "Waiting for the app to start..."
  for _ in $(seq 1 60); do
    if curl -s -o /dev/null http://localhost:3000/login; then return 0; fi
    sleep 2
  done
  echo "The app did not start. See $HOME/Library/Logs/woodwards-pharmacy.log"
  return 1
}
