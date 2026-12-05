#!/bin/bash
source "$(dirname "$0")/common.sh"
start_app
wait_for_app
open http://localhost:3000
