#!/usr/bin/env bash
# Thin wrapper: npm on Windows invokes cmd.exe, which cannot run .sh files.
# The real installer is scripts/install-hooks.mjs (see package.json "prepare").
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node "$SCRIPT_DIR/install-hooks.mjs"
