# Korzeń CMS — Strapi v5 (own package-lock, outside the pnpm workspace).
FROM node:24-alpine AS build
WORKDIR /cms
RUN apk add --no-cache python3 make g++ vips-dev
COPY apps/cms/package.json apps/cms/package-lock.json ./
RUN npm ci
COPY apps/cms/ ./
ENV NODE_ENV=production
RUN npx strapi build

FROM node:24-alpine AS runtime
WORKDIR /cms
RUN apk add --no-cache vips
ENV NODE_ENV=production
COPY --from=build /cms ./
EXPOSE 1337
CMD ["npx", "strapi", "start"]
