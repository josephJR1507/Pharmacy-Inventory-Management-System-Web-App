#!/bin/bash
source "$(dirname "$0")/common.sh"
stop_app
rm -f "$AGENTS/ph.woodwards.app.plist" "$AGENTS/ph.woodwards.backup.plist"
echo "Automatic start and automatic backups are off. Your data was not touched."
