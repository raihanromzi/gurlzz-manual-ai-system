#!/bin/sh
# Stop the Mac-only stack. Keeps the Postgres data folder.
NATIVE_HOME=${NATIVE_HOME:-$HOME/hermes-native}
pkill -f "hermes gateway run"; pkill -f "src.deriver"; pkill -f "fastapi run --host 127.0.0.1 --port 8000"
pkill -f "uvicorn server:app --host 127.0.0.1 --port 8080"
LC_ALL=C LANG=C /opt/homebrew/opt/postgresql@15/bin/pg_ctl -D "$NATIVE_HOME/pgdata" stop -m fast >/dev/null 2>&1 || true
redis-cli -h 127.0.0.1 shutdown nosave >/dev/null 2>&1 || true
echo "stopped (Ollama left running; stop it with: pkill -f 'ollama serve')"
