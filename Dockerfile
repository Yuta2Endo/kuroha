# syntax=docker/dockerfile:1

# KUROHA container images. There is no deployment pipeline yet; these targets
# produce the three runnable artefacts described in docs/handover/DEPLOYMENT.md.
# Build from the repository root:
#   docker build --target web  -t kuroha-web  .
#   docker build --target api  -t kuroha-api  .
#   docker build --target worker -t kuroha-worker .

FROM node:26-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.16.1
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/config/package.json packages/config/
COPY packages/contracts/package.json packages/contracts/
COPY packages/ui/package.json packages/ui/
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
RUN pnpm install --frozen-lockfile

# One source stage so each target only builds the application it ships.
FROM deps AS source
COPY . .

FROM source AS web-build

# NEXT_PUBLIC_* values are compiled into the browser bundle, so they are build
# arguments rather than runtime environment variables. Use the public API URL
# that browsers will call, not the internal container address.
ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api/v1
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG NEXT_PUBLIC_DEMO_MODE=false
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_DEMO_MODE=$NEXT_PUBLIC_DEMO_MODE

# Build-only placeholders. Real values are supplied at runtime and are not
# written into the image by the application.
ENV NODE_ENV=production
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
ENV BETTER_AUTH_SECRET=build-only-secret-at-least-32-characters-long
ENV BETTER_AUTH_URL=http://localhost:3000

# Next 16.5's Turbopack build appends a hash to external package ids
# (for example `pg-ad45e98bb7b7a165`), and the deployed server cannot resolve
# that name. Strip the suffix so it requires the real package.
RUN pnpm --filter @kuroha/config --filter @kuroha/contracts build \
  && pnpm --filter @kuroha/web build \
  && find apps/web/.next -type f -name '*.js' -exec sed -i -E 's#(@node-rs/argon2|pg)-[a-f0-9]{16}#\1#g' {} +

FROM web-build AS web-bundle
RUN pnpm --filter @kuroha/web deploy --prod /out \
  && rm -rf /out/src /out/test /out/var /out/.env /out/jest.config.cjs \
  && test -d /out/.next \
  && test -f /out/node_modules/.bin/next

FROM node:26-bookworm-slim AS web
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=web-bundle /out ./
USER node
EXPOSE 3000
CMD ["./node_modules/.bin/next", "start", "-p", "3000"]

FROM source AS api-build
ENV NODE_ENV=production
RUN pnpm --filter @kuroha/config --filter @kuroha/contracts build \
  && pnpm --filter @kuroha/api build

FROM api-build AS api-bundle
RUN pnpm --filter @kuroha/api deploy --prod /out \
  && rm -rf /out/src /out/test /out/var /out/.env /out/jest.config.cjs \
  && rm -f /out/tsconfig.json /out/tsconfig.build.json /out/tsconfig.spec.json \
  && rm -f /out/tsconfig.tsbuildinfo /out/tsconfig.build.tsbuildinfo \
  && test -f /out/dist/main.js \
  && test -d /out/db/migrations \
  && test -d /out/scripts

FROM node:26-bookworm-slim AS api
ENV NODE_ENV=production
ENV PORT=3001
WORKDIR /app
COPY --from=api-bundle /out ./
RUN mkdir -p /app/var/media /app/var/backups \
  && chown -R node:node /app/var
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]

FROM source AS worker-build
ENV NODE_ENV=production
RUN pnpm --filter @kuroha/config --filter @kuroha/contracts build \
  && pnpm --filter @kuroha/worker build

FROM worker-build AS worker-bundle
RUN pnpm --filter @kuroha/worker deploy --prod /out \
  && rm -rf /out/src /out/test /out/var /out/.env \
  && test -f /out/dist/main.js

FROM node:26-bookworm-slim AS worker
ENV NODE_ENV=production
WORKDIR /app
COPY --from=worker-bundle /out ./
USER node
CMD ["node", "dist/main.js"]
