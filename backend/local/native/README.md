# Native Mac-only stack

Runs the whole system on the Mac, on localhost only: Postgres 15 with pgvector, Redis, the embedder, Honcho, and Hermes 0.23.6. The chat model goes through 9router on `127.0.0.1:20128`. See `specs/001-implementation-decisions/decisions.md` (decisions 7 and 8) and `architecture-check.md` (F-11).

## One-time setup

1. `brew install postgresql@15 pgvector redis uv` (no local model server; decisions 7 and 9). Build pgvector 0.8.7 from source against Postgres 15 (`make PG_CONFIG=/opt/homebrew/opt/postgresql@15/bin/pg_config install`), because Homebrew's build targets newer Postgres.
2. Create the state folder: `NATIVE_HOME=$HOME/hermes-native` (default), then `uv venv --python 3.14 $NATIVE_HOME/venv`.
3. Clone sources into `$NATIVE_HOME/src`: Hermes at tag `v0.23.6`, Honcho at commit `5a6e523534e884b0b1535f423f06d91d31561750`.
4. Install Hermes with the project's uv overrides. Extract `override-dependencies` from its `pyproject.toml` into a file and run `SETUPTOOLS_SCM_PRETEND_VERSION=0.23.6 uv pip install --override overrides.txt -e $NATIVE_HOME/src/hermes-agent`. Install `honcho-ai==2.11.0` (wheel SHA-256 `4f28c1cf…199f0e`).
5. In `$NATIVE_HOME/src/honcho`: `uv sync --frozen`. Initialize Postgres: `initdb -D $NATIVE_HOME/pgdata -U postgres --auth=trust --encoding=UTF8 --locale=C`, start it with `LC_ALL=C`, run `CREATE EXTENSION vector;`, then `.venv/bin/python scripts/provision_db.py` and `scripts/configure_embeddings.py --yes` (migrates to 384 dimensions).
6. Copy the patched plugin into `$NATIVE_HOME/data/plugins/honcho` from `backend/local/hermes-honcho/deps/patched/hermes-plugin-honcho` (run `backend/local/hermes-honcho/fetch-plugin.sh` first), and copy `backend/local/hermes/config.yaml` to `$NATIVE_HOME/data/config.yaml`. Its `base_url` is `http://127.0.0.1:20128/v1` (9router; the Ollama port is not used, F-66).
7. Start 9router bound to localhost only: `9router -H 127.0.0.1 -n -t --skip-update`. Store its API key in `~/hermes-native/secrets/ninerouter.env` as `export NINEROUTER_API_KEY=...` (chmod 600, outside the repo). After any restart, check the bind: `lsof -nP -iTCP:20128 -sTCP:LISTEN` must show `127.0.0.1:20128`, not `*:20128` (F-20 found it on all interfaces).
8. After any change to `env.sh`, check the live environment of the running Honcho processes (`ps -Eww -p <pid>`). Stale values pointed Honcho's calls at Hermes on `:8642` and caused the echo loop (F-20).
9. The embedder needs numpy, fastapi, uvicorn and pydantic in the Hermes venv.

## Run

```bash
./backend/local/native/start.sh
./backend/local/native/stop.sh
```

Logs are in `$NATIVE_HOME/logs`. Nothing here sends data off the Mac.

## Deriver concurrency

`env.sh` sets `DERIVER_WORKERS=4`. The default of 1 processed about 4 units a minute and the queue kept growing. Each in-flight unit calls the chat model through 9router, so provider rate limits apply. Lower the value if 9router reports limits.

**Warning (F-13):** with 4 workers, the deriver used the ChatGPT (Codex) subscription quota faster than it resets. 9router then returned HTTP 429, and Hermes stopped answering. The deriver is stopped now. Do not restart it at 4 workers until the quota plan is decided. Start it with `start.sh` only after that.

## Honcho background model

`env.sh` routes Honcho's deriver, summaries, and dialectic calls to `Production Key/deepseek-v4-flash` through 9router (`127.0.0.1:20128`). Hermes's chat uses the same route (`~/hermes-native/data/config.yaml`), since it is the only active route in 9router. Honcho's key is read from `~/hermes-native/secrets/ninerouter.env`. The model name contains a space, so it must stay quoted in `env.sh`.

