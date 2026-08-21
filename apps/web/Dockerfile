# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build stage: install the full npm workspace and build the Next.js app
# with `output: standalone` so the runtime image only carries what it needs.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
# The Next.js server proxies /api/* to this origin at build time; inside the
# Compose network the API is reachable as `http://api:4000`.
ARG API_URL=http://api:4000
ENV API_URL=${API_URL}
COPY package.json package-lock.json ./
COPY apps apps
COPY packages packages
RUN npm ci
RUN npm run build -w @sep/web

# ---------------------------------------------------------------------------
# Runtime stage: run the standalone Next.js server as a non-root user.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
