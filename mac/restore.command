#!/bin/bash
source "$(dirname "$0")/common.sh"
check_node
echo "Recent backups:"
ls -t backups/*.db 2>/dev/null | head -10 || echo "  (none found)"
echo
echo "Restoring replaces everything entered after the backup was made."
read -r -p "Drag the backup file into this window, then press Return: " file
file="${file//\\ / }"; file="${file%"${file##*[![:space:]]}"}"; file="${file#\'}"; file="${file%\'}"
read -r -p "Type RESTORE to continue: " answer
[ "$answer" = "RESTORE" ] || { echo "Cancelled. Nothing was changed."; exit 0; }
stop_app
status=0
node scripts/restore.mjs "$file" || status=$?
start_app
wait_for_app
exit $status
