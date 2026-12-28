# syntax=docker/dockerfile:1
FROM oven/bun:1.5.0-slim AS builder
WORKDIR /app
# Node runs the package's, the demo's and the site's build tools, as on a dev host and in CI. Without
# it Bun runs them, and the declaration compile alone takes twice the memory (2.8 GB).
COPY --from=node:24-slim /usr/local/bin/node /usr/local/bin/node

# Every workspace member (packages/*, apps/*) must be present or bun re-resolves
# the tree and drifts from bun.lock — the expression app and the Astro playground are manifests only.
# basalt-ui is built from source: the site renders basalt-ui/static and the demo is the playground app.
COPY package.json bun.lock ./
COPY apps/marketing/package.json ./apps/marketing/package.json
COPY apps/playground/package.json ./apps/playground/package.json
COPY apps/expression/package.json ./apps/expression/package.json
COPY apps/playground-astro/package.json ./apps/playground-astro/package.json
COPY packages/basalt-ui/package.json ./packages/basalt-ui/package.json
# The root override that stands in for the npm CLI (package.json `overrides`).
COPY tools/npm-stub/package.json ./tools/npm-stub/package.json
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

COPY tsconfig.json tsconfig.base.json ./
COPY packages/basalt-ui ./packages/basalt-ui
RUN cd packages/basalt-ui && bun run build

# The public demo: the playground, built to be served under /demo/ (nginx.conf).
COPY apps/playground ./apps/playground
RUN cd apps/playground && NODE_ENV=production PLAYGROUND_BASE=/demo/ bun run build

# The articles read the Astro matrix's committed record (apps/marketing/src/lib/matrix.ts).
COPY docs/v3/verdicts/astro-matrix.json ./docs/v3/verdicts/astro-matrix.json
# One article quotes the scored landing round (apps/marketing/src/lib/landing-score.ts).
COPY docs/archive/landing/round-2.md ./docs/archive/landing/round-2.md
COPY apps/marketing ./apps/marketing
RUN cd apps/marketing && bun run build

FROM nginx:1.30-alpine
COPY --from=builder /app/apps/marketing/dist /usr/share/nginx/html
COPY --from=builder /app/apps/playground/dist /usr/share/nginx/html/demo
COPY apps/marketing/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
