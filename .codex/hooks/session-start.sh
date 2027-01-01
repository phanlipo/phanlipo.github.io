#!/usr/bin/env bash
# Codex Cloud setup. Pass a command to run it with the detected browser.
set -euo pipefail
cd "$(dirname "$0")/../.."

# A cached Cloud checkout can predate the latest merged PR. Only advance a
# clean starting branch. Running a test command must never move HEAD.
if (( $# == 0 )); then
  if GIT_TERMINAL_PROMPT=0 git fetch origin refs/heads/main:refs/remotes/origin/main; then
    case "$(git branch --show-current)" in
      work|main)
        if [[ -z "$(git status --porcelain)" ]] && git merge-base --is-ancestor HEAD origin/main; then
          git merge --ff-only origin/main
        else
          echo "Local work preserved. Check git status and origin/main before editing." >&2
        fi ;;
    esac
  else
    echo "Could not refresh origin/main. Retry git fetch origin main before editing." >&2
  fi
fi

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
