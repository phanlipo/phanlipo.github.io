#!/usr/bin/env bash
# Codex Cloud setup. Pass a command to run it with the detected browser.
set -euo pipefail
cd "$(dirname "$0")/../.."

git config --local core.hooksPath .githooks
hashes=node_modules/.codex-session-start.sha256
if [[ ! -x node_modules/.bin/playwright ]] || ! sha256sum --check --status "$hashes" 2>/dev/null; then
  npm ci --no-audit --no-fund --ignore-scripts
  sha256sum .codex/hooks/session-start.sh package.json package-lock.json > "$hashes"
fi

# The Playwright CDN can be blocked in Cloud. Prefer the system browser.
if [[ -z "${PW_CHROMIUM_PATH:-}" ]] && browser=$(command -v chromium); then
  export PW_CHROMIUM_PATH="$browser"
fi
if [[ -n "${PW_CHROMIUM_PATH:-}" ]]; then
  "$PW_CHROMIUM_PATH" --version
else
  node_modules/.bin/playwright install --only-shell chromium
fi

if (( $# )); then
  exec "$@"
fi
