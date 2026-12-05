# Hermes with the honcho-ai client that the Honcho memory plugin imports.
# The Hermes launcher clears PYTHONPATH, so the wheel goes into the venv's site-packages.
# The wheel is pinned by SHA-256 (PyPI honcho-ai 2.11.0) and is git-ignored.
FROM nousresearch/hermes-agent:latest
COPY deps/honcho_ai-2.11.0-py3-none-any.whl /tmp/honcho_ai.whl
RUN echo "4f28c1cf3f1e8f9119e60ba29b561b8f41f58e48c96a956d25d26fb9d0199f0e  /tmp/honcho_ai.whl" | sha256sum -c - \
 && /opt/hermes/.venv/bin/python -m zipfile -e /tmp/honcho_ai.whl /opt/hermes/.venv/lib/python3.14/site-packages \
 && rm -f /tmp/honcho_ai.whl \
 && /opt/hermes/.venv/bin/python -c "from honcho import Honcho; print('honcho import ok')"
