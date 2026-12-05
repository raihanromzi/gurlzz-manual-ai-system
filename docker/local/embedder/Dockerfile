# Base is the Honcho API image: it already provides numpy, fastapi and uvicorn,
# so this service downloads no extra packages. Build it first: docker compose build api
FROM local-api:latest
WORKDIR /srv/embedder
COPY server.py .
ENV EMBED_MODEL_DIR=/models/all-MiniLM-L6-v2 \
    EMBED_MODEL_NAME=all-MiniLM-L6-v2
EXPOSE 8080
CMD ["/app/.venv/bin/python", "-m", "uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8080"]
