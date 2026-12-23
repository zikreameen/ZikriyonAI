# ZikriyonAI — production image
FROM node:20-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev=false

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# prisma generate needs a DATABASE_URL at build time; the real one is injected at runtime.
ENV DATABASE_URL="postgresql://user:password@localhost:5432/zikriyonai"
RUN npx prisma generate && npm run build

FROM base AS runner
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.mjs ./next.config.mjs
EXPOSE 3000
# Create the schema and owner account on first boot, then start.
CMD ["sh", "-c", "npx prisma db push --skip-generate && node prisma/seed.mjs && npm run start"]
