#!/bin/bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
git config core.hooksPath .githooks

hashes=node_modules/.copilot-session-start.sha256
if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  rm -f "$hashes"
  npm ci --no-audit --no-fund --ignore-scripts
  sha256sum .github/hooks/session-start.sh package.json package-lock.json > "$hashes"
fi

npx playwright install --only-shell chromium
