FROM python:3.12-slim
WORKDIR /app
COPY server.py .
RUN useradd --create-home app && mkdir -p /logs && chown app /logs
USER app
EXPOSE 8080
CMD ["python", "server.py"]
