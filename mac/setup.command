#!/bin/bash
source "$(dirname "$0")/common.sh"

case "$APP_DIR" in
  "$HOME/Desktop"*|"$HOME/Documents"*|"$HOME/Downloads"*)
    echo "Move the woodwards-pharmacy folder directly into your home folder, then run this again."
    echo "macOS blocks automatic startup from Desktop, Documents and Downloads."
    exit 1 ;;
esac

check_node
stop_app
echo "== Installing the app's parts (needs internet)"
npm ci
node scripts/setup.mjs
node scripts/mac-service.mjs
start_app
wait_for_app

cat > "$HOME/Desktop/Woodwards Pharmacy.webloc" <<'LINK'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>URL</key><string>http://localhost:3000</string></dict></plist>
LINK

echo
echo "Done. Open 'Woodwards Pharmacy' on the Desktop."
echo "Other devices on the same Wi-Fi: http://$(scutil --get LocalHostName 2>/dev/null || hostname -s).local:3000"
open http://localhost:3000
