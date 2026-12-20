# syntax=docker/dockerfile:1
# Backend (NestJS). Build-Kontext ist das Repo-Wurzelverzeichnis:
#   docker build -f apps/api/Dockerfile .

FROM node:24-alpine AS base
WORKDIR /app

# --- Abhängigkeiten (gecacht, solange sich keine package.json ändert) ---
FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund

# --- Build ---
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @gepurzel/shared && npm run build -w @gepurzel/api

# --- Laufzeit-Image: nur Produktionsabhängigkeiten ---
FROM base AS runtime
ENV NODE_ENV=production
ARG APP_VERSION=unknown
ENV APP_VERSION=${APP_VERSION}

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
COPY --chmod=755 apps/api/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

WORKDIR /app/apps/api
USER node
EXPOSE 3000

# Readiness inkl. Datenbank. Coolify schaltet erst auf den neuen Container um, wenn er "healthy" ist.
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["docker-entrypoint.sh"]
