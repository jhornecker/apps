# syntax=docker/dockerfile:1
# Image du hub (UX-E15) : un seul fichier JavaScript (esbuild), sans le code source.
# Contexte de construction : infrastructure/ (le hub réutilise le code du spawner par chemin relatif).
#   docker build -f hub/Dockerfile -t cadre-hub:local .
# La même image sert partout : VM, Kubernetes, et AWS Lambda grâce au Lambda Web Adapter (extension inerte hors Lambda).
# En Lambda : CADRE_HUB_PORT=8080 (défaut de l'image), secrets lus au démarrage (CADRE_SECRETS_ARN), registre sur l'EFS.

FROM node:22-bookworm-slim AS construction
WORKDIR /src
COPY spawner/package.json spawner/package-lock.json spawner/
COPY hub/package.json hub/package-lock.json hub/
RUN cd spawner && npm ci --no-audit --no-fund && cd ../hub && npm ci --no-audit --no-fund
COPY spawner/src spawner/src
COPY hub/src hub/src
COPY hub/scripts hub/scripts
# Les dépendances CommonJS (fastify, pino…) appellent require() : on le recrée dans la sortie ESM.
RUN cd hub && npx --yes esbuild@0.24.2 src/serveur.ts --bundle --platform=node --target=node22 --format=esm \
      --banner:js='import { createRequire as __cadreRequire } from "node:module"; const require = __cadreRequire(import.meta.url);' \
      --legal-comments=none --log-level=warning --outfile=/sortie/cadre-hub.mjs \
 && npx --yes esbuild@0.24.2 scripts/diagnostic-annuaire.ts --bundle --platform=node --target=node22 --format=esm \
      --banner:js='import { createRequire as __cadreRequire } from "node:module"; const require = __cadreRequire(import.meta.url);' \
      --legal-comments=none --log-level=warning --outfile=/sortie/cadre-hub-diagnostic.mjs

FROM node:22-bookworm-slim
# Lambda Web Adapter : relaie les invocations Lambda vers le serveur HTTP du hub (127.0.0.1:8080).
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 /lambda-adapter /opt/extensions/lambda-adapter
COPY --from=construction /sortie/ /opt/cadre/hub/
ENV NODE_ENV=production \
    CADRE_HUB_PORT=8080 \
    AWS_LWA_PORT=8080 \
    AWS_LWA_READINESS_CHECK_PATH=/sante
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.CADRE_HUB_PORT||8080)+'/sante').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["node", "/opt/cadre/hub/cadre-hub.mjs"]
