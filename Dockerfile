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

# Chainguard's minimal nginx: non-root, no shell or package manager, listens on 8080.
# Having no shell also means no wget/curl, so the image has no HEALTHCHECK; Traefik and
# `restart: unless-stopped` cover a crashed container.
FROM cgr.dev/chainguard/nginx:latest AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist-site /usr/share/nginx/html
EXPOSE 8080
