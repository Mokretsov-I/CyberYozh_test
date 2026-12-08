# syntax=docker/dockerfile:1.7
# Multi-stage build for a Next.js standalone server (ADR-0009).

ARG NODE_VERSION=24

# ---- deps: install exact dependencies from the lockfile ----------------------
FROM node:${NODE_VERSION}-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

# ---- builder: compile the app ------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS builder
WORKDIR /app

# The build prerenders posts 1–12, so it needs the upstream API (network access).
ARG JSONPLACEHOLDER_API_URL=https://jsonplaceholder.typicode.com
ARG SITE_URL=http://localhost:3000
ENV JSONPLACEHOLDER_API_URL=${JSONPLACEHOLDER_API_URL} \
    SITE_URL=${SITE_URL} \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN --mount=type=cache,target=/app/.next/cache \
    npm run build

# ---- runner: minimal runtime image -------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runner
WORKDIR /app

ARG JSONPLACEHOLDER_API_URL=https://jsonplaceholder.typicode.com
ARG SITE_URL=http://localhost:3000
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    JSONPLACEHOLDER_API_URL=${JSONPLACEHOLDER_API_URL} \
    SITE_URL=${SITE_URL}

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nextjs

# Standalone output contains server.js and only the traced runtime dependencies.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
