#!/bin/sh
# Start the Mac-only stack on localhost: Postgres, Redis, Ollama, embedder, Honcho API, deriver, Hermes.
# Runtime state (Postgres data, logs, Hermes home) lives in $NATIVE_HOME, outside the repo.
# Prerequisites and one-time setup: see README.md in this folder.
set -e
NATIVE_HOME=${NATIVE_HOME:-$HOME/hermes-native}
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../../.." && pwd)
PGBIN=/opt/homebrew/opt/postgresql@15/bin
mkdir -p "$NATIVE_HOME/logs"

LC_ALL=C LANG=C "$PGBIN/pg_ctl" -D "$NATIVE_HOME/pgdata" status >/dev/null 2>&1 || \
  LC_ALL=C LANG=C "$PGBIN/pg_ctl" -D "$NATIVE_HOME/pgdata" -o "-c listen_addresses=127.0.0.1 -p 5432" -l "$NATIVE_HOME/logs/pg.log" -w start >/dev/null
redis-cli -h 127.0.0.1 ping >/dev/null 2>&1 || redis-server --bind 127.0.0.1 --port 6379 --dir "$NATIVE_HOME" --daemonize yes >/dev/null

pgrep -f "ollama serve" >/dev/null || (OLLAMA_HOST=127.0.0.1:11434 nohup /opt/homebrew/opt/ollama/bin/ollama serve > "$NATIVE_HOME/logs/ollama.log" 2>&1 &)

. "$HERE/env.sh"
export EMBED_MODEL_DIR="$REPO/backend/local/embedding-model/all-MiniLM-L6-v2"
# Hermes first: the Honcho API validates its model route at startup, so Hermes must answer before it starts.
pgrep -f "hermes gateway run" >/dev/null || \
  (NATIVE_HOME="$NATIVE_HOME" nohup "$HERE/run-hermes.sh" > "$NATIVE_HOME/logs/hermes.log" 2>&1 &)
i=0; until curl -s -m 2 http://127.0.0.1:8642/health >/dev/null 2>&1 || [ $i -ge 60 ]; do i=$((i+1)); sleep 2; done
pgrep -f "uvicorn server:app --host 127.0.0.1 --port 8080" >/dev/null || \
  (cd "$REPO/backend/local/embedder" && nohup "$NATIVE_HOME/venv/bin/python" -m uvicorn server:app --host 127.0.0.1 --port 8080 > "$NATIVE_HOME/logs/embedder.log" 2>&1 &)
pgrep -f "fastapi run --host 127.0.0.1 --port 8000" >/dev/null || \
  (cd "$NATIVE_HOME/src/honcho" && nohup .venv/bin/fastapi run --host 127.0.0.1 --port 8000 src/main.py > "$NATIVE_HOME/logs/honcho-api.log" 2>&1 &)
pgrep -f "python -m src.deriver" >/dev/null || \
  (cd "$NATIVE_HOME/src/honcho" && nohup .venv/bin/python -m src.deriver > "$NATIVE_HOME/logs/deriver.log" 2>&1 &)
echo "started: Postgres 5432, Redis 6379, Ollama 11434, embedder 8080, Honcho 8000, Hermes 8642 (all localhost)"
