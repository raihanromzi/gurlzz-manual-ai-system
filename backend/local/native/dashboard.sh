#!/usr/bin/env bash
# Start or stop the Hermes dashboard on 127.0.0.1:3000 (localhost only).
# Usage: backend/local/native/dashboard.sh start|stop
# Builds the dashboard before starting it. Logs go to $NATIVE_HOME/logs/dashboard.log.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
NATIVE_HOME="${NATIVE_HOME:-$HOME/hermes-native}"
mkdir -p "$NATIVE_HOME/logs"

case "${1:-}" in
  start)
    cd "$REPO/frontend"
    npm run build >/dev/null
    pgrep -f "node build/index.js" >/dev/null && { echo "dashboard already running"; exit 0; }
    BODY_SIZE_LIMIT=11M HOST=127.0.0.1 PORT=3000 DASHBOARD_ORIGIN=http://localhost:3000 \
      nohup node build/index.js > "$NATIVE_HOME/logs/dashboard.log" 2>&1 &
    sleep 3
    curl -s -m 5 -o /dev/null -w "dashboard: http %{http_code} at http://localhost:3000\n" http://127.0.0.1:3000/login
    ;;
  stop)
    pkill -f "node build/index.js" 2>/dev/null && echo "dashboard stopped" || echo "dashboard was not running"
    ;;
  *)
    echo "Usage: $0 start|stop" >&2
    exit 2
    ;;
esac
