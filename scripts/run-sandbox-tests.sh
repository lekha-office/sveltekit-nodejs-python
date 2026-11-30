#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ "${DOCKER_GROUP_RETRIED:-0}" = "0" ] && ! docker info >/dev/null 2>&1; then
  export DOCKER_GROUP_RETRIED=1
  if command -v sg >/dev/null 2>&1; then
    CMD_STR="$(printf "%q " "$0" "$@")"
    exec sg docker -c "$CMD_STR"
  fi
fi

if ! docker info >/dev/null 2>&1; then
  echo "Error: Docker daemon is not accessible. Ensure Docker is running and user has docker permissions." >&2
  exit 1
fi

TARGET_CMD="${1:-test}"
if [ $# -gt 0 ]; then
  shift
fi

IMAGE_NAME="bp-sandbox"

if ! docker image inspect "$IMAGE_NAME" >/dev/null 2>&1; then
  if pgrep -f "docker build.*$IMAGE_NAME" >/dev/null 2>&1; then
    echo "==> Docker sandbox image ($IMAGE_NAME) build is in progress. Waiting..."
    WAIT_SECS=0
    MAX_WAIT_SECS=600
    while pgrep -f "docker build.*$IMAGE_NAME" >/dev/null 2>&1; do
      if [ "$WAIT_SECS" -ge "$MAX_WAIT_SECS" ]; then
        echo "Error: Timed out waiting for build of '$IMAGE_NAME' after ${MAX_WAIT_SECS}s." >&2
        exit 1
      fi
      sleep 2
      WAIT_SECS=$((WAIT_SECS + 2))
    done
  fi

  if ! docker image inspect "$IMAGE_NAME" >/dev/null 2>&1; then
    echo "==> Building Docker sandbox image ($IMAGE_NAME from Dockerfile.sandbox)..."
    docker build -t "$IMAGE_NAME" -f Dockerfile.sandbox .
  fi
fi

echo "==> Auditing Git index file modes for shell scripts..."
bash "$ROOT_DIR/scripts/lint-git-modes.sh"

PLAYWRIGHT_WORKER_COUNT=1
echo "==> Running '$TARGET_CMD' in Docker sandbox (Ubuntu 24.04, 2 vCPUs, 7GB RAM)..."
docker run --rm \
  --ipc=host \
  --user "$(id -u):$(id -g)" \
  --cpus=2 \
  --memory=7g \
  -e CI=true \
  -e TZ=UTC \
  -e HOME=/tmp \
  -e PLAYWRIGHT_WORKERS="$PLAYWRIGHT_WORKER_COUNT" \
  -v "$ROOT_DIR":/workspace \
  -w /workspace \
  "$IMAGE_NAME" \
  npm run "$TARGET_CMD" "$@"
