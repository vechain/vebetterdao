# syntax=docker/dockerfile:1.4
# Build stage
FROM node:22@sha256:7725a5c2c83eed1d36258c66efae14b1ceccd021db9ed1d9559d3335ed3d68ed AS builder

WORKDIR /app

# Install build dependencies for native modules
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

# ============================================================================
# LAYER 1: Dependencies (cached unless package.json files change)
# ============================================================================

# Copy root dependency files
COPY package.json yarn.lock turbo.json ./

# Copy only package.json files from workspaces (not source code)
# This ensures yarn install is cached unless dependencies change
COPY packages/config/package.json ./packages/config/
COPY packages/constants/package.json ./packages/constants/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/lambda/package.json ./packages/lambda/
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/utils/package.json ./packages/utils/
COPY apps/frontend/package.json ./apps/frontend/

# Install dependencies with yarn cache mount
# Note: Project uses Yarn 1 (Classic) which caches at /usr/local/share/.cache/yarn
RUN --mount=type=cache,target=/usr/local/share/.cache/yarn \
    yarn install --frozen-lockfile

# ============================================================================
# LAYER 2: Source code and build
# ============================================================================

# Copy source code BEFORE setting volatile ARGs to maximize cache hits
COPY packages ./packages
COPY apps ./apps

# NEXT_PUBLIC_* values are injected at runtime via window.__ENV__ (see apps/frontend/src/app/layout.tsx),
# so we no longer need per-env build args. One image ships to every environment.
ARG NODE_OPTIONS
ENV NODE_OPTIONS=${NODE_OPTIONS}

# Deprecated contract versions are only needed by upgrade tests; skip them here
# (see SKIP_DEPRECATED_CONTRACTS in packages/contracts/hardhat.config.ts)
ENV SKIP_DEPRECATED_CONTRACTS=1

# Build the application with persistent caches:
# - Hardhat cache: Persists Solidity compiler downloads (no more "Downloading compiler 0.8.20")
# - Turbo cache: Persists turbo build cache across builds
# - Next.js cache: Persists Next.js build cache
RUN --mount=type=cache,target=/app/packages/contracts/cache,id=hardhat-cache \
    --mount=type=cache,target=/app/node_modules/.cache/turbo,id=turbo-cache \
    --mount=type=cache,target=/app/apps/frontend/.next/cache,id=nextjs-cache \
    yarn build

# ============================================================================
# Production stage (minimal image)
# ============================================================================
FROM node:22-slim@sha256:e9f565d32859f0cbfb52125eafe8be39390f24dac302dc3cdf566e8ba3ab21ee

# Next.js standalone runs `node server.js`; npm/npx/corepack aren't invoked
# at runtime. Removing them drops the bundled-npm CVE surface (tar,
# brace-expansion, picomatch, sigstore, ...).
RUN rm -rf /usr/local/lib/node_modules/npm \
    /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn-*

# Upstream slim image lags Debian security fixes; patch flagged packages
# until a rebuilt digest ships them (pam deb12u3, libzstd1 deb12u1, zlib1g deb12u1,
# util-linux deb12u4 for CVE-2026-53613, glibc deb12u15 for CVE-2026-136270,
# shadow 4.13.1 deb12u1 for CVE-2026-150246).
RUN apt-get update \
  && apt-get install -y --no-install-recommends --only-upgrade \
    libpam0g libpam-modules libpam-modules-bin libpam-runtime libzstd1 zlib1g \
    bsdutils libblkid1 libmount1 libsmartcols1 libuuid1 mount util-linux util-linux-extra \
    libc6 libc-bin \
    login passwd \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# standalone omits static/ and public/ — copy them separately
COPY --from=builder /app/apps/frontend/.next/standalone ./
COPY --from=builder /app/apps/frontend/.next/static ./apps/frontend/.next/static
COPY --from=builder /app/apps/frontend/public ./apps/frontend/public

EXPOSE 3000

# App Runner injects HOSTNAME at runtime; force it here so server.js binds to 0.0.0.0
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 exec node apps/frontend/server.js"]
