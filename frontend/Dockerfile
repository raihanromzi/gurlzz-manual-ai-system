# Development harness for the Hermes dashboard skeleton.
# Synthetic data only. No real exports, diary entries, photos, or secrets belong in this image.
# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NODE_ENV=development

# Install exact dependencies from the lockfile.
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# Run every configured check. Build fails the image if any check fails.
FROM deps AS verify
COPY . .
RUN npm run verify

# Runtime image: production build served by adapter-node, as a non-root user.
FROM base AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=verify /app/build ./build
COPY --from=verify /app/package.json ./package.json
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
USER node
EXPOSE 3000
CMD ["node", "build"]
