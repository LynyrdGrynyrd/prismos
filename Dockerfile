# Every stage is node:22-slim (glibc), so the @libsql native binary the build installs is the one the runner loads.
FROM node:22-slim AS deps
WORKDIR /app
# .npmrc sets legacy-peer-deps, which the lockfile needs; next build needs the devDependencies.
COPY package.json package-lock.json .npmrc ./
RUN npm ci

FROM node:22-slim AS builder
WORKDIR /app
# next build inlines NEXT_PUBLIC_* values, so the auth switch is fixed here, not at run time.
ARG NEXT_PUBLIC_AUTH_ENABLED
ENV NEXT_PUBLIC_AUTH_ENABLED=$NEXT_PUBLIC_AUTH_ENABLED
# The commit /api/health names; the build context has no .git to ask.
ARG GIT_SHA
ENV GIT_SHA=$GIT_SHA
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-slim AS runner
LABEL org.opencontainers.image.source=https://github.com/LynyrdGrynyrd/pippin org.opencontainers.image.licenses=MIT
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# Backup and restore, for whoever runs the server: docker compose exec app node team-admin.mjs
COPY --from=builder /app/scripts/team-admin.mjs ./
# A checkout made with umask 077 gives the root-owned copies mode 0600.
# Keep these files owned by root and readable by the runtime user.
RUN chmod -R a+rX public && chmod 0444 team-admin.mjs && mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
