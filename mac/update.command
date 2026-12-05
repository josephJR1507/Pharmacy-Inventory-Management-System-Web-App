#!/bin/bash
source "$(dirname "$0")/common.sh"
check_node
echo "== Downloading the latest version"
git pull --ff-only
stop_app
npm ci
node scripts/setup.mjs
node scripts/mac-service.mjs
start_app
wait_for_app
echo "Update finished."
