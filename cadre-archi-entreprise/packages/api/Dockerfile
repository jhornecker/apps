# syntax=docker/dockerfile:1
# Contexte de build : racine du projet (cadre-archi-entreprise/).
FROM node:22-alpine AS build
RUN corepack enable
# better-sqlite3 est un module natif : pnpm lance son `node-gyp rebuild` à l'installation (python3, make et g++ requis) ; le module
# livre ses binaires précompilés (`prebuilds/`, dont alpine/musl) et ne dépend plus d'aucun paquet à l'exécution.
RUN apk add --no-cache python3 make g++
WORKDIR /src
COPY . .
# Secret optionnel `ca` : certificat d'un proxy d'entreprise (docker build --secret id=ca,src=...).
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi \
 && if [ -n "${HTTPS_PROXY:-}" ]; then export NODE_USE_ENV_PROXY=1; fi \
 && pnpm install --frozen-lockfile --filter @cadre/api... \
 && pnpm --filter @cadre/api build \
 && mkdir -p /out/node_modules \
 && cp -rL packages/adaptateurs/sqlite/node_modules/better-sqlite3 /out/node_modules/ \
 && rm -rf /out/node_modules/better-sqlite3/deps /out/node_modules/better-sqlite3/src

FROM node:22-alpine
ENV NODE_ENV=production CADRE_API_HOTE=0.0.0.0 CADRE_API_PORT=4000 CADRE_REFERENTIEL=/data/referentiel
WORKDIR /app
COPY --from=build /src/packages/api/dist/main.mjs ./main.mjs
COPY --from=build /out/node_modules ./node_modules
RUN mkdir -p /data/referentiel /data/traces /data/conversations \
 && chown node:node /data/referentiel /data/traces /data/conversations
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4000/sante').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "main.mjs"]
