# Korzeń web — Angular SSR (Node). Proxies /api to API_INTERNAL_URL.
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter "@korzen/web..." --filter korzen --ignore-scripts \
 && pnpm --filter @korzen/web build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=4000
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /repo/apps/web/dist/web ./dist/web
# The SSR server bundle includes its dependencies � no node_modules needed at runtime.
USER app
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:4000/robots.txt || exit 1
CMD ["node", "dist/web/server/server.mjs"]
