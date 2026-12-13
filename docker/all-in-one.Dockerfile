# Korzeń web + api in one container, for hosts with a single free service (Render free plan).
# Only PORT (web) is public; the API is reached through the web proxy on localhost.
FROM node:24-alpine AS source
WORKDIR /repo
RUN corepack enable
COPY . .

FROM source AS web
RUN pnpm install --frozen-lockfile --filter "@korzen/web..." --filter korzen --ignore-scripts \
 && pnpm --filter @korzen/web build

FROM source AS api
RUN pnpm install --frozen-lockfile --filter "@korzen/api..." --filter korzen \
 && pnpm exec prisma generate \
 && pnpm --filter @korzen/api build

FROM node:24-alpine AS runtime
WORKDIR /repo
ENV NODE_ENV=production TZ=Europe/Warsaw PORT=4000 API_PORT=3000
RUN addgroup -S app && adduser -S app -G app
COPY --from=api /repo/package.json /repo/pnpm-workspace.yaml /repo/pnpm-lock.yaml /repo/prisma.config.ts ./
COPY --from=api /repo/prisma ./prisma
COPY --from=api /repo/node_modules ./node_modules
COPY --from=api /repo/apps/api/package.json ./apps/api/package.json
COPY --from=api /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=api /repo/apps/api/dist ./apps/api/dist
COPY --from=api /repo/apps/api/assets ./apps/api/assets
COPY --from=web /repo/apps/web/dist/web ./apps/web/dist/web
COPY docker/all-in-one.mjs ./docker/all-in-one.mjs
USER app
EXPOSE 4000
CMD ["node", "docker/all-in-one.mjs"]
