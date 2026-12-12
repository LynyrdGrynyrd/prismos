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
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# register() (instrumentation.ts) migrates from ./drizzle before the server answers.
COPY --from=builder /app/drizzle ./drizzle
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
