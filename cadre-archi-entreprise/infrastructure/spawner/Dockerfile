# syntax=docker/dockerfile:1
# Image du spawner (UX-E15) : cli.js compilé (esbuild), le chart Helm, et les outils qu'il appelle :
# tar, sops et age (secrets), kubectl et helm (pilote kubernetes). Sans le code source de Cadre.
# Contexte de construction : infrastructure/.
#   docker build -f spawner/Dockerfile -t cadre-spawner:local .
# Usages :
#   AWS Lambda (mode Terraform « lambda-ecs ») : commande « ecouter-lambda » (posée par Terraform), Lambda Web Adapter
#     en mode pass-through (chaque invocation = POST /events = une passe de veille), registre sur l'EFS (/mnt/cadre).
#   Kubernetes (mode Terraform « kubernetes ») : commande par défaut « veiller », avec le compte de service du spawner.

FROM node:22-bookworm-slim AS construction
WORKDIR /src
COPY spawner/package.json spawner/package-lock.json spawner/
RUN cd spawner && npm ci --no-audit --no-fund
COPY spawner/src spawner/src
RUN cd spawner && npx --yes esbuild@0.24.2 src/cli.ts --bundle --platform=node --target=node22 --format=esm \
      --banner:js='import { createRequire as __cadreRequire } from "node:module"; const require = __cadreRequire(import.meta.url);' \
      --legal-comments=none --log-level=warning --outfile=/sortie/spawner/dist/cli.js

FROM node:22-bookworm-slim AS outils
ARG TARGETARCH
ARG SOPS_VERSION=3.9.4
ARG AGE_VERSION=1.2.1
# Sommes de contrôle relevées sur les releases officielles (sops : fichier checksums de la release ; age : archive).
ARG SOPS_SHA256_amd64=5488e32bc471de7982ad895dd054bbab3ab91c417a118426134551e9626e4e85
ARG SOPS_SHA256_arm64=16564c6b181d88505d9e0dfef62771894293d85cde5884d9b1a843859eee174b
ARG AGE_SHA256_amd64=7df45a6cc87d4da11cc03a539a7470c15b1041ab2b396af088fe9990f7c79d50
ARG AGE_SHA256_arm64=57fd79a7ece5fe501f351b9dd51a82fbee1ea8db65a8839db17f5c080245e99f
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
RUN set -eu; a="${TARGETARCH:-amd64}"; \
    eval "s=\$SOPS_SHA256_$a; g=\$AGE_SHA256_$a"; \
    curl -fsSL -o /usr/local/bin/sops "https://github.com/getsops/sops/releases/download/v${SOPS_VERSION}/sops-v${SOPS_VERSION}.linux.$a"; \
    echo "$s  /usr/local/bin/sops" | sha256sum -c -; chmod 755 /usr/local/bin/sops; \
    curl -fsSL -o /tmp/age.tgz "https://github.com/FiloSottile/age/releases/download/v${AGE_VERSION}/age-v${AGE_VERSION}-linux-$a.tar.gz"; \
    echo "$g  /tmp/age.tgz" | sha256sum -c -; tar -xzf /tmp/age.tgz -C /tmp; install -m 755 /tmp/age/age /tmp/age/age-keygen /usr/local/bin/

FROM node:22-bookworm-slim
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 /lambda-adapter /opt/extensions/lambda-adapter
COPY --from=outils /usr/local/bin/sops /usr/local/bin/age /usr/local/bin/age-keygen /usr/local/bin/
COPY --from=registry.k8s.io/kubectl:v1.31.4 /bin/kubectl /usr/local/bin/kubectl
COPY --from=alpine/helm:3.16.4 /usr/bin/helm /usr/local/bin/helm
COPY --from=construction /sortie/ /opt/cadre/
# Chart par défaut cherché à ../../k8s/cadre depuis dist/cli.js.
COPY k8s/cadre /opt/cadre/k8s/cadre
# Jeux de données de démonstration (fictifs), copiés sur l'EFS à la création d'un client qui en demande un (pilote ecs).
COPY jeux-demo /opt/cadre/jeux-demo
ENV NODE_ENV=production \
    HOME=/tmp \
    CADRE_SPAWNER_RACINE=/mnt/cadre \
    AWS_LWA_PORT=8080 \
    AWS_LWA_READINESS_CHECK_PATH=/sante \
    AWS_LWA_PASS_THROUGH_PATH=/events
USER 1000:1000
ENTRYPOINT ["node", "/opt/cadre/spawner/dist/cli.js"]
CMD ["veiller"]
