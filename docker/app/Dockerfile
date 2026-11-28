FROM node:27.0.0-alpha.0.2.0-trixie-slim
RUN corepack enable && corepack prepare pnpm@10.19.0 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install && sha256sum package.json pnpm-lock.yaml > node_modules/.deps-hash
COPY . .
EXPOSE 5173
CMD ["/bin/sh", "-c", "if [ ! -f node_modules/.modules.yaml ] || ! sha256sum -c node_modules/.deps-hash >/dev/null 2>&1; then pnpm install && sha256sum package.json pnpm-lock.yaml > node_modules/.deps-hash || exit 1; fi; exec pnpm dev --host 0.0.0.0 --port 5173"]