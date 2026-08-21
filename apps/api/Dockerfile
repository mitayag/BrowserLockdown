# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build stage: install the full npm workspace, generate the Prisma client,
# build shared packages, then compile the API.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
COPY apps apps
COPY packages packages
RUN npm ci
RUN npm run build:packages
RUN npm run prisma:generate -w @sep/api
RUN npm run build -w @sep/api

# ---------------------------------------------------------------------------
# Runtime stage: minimal production image running as a non-root user.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/dist ./dist
COPY --from=build /app/apps/api/prisma ./prisma
COPY --from=build /app/packages ./packages
COPY --from=build /app/package.json ./package.json
RUN chown -R node:node /app
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
