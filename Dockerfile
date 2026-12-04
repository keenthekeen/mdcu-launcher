FROM mirror.gcr.io/node:24-alpine AS build
WORKDIR /app

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

# corepack picks the pnpm version from package.json "packageManager"
RUN corepack enable
# Copy only files needed for JS dependencies first to leverage caching
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY . .
# Builds the library (published as /mdcu-launcher.js), then the static site
RUN pnpm build

FROM mirror.gcr.io/library/nginx:alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist-site /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=60s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:80/services.json || exit 1
