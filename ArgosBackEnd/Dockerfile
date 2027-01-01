FROM oven/bun:1.5.0-alpine AS bun

FROM node:20-alpine AS tooling
WORKDIR /app
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

FROM tooling AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3001
CMD ["node", "server.js"]
