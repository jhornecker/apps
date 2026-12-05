# syntax=docker/dockerfile:1
# Contexte de build : racine du projet (cadre-archi-entreprise/).
FROM node:22-alpine AS build
RUN corepack enable
# `--filter @cadre/front...` installe aussi better-sqlite3, module natif : sans binaire précompilé pour la plateforme (alpine/musl), il se compile.
RUN apk add --no-cache python3 make g++
WORKDIR /src
COPY . .
# Secret optionnel `ca` : certificat d'un proxy d'entreprise (docker build --secret id=ca,src=...).
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi \
 && if [ -n "${HTTPS_PROXY:-}" ]; then export NODE_USE_ENV_PROXY=1; fi \
 && pnpm install --frozen-lockfile --filter @cadre/front... \
 && pnpm --filter @cadre/front build

FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /src/packages/front/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", ".output/server/index.mjs"]
