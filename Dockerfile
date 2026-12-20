# Un seul fichier pour toutes les images. Chaque étape « AS nom » est une image possible.

FROM node:26.15.0-alpine AS base
WORKDIR /app

# --- Installation et compilation ---
FROM base AS build
# Les dépendances d'abord : Docker les garde en mémoire tant que ces fichiers ne changent pas.
COPY package.json package-lock.json .npmrc ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# --- API ---
FROM base AS api
ENV NODE_ENV=production
COPY package.json package-lock.json .npmrc ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# Better Auth cite Next.js comme dépendance facultative, donc npm l'installe. L'API ne s'en sert pas :
# le retirer ici divise par plus de deux la taille de l'image.
RUN npm ci --omit=dev --omit=peer -w @ycyw/api -w @ycyw/contracts --no-audit --no-fund \
  && rm -rf node_modules/next node_modules/@next node_modules/@img \
  && npm cache clean --force
COPY --from=build /app/packages/contracts/dist packages/contracts/dist
COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/drizzle apps/api/drizzle
WORKDIR /app/apps/api
USER node
CMD ["node", "dist/main.js"]

# --- Site ---
FROM base AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static apps/web/.next/static
USER node
CMD ["node", "apps/web/server.js"]

# --- Tests (outils de développement compris) ---
FROM build AS tests
CMD ["npm", "run", "test:integration"]
