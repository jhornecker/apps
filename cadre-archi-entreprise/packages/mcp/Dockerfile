# syntax=docker/dockerfile:1
# Contexte de build : racine du projet (cadre-archi-entreprise/).
FROM node:22-alpine AS build
RUN corepack enable
# better-sqlite3 est un module natif : pnpm lance son `node-gyp rebuild` à l'installation (python3, make et g++ requis), comme pour l'API.
RUN apk add --no-cache python3 make g++
WORKDIR /src
COPY . .
# Secret optionnel `ca` : certificat d'un proxy d'entreprise (docker build --secret id=ca,src=...).
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi \
 && if [ -n "${HTTPS_PROXY:-}" ]; then export NODE_USE_ENV_PROXY=1; fi \
 && pnpm install --frozen-lockfile --filter @cadre/mcp... \
 && pnpm --filter @cadre/mcp build

FROM node:22-alpine
ENV NODE_ENV=production CADRE_MCP_HOTE=0.0.0.0 CADRE_MCP_PORT=4100 CADRE_REFERENTIEL=/data/referentiel CADRE_MCP_INDEX=/tmp/index-mcp/index.db
WORKDIR /app
COPY --from=build /src/packages/mcp/dist/main.mjs ./main.mjs
# better-sqlite3 n'est pas empaqueté (binaire natif, préconstruit dans le paquet) : même version que le lockfile.
COPY --from=build /src/node_modules/.pnpm/better-sqlite3@13.2.0/node_modules/better-sqlite3 ./node_modules/better-sqlite3
USER node
EXPOSE 4100
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4100/sante').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "main.mjs"]
