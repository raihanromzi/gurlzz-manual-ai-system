# Local, Mac-only Honcho environment. Synthetic values only; nothing leaves localhost.
export DB_CONNECTION_URI=postgresql+psycopg://postgres:postgres@127.0.0.1:5432/postgres
export CACHE_URL=redis://127.0.0.1:6379/0?suppress=true
export CACHE_ENABLED=true
export LLM_OPENAI_API_KEY=local-model-key-not-real
export HERMES_API_KEY=local-hermes-key-not-real
export DERIVER_REPRESENTATION_BATCH_MAX_AGE_SECONDS=0
export DERIVER_REPRESENTATION_BATCH_WORK_UNIT_TARGET_TOKENS=0
# Deriver workers: 1 was the default and left the queue growing. 4 runs four units at once (9router rate limits apply).
export DERIVER_WORKERS=4
for M in DERIVER SUMMARY DREAM_DEDUCTION DREAM_INDUCTION; do
  export ${M}_MODEL_CONFIG__TRANSPORT=openai
  export ${M}_MODEL_CONFIG__MODEL=cx/gpt-5.6-terra
  export ${M}_MODEL_CONFIG__OVERRIDES__BASE_URL=http://127.0.0.1:8642/v1
  export ${M}_MODEL_CONFIG__OVERRIDES__API_KEY_ENV=HERMES_API_KEY
done
export DERIVER_MODEL_CONFIG__STRUCTURED_OUTPUT_MODE=json_object
export EMBEDDING_MODEL_CONFIG__TRANSPORT=openai
export EMBEDDING_MODEL_CONFIG__MODEL=all-MiniLM-L6-v2
export EMBEDDING_MODEL_CONFIG__OVERRIDES__BASE_URL=http://127.0.0.1:8080/v1
export EMBEDDING_VECTOR_DIMENSIONS=384
for L in minimal low medium high max; do
  export DIALECTIC_LEVELS__${L}__MODEL_CONFIG__TRANSPORT=openai
  export DIALECTIC_LEVELS__${L}__MODEL_CONFIG__MODEL=cx/gpt-5.6-terra
  export DIALECTIC_LEVELS__${L}__MODEL_CONFIG__OVERRIDES__BASE_URL=http://127.0.0.1:8642/v1
  export DIALECTIC_LEVELS__${L}__MODEL_CONFIG__OVERRIDES__API_KEY_ENV=HERMES_API_KEY
done
