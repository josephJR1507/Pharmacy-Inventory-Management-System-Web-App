#!/bin/bash
source "$(dirname "$0")/common.sh"
check_node
node scripts/backup.mjs manual
