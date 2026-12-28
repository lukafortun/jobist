# syntax=docker/dockerfile:1
# Build context: the repository root (see deploy/compose/compose.yaml).

FROM node:24-alpine AS base
RUN npm install -g pnpm@12.31.0
WORKDIR /repo
# Every workspace manifest is needed for `pnpm install --frozen-lockfile`.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/extension/package.json apps/extension/
COPY packages/client/package.json packages/client/
COPY packages/crypto/package.json packages/crypto/
COPY packages/i18n/package.json packages/i18n/
COPY packages/shared/package.json packages/shared/
COPY packages/sites/package.json packages/sites/

# Full install + build. Also used by the `migrate` target (drizzle-kit is a devDependency).
FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @jobist/api build

# One-shot job: applies the Drizzle migrations, then exits. drizzle-kit is run directly, not through `pnpm exec`: pnpm
# would first check the installed dependencies and try to reinstall them, which fails on a read-only filesystem.
FROM build AS migrate
WORKDIR /repo/apps/api
CMD ["node_modules/.bin/drizzle-kit", "migrate"]

# Production dependencies of the API only.
FROM base AS deps
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter @jobist/api

FROM node:24-alpine AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=deps /repo /repo
COPY --from=build /repo/apps/api/dist /repo/apps/api/dist
WORKDIR /repo/apps/api
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/index.js"]
