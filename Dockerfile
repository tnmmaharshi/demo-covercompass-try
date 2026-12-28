# Stage 4: Build once, run as non-root with hardened static server.
FROM node:22-alpine3.25 AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# Official unprivileged nginx image (migrated from archived nginxinc/nginx-unprivileged).
# Upgrade Alpine packages during build so Trivy sees patched OS libraries, then drop back to UID 101.
FROM nginx/nginx-unprivileged:stable-alpine3.24 AS runtime
USER 0
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

USER 101
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
