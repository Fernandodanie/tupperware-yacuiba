# Prisma v4 requiere OpenSSL y las bibliotecas del sistema de Debian.
FROM node:22.16.0-bookworm-slim AS dependencias
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npx prisma generate

FROM node:22.16.0-bookworm-slim AS ejecucion
ENV NODE_ENV=production
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=dependencias /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY src ./src
COPY scripts ./scripts
COPY tests ./tests
COPY seed-images ./seed-images
COPY server.js ./server.js
RUN mkdir -p /app/uploads /app/uploads/productos /app/uploads/banner /app/uploads/sobre-nosotros \
    && chown -R node:node /app/uploads
USER node
EXPOSE 3000
CMD ["node", "scripts/start-container.js"]
