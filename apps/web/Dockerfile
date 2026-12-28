# syntax=docker/dockerfile:1
# Build context: the repository root (see deploy/compose/compose.yaml).

FROM node:24-alpine AS build
RUN npm install -g pnpm@12.31.0
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/extension/package.json apps/extension/
COPY packages/client/package.json packages/client/
COPY packages/crypto/package.json packages/crypto/
COPY packages/i18n/package.json packages/i18n/
COPY packages/shared/package.json packages/shared/
COPY packages/sites/package.json packages/sites/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @jobist/web build && node apps/web/scripts/precompress.ts apps/web/dist

# Static files + reverse proxy to the API under /api/. The unprivileged image runs nginx as the `nginx` user (uid 101)
# instead of root, hence port 8080: only root can listen below 1024.
FROM nginxinc/nginx-unprivileged:1.29-alpine AS runtime
COPY apps/web/security-headers.conf apps/web/static.conf /etc/nginx/snippets/

# The site config is a template: at startup the image fills in the variables below (20-envsubst-on-templates.sh) and
# writes the result to /tmp/conf.d, writable even when the container is read-only. Only these variables are replaced.
#   API_UPSTREAM           where /api/ requests go (scheme, host, port)
#   NGINX_LOCAL_RESOLVERS  DNS servers, read from /etc/resolv.conf (15-local-resolvers.envsh)
COPY apps/web/nginx.conf /etc/nginx/templates/default.conf.template
ENV API_UPSTREAM=http://api:3000 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    NGINX_ENVSUBST_OUTPUT_DIR=/tmp/conf.d \
    NGINX_ENVSUBST_FILTER="^(API_UPSTREAM|NGINX_LOCAL_RESOLVERS)$"
# /tmp starts empty (tmpfs): create the output directory before the template step, which does not.
COPY --chmod=755 <<'EOF' /docker-entrypoint.d/05-create-conf-dir.sh
#!/bin/sh
mkdir -p /tmp/conf.d
EOF
COPY <<'EOF' /etc/nginx/conf.d/default.conf
include /tmp/conf.d/*.conf;
EOF
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
