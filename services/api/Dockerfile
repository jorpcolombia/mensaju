# Built from the repo root: the API serves the Next.js app and uses the workspace packages.
FROM node:22-slim AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

# Every package of the lockfile into pnpm's store. Only the lockfile, the workspace
# settings (overrides) and the root manifest (pnpm's version) go in, so this layer is
# reused until the dependencies change, whatever else a commit touches.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

FROM deps AS build
COPY . .
RUN pnpm install --offline --frozen-lockfile
# Next.js writes NEXT_PUBLIC_* values into the pages when it builds, so they are needed here.
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
# Public origin of the site, baked into the link-preview image URLs.
ARG WEB_BASE_URL
ENV WEB_BASE_URL=$WEB_BASE_URL
ENV NODE_ENV=production
RUN pnpm --filter "@messages/api..." build
# Leave only the production dependencies for the runtime image: `install --prod` unlinks
# the dev ones and `prune` deletes them from the store (CI=true: pnpm may not stop to
# ask before it rebuilds node_modules). Next's build cache isn't needed either.
RUN CI=true pnpm install --offline --frozen-lockfile --prod \
  && CI=true pnpm prune --prod \
  && rm -rf apps/web/.next/cache

# What the monolith reads at runtime, in the same layout as the repo:
# services/api/dist/server.js finds the web app at ../../../apps/web.
FROM node:22-slim AS runner
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/packages/shared-types/package.json packages/shared-types/
COPY --from=build --chown=node:node /app/packages/shared-types/dist packages/shared-types/dist
COPY --from=build --chown=node:node /app/packages/db/package.json packages/db/
COPY --from=build --chown=node:node /app/packages/db/dist packages/db/dist
COPY --from=build --chown=node:node /app/packages/db/node_modules packages/db/node_modules
COPY --from=build --chown=node:node /app/apps/web/package.json /app/apps/web/next.config.mjs apps/web/
COPY --from=build --chown=node:node /app/apps/web/node_modules apps/web/node_modules
COPY --from=build --chown=node:node /app/apps/web/public apps/web/public
# Next.js also writes here at runtime (its cache), hence the owner.
COPY --from=build --chown=node:node /app/apps/web/.next apps/web/.next
COPY --from=build --chown=node:node /app/services/api/package.json services/api/
COPY --from=build --chown=node:node /app/services/api/dist services/api/dist
COPY --from=build --chown=node:node /app/services/api/node_modules services/api/node_modules
USER node
EXPOSE 3000
# Railway checks /health itself (railway.json); this is for docker run / compose.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# Node itself, without pnpm in between, so that it receives the signal to stop.
CMD ["node", "services/api/dist/server.js"]
