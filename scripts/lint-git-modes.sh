#!/usr/bin/env bash
# Validates that all tracked shell scripts in Git have executable mode (100755).
# Prevents `spawn EACCES` errors on Linux CI runners when actions/checkout
# materializes files tracked as 100644 without execute permissions.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v git >/dev/null 2>&1; then
  echo "[lint-git-modes] Warning: git not available, skipping index mode check."
  exit 0
fi

if ! git -c safe.directory="$ROOT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  exit 0
fi

NON_EXEC_SCRIPTS=$(git -c safe.directory="$ROOT_DIR" ls-files -s "*.sh" "**/*.sh" | awk '$1 == "100644" { print $4 }' || true)

if [ -n "$NON_EXEC_SCRIPTS" ]; then
  echo "================================================================================" >&2
  echo "[lint-git-modes] Error: Shell scripts tracked as non-executable (100644):" >&2
  echo "================================================================================" >&2
  echo "$NON_EXEC_SCRIPTS" | sed 's/^/  - /' >&2
  echo "" >&2
  echo "Fix this by running:" >&2
  echo "$NON_EXEC_SCRIPTS" | awk '{print "  git update-index --chmod=+x " $1}' >&2
  echo "================================================================================" >&2
  exit 1
fi

echo "[lint-git-modes] OK: All tracked shell scripts have valid 100755 Git mode."
