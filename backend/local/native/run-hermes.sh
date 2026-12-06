#!/bin/sh
# Local, Mac-only Hermes gateway. Binds to localhost only. Called by start.sh.
NATIVE_HOME=${NATIVE_HOME:-$HOME/hermes-native}
export HERMES_HOME=$NATIVE_HOME/data
export API_SERVER_ENABLED=true
export API_SERVER_HOST=127.0.0.1
export API_SERVER_KEY=local-hermes-key-not-real
[ -f "$NATIVE_HOME/secrets/ninerouter.env" ] && . "$NATIVE_HOME/secrets/ninerouter.env"
export HONCHO_BASE_URL=http://127.0.0.1:8000
export HONCHO_API_KEY=local-honcho-key-not-real
exec "$NATIVE_HOME/venv/bin/hermes" gateway run
