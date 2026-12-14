#!/usr/bin/env bash
# Probe the Mermaid runtime on a deployed address (US-0906).
#
# Usage: scripts/probe-mermaid.sh <base-url> <dist-dir>
#
# Articles render diagrams through /js/lib/mermaid-init.mjs, which imports
# /js/lib/mermaid/mermaid.esm.min.mjs, which imports ~80 chunk files. If any
# of them is missing, every diagram on the page silently disappears. This
# checks the loader, the entry module and the first chunk (named from the
# built dist/), each for HTTP 200 and a JavaScript Content-Type, with up to
# 10 tries 15 seconds apart. Used by .github/workflows/deploy-netlify.yml on
# the draft address and on production; exits non-zero on failure.
set -euo pipefail

BASE_URL="${1:?base URL required}"
DIST_DIR="${2:?dist directory required}"
BASE_URL="${BASE_URL%/}"

FIRST_CHUNK_PATH=$(find "$DIST_DIR/js/lib/mermaid/chunks/mermaid.esm.min" -maxdepth 1 -name '*.mjs' -type f | sort | head -n 1)
if [ -z "$FIRST_CHUNK_PATH" ]; then
  echo "❌ No staged Mermaid chunk found in $DIST_DIR to probe."
  exit 1
fi

KEYS=(
  "js/lib/mermaid-init.mjs"
  "js/lib/mermaid/mermaid.esm.min.mjs"
  "js/lib/mermaid/chunks/mermaid.esm.min/$(basename "$FIRST_CHUNK_PATH")"
)

MAX_TRIES=10
WAIT_SECONDS=15

for KEY in "${KEYS[@]}"; do
  URL="$BASE_URL/$KEY"
  ok=0
  STATUS="000"
  CT=""
  for attempt in $(seq 1 "$MAX_TRIES"); do
    RESULT=$(curl -sS -o /dev/null -w '%{http_code} %{content_type}' --max-time 30 "$URL" || echo "000 ")
    STATUS="${RESULT%% *}"
    CT="${RESULT#* }"
    if [ "$STATUS" = "200" ] && [[ "$CT" == *javascript* ]]; then
      echo "✅ $STATUS  $URL  ($CT, try $attempt)"
      ok=1
      break
    fi
    echo "⏳ Try $attempt/$MAX_TRIES: $STATUS ($CT) for $URL"
    if [ "$attempt" -lt "$MAX_TRIES" ]; then
      sleep "$WAIT_SECONDS"
    fi
  done
  if [ "$ok" != "1" ]; then
    echo "❌ Mermaid runtime is not served correctly at $URL (last: $STATUS, content-type '$CT')."
    exit 1
  fi
done

echo "✅ Mermaid runtime reachable on $BASE_URL"
