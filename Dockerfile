FROM node:22.12.0-bookworm-slim AS dependencies
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

FROM dependencies AS builder
WORKDIR /src
COPY frontend ./frontend
RUN npm run build --prefix frontend

FROM node:22.12.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

RUN groupadd --system --gid 10001 transcripta \
  && useradd --system --uid 10001 --gid 10001 --home-dir /app --shell /usr/sbin/nologin transcripta

COPY --from=builder --chown=transcripta:transcripta /src/frontend/package.json /src/frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci --omit=dev
COPY --from=builder --chown=transcripta:transcripta /src/frontend/.next ./frontend/.next
COPY --from=builder --chown=transcripta:transcripta /src/frontend/next.config.ts ./frontend/next.config.ts
COPY --chown=transcripta:transcripta experiments/local-encrypted-store.mjs ./experiments/local-encrypted-store.mjs

USER transcripta
EXPOSE 3000
CMD ["npm", "run", "start", "--prefix", "/app/frontend", "--", "--hostname", "0.0.0.0", "--port", "3000"]
