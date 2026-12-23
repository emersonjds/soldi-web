# syntax=docker/dockerfile:1
# D64: soldi-web as its own service. Caddy serves the export and proxies /api to SOLDI_API_UPSTREAM (no default).
# No BuildKit cache mounts: Railway's builder rejects cache ids without its service prefix.

FROM node:26-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS web
WORKDIR /web
# Node 26 images ship without corepack; pnpm switches itself to package.json's `packageManager`.
RUN npm install -g pnpm@11.22.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . ./
# Railway passes service variables as build args; the static export inlines it.
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
RUN pnpm build && node scripts/csp-hashes.mjs out > csp.caddy

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
COPY --from=web /web/out /srv
COPY --from=web /web/csp.caddy /etc/caddy/csp.caddy
COPY Caddyfile /etc/caddy/Caddyfile
ENV PORT=8080 XDG_DATA_HOME=/tmp/caddy XDG_CONFIG_HOME=/tmp/caddy
USER nobody
EXPOSE 8080
