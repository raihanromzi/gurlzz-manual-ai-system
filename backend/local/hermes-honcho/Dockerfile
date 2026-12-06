# Hermes with the Honcho memory plugin, built from the pinned source plus the F-8 patch.
#
# - honcho-ai 2.11.0 (PyPI wheel, SHA-256 checked) goes into the venv, because the
#   Hermes launcher clears PYTHONPATH.
# - The plugin is staged at /opt/honcho-seed/hermes_plugin_honcho. The plugin-init service
#   in docker-compose.yml copies it into the Hermes volume before Hermes starts.
# deps/ holds third-party downloads and is git-ignored.
FROM nousresearch/hermes-agent:latest
COPY deps/honcho_ai-2.11.0-py3-none-any.whl /tmp/honcho_ai.whl
RUN echo "4f28c1cf3f1e8f9119e60ba29b561b8f41f58e48c96a956d25d26fb9d0199f0e  /tmp/honcho_ai.whl" | sha256sum -c - \
 && /opt/hermes/.venv/bin/python -m zipfile -e /tmp/honcho_ai.whl /opt/hermes/.venv/lib/python3.14/site-packages \
 && rm -f /tmp/honcho_ai.whl \
 && /opt/hermes/.venv/bin/python -c "from honcho import Honcho; print('honcho import ok')"
# The plugin is the pinned commit with the F-8 patch applied. deps/patched was made by
# applying patches/honcho-plugin-f8-batching.patch to the pinned tree; the SHA-256 of
# session.py pins the result, so the build fails if the copy changes.
COPY deps/patched/hermes-plugin-honcho /opt/honcho-seed/hermes_plugin_honcho
RUN echo "0d793b1c5f62289865fc8c135651e0ce60c892a56e9fe32be79399a636b42a92  /opt/honcho-seed/hermes_plugin_honcho/session.py" | sha256sum -c - \
 && grep -q "_HONCHO_MESSAGE_BATCH = 100" /opt/honcho-seed/hermes_plugin_honcho/session.py
