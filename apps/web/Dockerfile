# syntax=docker/dockerfile:1
# Build context: the repository root (see deploy/compose/compose.yaml).

FROM node:24-alpine AS build
RUN npm install -g pnpm@12.6.0
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/extension/package.json apps/extension/
COPY packages/crypto/package.json packages/crypto/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @jobist/web build && node apps/web/scripts/precompress.ts apps/web/dist

# Static files + reverse proxy to the API under /api/. The unprivileged image runs nginx as the `nginx` user (uid 101)
# instead of root, hence port 8080: only root can listen below 1024.
FROM nginxinc/nginx-unprivileged:1.29-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/web/security-headers.conf apps/web/static.conf /etc/nginx/snippets/
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
