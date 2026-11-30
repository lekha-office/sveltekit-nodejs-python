FROM node:22-bookworm-slim AS base

RUN apt-get -yqq update && \
  apt-get install -yq --no-install-recommends dumb-init ca-certificates && \
  rm -rf /var/lib/apt/lists/*

# ── Stage 1: Build ────────────────────────────────────────────────────
FROM base AS build

RUN apt-get -yqq update && \
  apt-get install -yq --no-install-recommends build-essential python3 && \
  rm -rf /var/lib/apt/lists/*

WORKDIR /tmp/app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-lib/package.json ./packages/shared-lib/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/

RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .

RUN npm run build
RUN npm prune --omit=dev

RUN mkdir -p /var/app/.data/db \
  /var/app/packages/shared-lib \
  /var/app/packages/server \
  /var/app/packages/client && \
  cp -a /tmp/app/package.json /var/app/package.json && \
  cp -a /tmp/app/package-lock.json /var/app/package-lock.json && \
  cp -ar /tmp/app/node_modules /var/app/node_modules && \
  cp -a /tmp/app/packages/shared-lib/package.json /var/app/packages/shared-lib/package.json && \
  cp -ar /tmp/app/packages/shared-lib/dist /var/app/packages/shared-lib/dist && \
  cp -a /tmp/app/packages/server/package.json /var/app/packages/server/package.json && \
  cp -ar /tmp/app/packages/server/dist /var/app/packages/server/dist && \
  cp -a /tmp/app/packages/client/package.json /var/app/packages/client/package.json && \
  cp -ar /tmp/app/packages/client/build /var/app/packages/client/build

# ── Stage 2: Release ──────────────────────────────────────────────────
FROM base AS release

COPY --from=build --chown=www-data:www-data /var/app /var/app

WORKDIR /var/app
USER www-data:www-data

ENV NODE_ENV=production
ENV APP_ENV=production
ENV HOST=0.0.0.0
ENV PORT=5181
ENV DATA_DIR=/var/app/.data
ENV CLIENT_DIR=/var/app/packages/client/build

EXPOSE 5181
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "packages/server/dist/server.js"]
