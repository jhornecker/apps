# Déploiement multi-client de Cadre

Ce dossier contient tout ce qui sert à déployer Cadre **pour plusieurs clients sur une même VM** : une stack Docker Compose dédiée par client, un proxy partagé, et le CLI `cadre-spawn` qui crée, applique, sauvegarde et supprime ces stacks. Il implémente les étapes D1 à D3 de la conception [`docs/lld/deploiement-multi-client.md`](../docs/lld/deploiement-multi-client.md), qui fait foi. Le hub web (D4) et le profil Kubernetes (D5) ne sont pas encore là.

Aucun code applicatif n'est modifié : une stack client est la stack du `docker-compose.yml` racine, paramétrée autrement (images versionnées, volumes préfixés par le projet, entrée par le proxy).

```
infrastructure/
├── README.md
├── .gitignore               ignore tout registre réel, .env et secrets non chiffrés
├── exemples/
│   ├── client.exemple.yaml  descripteur FICTIF (client « acme »)
│   └── secrets.exemple.yaml modèle des secrets (valeurs vides)
└── spawner/                 projet TypeScript autonome (hors workspace pnpm)
```

## Prérequis

Sur la VM :

- **Docker** avec le plugin Compose v2 (`docker compose`). Le spawner est le seul à tenir le socket Docker.
- **Node 22** pour exécuter le CLI.
- **sops** et **age** : les secrets sont chiffrés au repos avec la clé age de la VM. Le spawner appelle `sops -d` pour déchiffrer au moment de rendre.
- Les images `ghcr.io/jhornecker/cadre-{api,front,mcp,rendu}:<version>` doivent être publiées et tirables (`docker login ghcr.io`). Leur publication par la CI est hors de ce dossier (PR séparée sur `.github/workflows/`).
- Un nom de domaine par client pointant vers la VM, les ports 80 et 443 ouverts (challenge Let's Encrypt HTTP-01).

Installation du CLI :

```sh
cd infrastructure/spawner
npm install
npm run build              # produit dist/cli.js
npm link                   # expose la commande « cadre-spawn » (ou : node dist/cli.js ...)
```

Clé age et `.sops.yaml` (une fois, sur la VM) :

```sh
age-keygen -o /root/.config/sops/age/keys.txt         # noter la clé publique « age1... »
export SOPS_AGE_KEY_FILE=/root/.config/sops/age/keys.txt
cat > /srv/cadre/.sops.yaml <<'YAML'
creation_rules:
  - path_regex: clients/.*/secrets\.enc\.yaml$
    age: age1...votre-cle-publique
YAML
```

## Usage

Réglages par variables d'environnement : `CADRE_SPAWNER_RACINE` (racine du registre, défaut `/srv/cadre`), `CADRE_ACME_EMAIL` (contact Let's Encrypt), `SOPS_AGE_KEY_FILE` (lu par sops).

```sh
cadre-spawn proxy --email exploitation@exemple.fr   # une fois : Traefik, réseau « cadre-proxy »
cadre-spawn creer client.yaml --secrets secrets.enc.yaml
cadre-spawn etat [<code>]
cadre-spawn appliquer <code>                         # après modification de client.yaml (idempotent)
cadre-spawn arreter <code>   |   cadre-spawn demarrer <code>
cadre-spawn mettre-a-jour <code> <version>           # change le tag, tire les images, recrée
cadre-spawn sauvegarder <code>
cadre-spawn supprimer <code>                         # sauvegarde forcée, puis confirmation en retapant le code
cadre-spawn supprimer <code> --oui-je-confirme <code>   # pour l'automatisation
```

Créer un client, pas à pas :

1. Copier `exemples/client.exemple.yaml`, le remplir (code, URL, IdP, groupes, domaines de messagerie autorisés, version des images). Le descripteur ne contient **aucun secret** ; toute clé inconnue est refusée.
2. Copier `exemples/secrets.exemple.yaml`, renseigner au moins `CADRE_OIDC_CLIENT_SECRET`, puis le chiffrer : `sops -e secrets.yaml > secrets.enc.yaml` et détruire le clair. `CADRE_SESSION_CLE` n'est jamais à fournir : `creer` la génère (48 octets aléatoires, base64url) et la range, chiffrée, dans le registre.
3. `cadre-spawn creer client.yaml --secrets secrets.enc.yaml`. Le CLI valide tout **avant** d'écrire dans le registre (descripteur, unicité des domaines, secrets requis, rendu), puis lance `docker compose -p cadre-<code> ... up -d --wait`.

Règles du descripteur à connaître : `domaines_autorises` (au moins un ; messageries grand public refusées ; un domaine ne peut appartenir qu'à un client, sous-domaines compris) ; `donnees_depart: aucun` en production (`CADRE_SEEDS=0`), un jeu de démo fictif sinon ; `etat: arrete` rend sans démarrer.

### Sauvegarde et suppression

`sauvegarder` archive le volume `cadre-<code>_referentiel` en `tar.gz` dans `<racine>/sauvegardes/<code>/referentiel-<code>-<horodatage>.tar.gz` (0600), par un conteneur `alpine` éphémère, sans réseau, volume monté en lecture seule. Elle refuse un volume inexistant (un `docker run -v` en créerait un vide). Les volumes `preparation`, `traces` et `conversations` ne sont pas sauvegardés (zone de travail, traces, conversations).

`supprimer` fait d'abord la sauvegarde (si elle échoue, rien n'est supprimé), demande de retaper le code, puis `down --volumes --remove-orphans` et efface le dossier du client dans le registre. Les sauvegardes restent. C'est irréversible.

## Registre sur la VM

Le registre réel n'est **jamais** dans le dépôt (voir `.gitignore`). Arborescence sous `CADRE_SPAWNER_RACINE` :

```
/srv/cadre/
├── .sops.yaml                    destinataires age des secrets
├── proxy/compose.yml             Traefik, projet « cadre-proxy » (rendu par « cadre-spawn proxy »)
├── clients/
│   └── <code>/
│       ├── client.yaml           descripteur : état voulu, sans secret
│       ├── secrets.enc.yaml      secrets chiffrés SOPS (age)
│       ├── compose.yml           rendu, sans secret (références ${NOM})
│       ├── .env                  secrets en clair, droits 0600, propriété du spawner
│       └── gabarits/             gabarits pptx propres au client (si offre.gabarits_rendu: true)
├── jeux/<nom>/                   jeux de démo fictifs : copie de seeds/ du dépôt (appliquer.sh + referentiel/)
└── sauvegardes/<code>/           archives tar.gz (0700)
```

`compose.yml` et `.env` sont réécrits à chaque `appliquer` : ne pas les modifier à la main. Pour utiliser un jeu de démo, copier `seeds/` du dépôt vers `/srv/cadre/jeux/demo-assurance/` (ou `demo-hopital`), puis mettre `donnees_depart` dans le descripteur.

## Isolation entre clients

Une stack par client, rien de partagé que le proxy et les images : projet `cadre-<code>` (volumes `cadre-<code>_*`, réseau interne propre, sans nom fixe), un `CADRE_SESSION_CLE` par client, une audience OIDC par client, des limites mémoire/CPU par conteneur. Le durcissement du compose racine est repris tel quel sur chaque service (`read_only`, `cap_drop: [ALL]`, `no-new-privileges`, `tmpfs /tmp`, réseau `interne` sans sortie, rendu sur interne seul, API sans port publié). Seul le front rejoint le réseau `cadre-proxy`.

Limite à connaître : Traefik lit le socket Docker, monté en lecture seule, ce qui n'empêche pas d'interroger toute l'API Docker. Le proxy ne doit rien héberger d'autre ; un `docker-socket-proxy` serait un durcissement ultérieur.

## Développement du spawner

```sh
cd infrastructure/spawner
npm install
npx tsc --noEmit
npx vitest run
```

Les tests n'appellent jamais `docker` ni `sops` (exécuteur injectable), sauf un test qui lance `docker compose config -q` sur le rendu si Compose est installé (sinon il est ignoré, ce qui ne demande pas de démon Docker). Le test `coherence.test.ts` compare les variables `CADRE_*` / `NUXT_*` du gabarit à celles du `docker-compose.yml` racine et de `packages/api/src/configuration.ts` : si l'application gagne une variable, il échoue avec la liste des oublis. Il faut alors l'ajouter au descripteur et au gabarit, ou la déclarer dans les exceptions commentées de `src/coherence.ts`.
