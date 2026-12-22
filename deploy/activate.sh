#!/usr/bin/env bash
# Run in the host's expense-tracker directory after docker load.
set -euo pipefail
[[ ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo "Expected a commit SHA" >&2; exit 2; }
test -s .env || { echo "Missing host .env" >&2; exit 2; }
export SECURE_COOKIE=true
activate() {
  IMAGE_TAG="$1" docker compose -f "$2" up -d --no-build --pull missing --wait --wait-timeout 180
}
if activate "$1" compose.yaml; then
  cp compose.yaml current.yaml
  printf '%s\n' "$1" > current.sha
  echo "Healthy release $1"
else
  echo "Deployment failed" >&2
  if [[ -s current.sha && -s current.yaml ]]; then
    echo "Restoring previous healthy application"
    activate "$(cat current.sha)" current.yaml
  fi
  exit 1
fi
