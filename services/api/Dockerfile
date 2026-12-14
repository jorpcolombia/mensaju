# Built from the repo root: the API serves the Next.js app and uses the workspace packages.
FROM node:22-slim AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
# Next.js writes NEXT_PUBLIC_* values into the pages when it builds, so they are needed here.
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
# Public origin of the site, baked into the link-preview image URLs.
ARG WEB_BASE_URL
ENV WEB_BASE_URL=$WEB_BASE_URL
ENV NODE_ENV=production
RUN pnpm --filter "@messages/api..." build

FROM base AS runner
ENV NODE_ENV=production
COPY --from=build /app .
EXPOSE 3000
# Node itself, without pnpm in between, so that it receives the signal to stop.
CMD ["node", "services/api/dist/server.js"]
