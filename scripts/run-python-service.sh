#!/usr/bin/env bash
# ==============================================================================
# Python Microservice — Runner Script
# Discovers Python environment (.venv or system) and launches uvicorn.
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PY_DIR="${PROJECT_ROOT}/packages/python-service"

cd "${PY_DIR}"

export PYTHONPATH="${PY_DIR}${PYTHONPATH:+:${PYTHONPATH}}"
if [[ -d "${PY_DIR}/.venv/bin" ]]; then
  export PATH="${PY_DIR}/.venv/bin:${PATH}"
fi
export PYTHONUNBUFFERED=1
export PYTHONWARNINGS="ignore::UserWarning:multiprocessing.resource_tracker${PYTHONWARNINGS:+,${PYTHONWARNINGS}}"

trap 'exit 0' SIGINT SIGTERM

EXTRA_ARGS=()
if [[ ! "$*" =~ --port ]]; then
  EXTRA_ARGS+=(--port "${PORT:-5182}")
fi
if [[ ! "$*" =~ --host ]]; then
  EXTRA_ARGS+=(--host "${HOST:-0.0.0.0}")
fi
if [[ ! "$*" =~ --ws ]]; then
  EXTRA_ARGS+=(--ws none)
fi

PYTHON_CANDIDATES=()
if [[ -n "${PYTHON_BIN:-}" ]]; then
  PYTHON_CANDIDATES+=("${PYTHON_BIN}")
fi
if [[ -f ".venv/bin/python3" ]]; then
  PYTHON_CANDIDATES+=(".venv/bin/python3")
fi
if command -v python3 &>/dev/null; then
  PYTHON_CANDIDATES+=("$(command -v python3)")
fi
if command -v python &>/dev/null; then
  PYTHON_CANDIDATES+=("$(command -v python)")
fi

SELECTED_PYTHON=""
for candidate in "${PYTHON_CANDIDATES[@]}"; do
  if [[ -x "${candidate}" ]] && "${candidate}" -c "import uvicorn, fastapi" &>/dev/null; then
    SELECTED_PYTHON="${candidate}"
    break
  fi
done

if [[ -z "${SELECTED_PYTHON}" ]]; then
  echo "ERROR: Could not find a Python interpreter with fastapi and uvicorn installed." >&2
  echo "Run 'npm run setup:python' to create .venv and install dependencies." >&2
  exit 1
fi

exec "${SELECTED_PYTHON}" -m uvicorn app.main:app "${EXTRA_ARGS[@]}" "$@"
