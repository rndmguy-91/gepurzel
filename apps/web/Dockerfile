# syntax=docker/dockerfile:1
# Frontend (React-PWA), ausgeliefert von nginx. nginx leitet /api an das Backend weiter,
# dadurch laufen App und API unter einer Domain (keine CORS-Freigaben, Cookies bleiben first-party).
# Build-Kontext ist das Repo-Wurzelverzeichnis:
#   docker build -f apps/web/Dockerfile .

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN npm run build -w @gepurzel/shared && npm run build -w @gepurzel/web

FROM nginx:1.29-alpine AS runtime
# Ziel für /api – im Compose-Netz heißt der Backend-Service "api"
ENV API_UPSTREAM=http://api:3000
COPY apps/web/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY apps/web/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
