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

# Static healthcheck binary (https://github.com/Tob1as/docker-healthcheck). The runtime image
# has no shell, wget or curl, so HEALTHCHECK runs this instead.
FROM tobi312/tools:healthcheck-1.0.0 AS healthcheck

# Chainguard's minimal nginx: non-root, no shell or package manager, listens on 8080.
FROM cgr.dev/chainguard/nginx:latest AS runtime
COPY --from=healthcheck /usr/local/bin/healthcheck /usr/local/bin/healthcheck
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist-site /usr/share/nginx/html
EXPOSE 8080
# nginx listens on IPv4 only, so use 127.0.0.1 rather than localhost (which may resolve to ::1).
# Fetching the staff list (and requiring its "groups" key) confirms the built list is served,
# not just that nginx answers.
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD ["healthcheck", "--url", "http://127.0.0.1:8080/services.json", "--expect", "\"groups\"", "--quiet"]
