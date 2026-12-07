# Korzeń API — Express 5 bundled with esbuild; Prisma migrations run on start.
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter "@korzen/api..." --filter korzen \
 && pnpm exec prisma generate \
 && pnpm --filter @korzen/api build

FROM node:24-alpine AS runtime
WORKDIR /repo
ENV NODE_ENV=production TZ=Europe/Warsaw
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /repo/package.json /repo/pnpm-workspace.yaml /repo/pnpm-lock.yaml /repo/prisma.config.ts ./
COPY --from=build /repo/prisma ./prisma
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/apps/api/package.json ./apps/api/package.json
COPY --from=build /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /repo/apps/api/dist ./apps/api/dist
COPY --from=build /repo/apps/api/assets ./apps/api/assets
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:3000/api/v1/health || exit 1
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && node apps/api/dist/main.js"]
