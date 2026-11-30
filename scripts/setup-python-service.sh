#!/usr/bin/env bash
# ==============================================================================
# Python Microservice — Environment Setup Script
# Configures a local virtual environment and installs requirements.txt.
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PY_DIR="${PROJECT_ROOT}/packages/python-service"

echo "=========================================================="
echo " Python Microservice — Environment Setup"
echo " Target directory: ${PY_DIR}"
echo "=========================================================="

if ! command -v python3 &>/dev/null; then
  echo "ERROR: python3 command not found. Please install Python 3.10+ first."
  exit 1
fi

PYTHON_VER="$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
echo "--> Found Python ${PYTHON_VER}"

cd "${PY_DIR}"

if [[ ! -d ".venv" ]] || [[ ! -f ".venv/bin/activate" ]]; then
  echo "--> Creating Python virtual environment in ${PY_DIR}/.venv..."
  python3 -m venv --system-site-packages .venv
fi

if [[ -f ".venv/pyvenv.cfg" ]]; then
  sed -i -E 's/include-system-site-packages\s*=\s*false/include-system-site-packages = true/gI' ".venv/pyvenv.cfg" 2>/dev/null || true
  if ! grep -qi "include-system-site-packages\s*=\s*true" ".venv/pyvenv.cfg"; then
    echo "include-system-site-packages = true" >> ".venv/pyvenv.cfg"
  fi
fi

echo "--> Installing Python dependencies..."
.venv/bin/python3 -m pip install --no-cache-dir --upgrade pip setuptools wheel --no-warn-script-location 2>/dev/null || true

if [[ -f "requirements.txt" ]]; then
  .venv/bin/python3 -m pip install --no-cache-dir -r requirements.txt --no-warn-script-location
fi

echo "--> Running sanity check..."
if .venv/bin/python3 -c "import fastapi, uvicorn, pydantic; print('FastAPI, Uvicorn, and Pydantic imported successfully!')"; then
  echo "=========================================================="
  echo " Python Microservice setup completed successfully!"
  echo " Launch standalone: npm run dev:python"
  echo " Launch full stack: ENABLE_PYTHON_SERVICE=true npm run dev:orchestrator"
  echo "=========================================================="
else
  echo "ERROR: Microservice verification failed. Please inspect requirements.txt."
  exit 1
fi
