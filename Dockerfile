FROM node:22.12.0-bookworm-slim AS dependencies
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

FROM dependencies AS builder
WORKDIR /src
COPY frontend ./frontend

# Public browser configuration must be available at Next.js build time. These
# values are addresses and network identifiers only; signing keys stay outside
# the image and are never passed as build arguments.
ARG NEXT_PUBLIC_NETWORK_MODE
ARG NEXT_PUBLIC_SUBMISSION_PREVIEW
ARG NEXT_PUBLIC_XLAYER_RPC_URL
ARG NEXT_PUBLIC_XLAYER_EXPLORER_BASE
ARG NEXT_PUBLIC_TAPEOUT_PROCESSOR
ARG NEXT_PUBLIC_TAPEOUT_CIRCUIT_ID
ARG NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS
ARG NEXT_PUBLIC_DEMO_CREDENTIAL_ID
ARG NEXT_PUBLIC_DEMO_RECIPIENT
ARG NEXT_PUBLIC_DEMO_AUTHORIZATION_ID
ARG NEXT_PUBLIC_COMPATIBLE_PROCESSOR
ARG NEXT_PUBLIC_COMPATIBLE_CIRCUIT_ID
ARG NEXT_PUBLIC_VAULT_DEPLOYMENT_BLOCK
ARG NEXT_PUBLIC_DELIVERY_FEE_WEI
ENV NEXT_PUBLIC_NETWORK_MODE=$NEXT_PUBLIC_NETWORK_MODE \
    NEXT_PUBLIC_SUBMISSION_PREVIEW=$NEXT_PUBLIC_SUBMISSION_PREVIEW \
    NEXT_PUBLIC_XLAYER_RPC_URL=$NEXT_PUBLIC_XLAYER_RPC_URL \
    NEXT_PUBLIC_XLAYER_EXPLORER_BASE=$NEXT_PUBLIC_XLAYER_EXPLORER_BASE \
    NEXT_PUBLIC_TAPEOUT_PROCESSOR=$NEXT_PUBLIC_TAPEOUT_PROCESSOR \
    NEXT_PUBLIC_TAPEOUT_CIRCUIT_ID=$NEXT_PUBLIC_TAPEOUT_CIRCUIT_ID \
    NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS=$NEXT_PUBLIC_CREDENTIAL_VAULT_ADDRESS \
    NEXT_PUBLIC_DEMO_CREDENTIAL_ID=$NEXT_PUBLIC_DEMO_CREDENTIAL_ID \
    NEXT_PUBLIC_DEMO_RECIPIENT=$NEXT_PUBLIC_DEMO_RECIPIENT \
    NEXT_PUBLIC_DEMO_AUTHORIZATION_ID=$NEXT_PUBLIC_DEMO_AUTHORIZATION_ID \
    NEXT_PUBLIC_COMPATIBLE_PROCESSOR=$NEXT_PUBLIC_COMPATIBLE_PROCESSOR \
    NEXT_PUBLIC_COMPATIBLE_CIRCUIT_ID=$NEXT_PUBLIC_COMPATIBLE_CIRCUIT_ID \
    NEXT_PUBLIC_VAULT_DEPLOYMENT_BLOCK=$NEXT_PUBLIC_VAULT_DEPLOYMENT_BLOCK \
    NEXT_PUBLIC_DELIVERY_FEE_WEI=$NEXT_PUBLIC_DELIVERY_FEE_WEI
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
