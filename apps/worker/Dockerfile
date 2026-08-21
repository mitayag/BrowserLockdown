# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build stage: install the full npm workspace and build the worker.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps apps
COPY packages packages
RUN npm ci
RUN npm run build:packages
RUN npm run build -w @sep/worker

# ---------------------------------------------------------------------------
# Runtime stage: run the BullMQ worker as a non-root user.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/worker/dist ./dist
COPY --from=build /app/packages ./packages
RUN chown -R node:node /app
USER node
CMD ["node", "dist/index.js"]
