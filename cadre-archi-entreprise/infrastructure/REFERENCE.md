# Déploiement multi-client de Cadre : référence technique

> Pour installer et faire tourner, lire d'abord [README.md](README.md). Ce fichier détaille le fonctionnement interne.

Ce dossier contient tout ce qui sert à déployer Cadre **pour plusieurs clients sur une même VM** : une stack Docker Compose dédiée par client, un proxy partagé, et le CLI `cadre-spawn` qui crée, applique, sauvegarde et supprime ces stacks. Il implémente les étapes D1 à D3 et D5 (profil Kubernetes, chart Helm et pilote `kubernetes` du spawner) de la conception [`docs/lld/deploiement-multi-client.md`](../docs/lld/deploiement-multi-client.md), qui fait foi. Le hub web (D4, UX-E15-F05) et son annuaire des personnes (D4 bis, UX-E15-F06) sont dans `hub/`.

Aucun code applicatif n'est modifié : une stack client est la stack du `docker-compose.yml` racine, paramétrée autrement (images versionnées, volumes préfixés par le projet, entrée par le proxy).

```
infrastructure/
├── README.md
├── .gitignore               ignore tout registre réel, .env et secrets non chiffrés
├── exemples/
│   ├── client.exemple.yaml  descripteur FICTIF (client « acme »)
│   └── secrets.exemple.yaml modèle des secrets (valeurs vides)
├── hub/                     hub web d'administration (TypeScript autonome, voir « Hub » ci-dessous)
├── k8s/                     profil Kubernetes : chart Helm `cadre` (voir k8s/README.md)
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
age-keygen -pq=false -o /root/.config/sops/age/keys.txt   # clé classique (pas post-quantique) ; noter la clé publique « age1... »
export SOPS_AGE_KEY_FILE=/root/.config/sops/age/keys.txt
cat > /srv/cadre/.sops.yaml <<'YAML'
creation_rules:
  - path_regex: clients/.*/secrets\.enc\.yaml$
    age: age1...votre-cle-publique
YAML
```

## Usage

Réglages par variables d'environnement : `CADRE_SPAWNER_RACINE` (racine du registre, défaut `/srv/cadre`), `CADRE_ACME_EMAIL` (contact Let's Encrypt), `SOPS_AGE_KEY_FILE` (lu par sops), `CADRE_HUB_URL` (adresse du hub, rendue dans `CADRE_HUB_URL` de l'API de chaque client), `CADRE_SPAWNER_INTERVALLE_S` (intervalle de `veiller`, défaut 10).

```sh
cadre-spawn veiller [--intervalle 10] [--une-fois]   # boucle du hub : traite les demandes, remonte l'état
cadre-spawn etat [<code>] --ecrire                   # réécrit clients/<code>/etat.json
cadre-spawn proxy --email exploitation@exemple.fr   # une fois : Traefik, réseau « cadre-proxy »
cadre-spawn creer client.yaml --secrets secrets.enc.yaml
cadre-spawn etat [<code>]
cadre-spawn appliquer <code>                         # après modification de client.yaml (idempotent)
cadre-spawn arreter <code>   |   cadre-spawn demarrer <code>
cadre-spawn mettre-a-jour <code> <version>           # SAUVEGARDE d'abord, puis change le tag, tire les images, recrée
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

## Kubernetes (étape D5)

Même descripteur, même CLI, autre pilote : `--pilote kubernetes` (ou `CADRE_SPAWNER_PILOTE=kubernetes`) remplace Docker Compose par un **namespace `cadre-<code>`** et une **release Helm `cadre-<code>`** du chart [`k8s/cadre/`](k8s/README.md). Le registre sur la VM d'opération est le même (`client.yaml`, `secrets.enc.yaml` chiffré SOPS) ; au lieu de `compose.yml` et `.env`, le spawner écrit `values.yaml` (sans aucun secret).

Prérequis sur la machine qui lance le spawner : `kubectl` (contexte du cluster cible, via `KUBECONFIG`), `helm` 3, `sops` et `age` comme pour compose ; un cluster avec un contrôleur d'ingress, cert-manager (certificats) et un fournisseur de stockage ; une `NetworkPolicy` effective (CNI Calico, Cilium, etc. : sans elle, les règles du chart sont sans effet).

```sh
export CADRE_SPAWNER_PILOTE=kubernetes            # ou : cadre-spawn --pilote kubernetes ...
export CADRE_K8S_CLASSE_INGRESS=nginx CADRE_K8S_CLUSTER_ISSUER=letsencrypt CADRE_K8S_NAMESPACE_INGRESS=ingress-nginx
cadre-spawn creer client.yaml --secrets secrets.enc.yaml
cadre-spawn etat acme | appliquer acme | arreter acme | demarrer acme | mettre-a-jour acme <version>
cadre-spawn sauvegarder acme
cadre-spawn supprimer acme
```

| Commande | Effet en Kubernetes |
|---|---|
| `creer`, `appliquer` | rend `values.yaml`, puis `kubectl apply` du Namespace, `kubectl apply --server-side` du Secret `cadre-secrets` (envoyé par l'entrée standard : aucune copie en clair sur disque, ni dans les arguments, ni dans l'annotation « last-applied »), puis `helm upgrade --install cadre-<code> <chart> -n cadre-<code> -f values.yaml --wait` |
| `arreter` | note `etat: arrete` dans `client.yaml` et `kubectl scale deployment --all --replicas=0` (PVC conservés) ; un `appliquer` ultérieur reste cohérent (le rendu pose `arrete: true`) |
| `demarrer` | `etat: actif` puis `appliquer` : les réplicas reviennent à ceux du chart |
| `mettre-a-jour` | change le tag, ré-applique ; le registre est remis en l'état si l'application échoue |
| `etat` | `kubectl get pods -n cadre-<code>` : phase, conteneurs prêts, redémarrages |
| `sauvegarder` | `kubectl exec` dans le pod de l'API : `tar czf` du référentiel, rapatrié, vérifié (gzip complet, tar non vide) et rangé en 0600 dans `<racine>/sauvegardes/<code>/` |
| `supprimer` | sauvegarde forcée, confirmation en retapant le code, `helm uninstall`, suppression du namespace (donc des PVC), puis du dossier du client dans le registre |
| `proxy` | refusé : l'entrée est l'Ingress du cluster |

Réglages du cluster (variables d'environnement, tous facultatifs) : `CADRE_K8S_CHART` (défaut : `infrastructure/k8s/cadre` du dépôt), `CADRE_K8S_CLASSE_INGRESS`, `CADRE_K8S_CLUSTER_ISSUER`, `CADRE_K8S_STORAGE_CLASS`, `CADRE_K8S_NAMESPACE_INGRESS`, `CADRE_K8S_REGISTRE`, `CADRE_K8S_PULL_SECRETS` (noms séparés par des virgules).

**Topologie** (`kubernetes.topologie` du descripteur) : `separee` (défaut) = un Deployment et un Service par brique, le rendu sans aucune sortie réseau ; `groupee` = un seul pod front + api + rendu (+ mcp), appels par `localhost`, 1 réplica. En `groupee`, la `NetworkPolicy` s'applique au pod entier : comme l'API doit sortir (IdP, IA, mails), **le rendu perd l'interdiction de sortie**. À réserver aux petits clients et aux démonstrations ; le hub devra le signaler.

À faire en dehors du spawner :

- **Images privées** : le Secret de tirage (`docker-registry`) doit exister dans le namespace `cadre-<code>` avant le `helm --wait`, sinon les pods restent en `ImagePullBackOff`. Le spawner ne le crée pas (il ne détient pas d'identifiant du registre) ; le nom se donne par `CADRE_K8S_PULL_SECRETS`. Le namespace peut être créé à l'avance par `kubectl apply` du rendu, ou le Secret répliqué par un outil du cluster.
- **Jeu de démonstration** (`donnees_depart` autre que `aucun`) : le PVC `jeu-<nom>` (copie de `seeds/` : `appliquer.sh` et `referentiel/`) doit exister dans le namespace. Production : `aucun`, pas d'initContainer.
- **Gabarits pptx propres au client** (`offre.gabarits_rendu: true`) : le PVC `gabarits` doit exister et être rempli.
- **Rotation d'un secret** : les pods ne relisent un Secret qu'au redémarrage : `kubectl rollout restart deployment -n cadre-<code>` après `appliquer`.
- **Sauvegarde** : comme en compose, seul le référentiel est sauvegardé. L'API doit être démarrée (la sauvegarde passe par son pod).

Essai local suggéré avant un vrai cluster : `kind` avec Calico (pour la `NetworkPolicy`) et ingress-nginx ; `helm template` + `kubeconform` ne suffisent pas à prouver l'isolation réseau.

## Hub (UX-E15-F05 et F06)

`hub/` est un projet TypeScript autonome (Node 22, Fastify, zod, yaml, openid-client ; tests vitest). Il réutilise le spawner **par chemin relatif** (`../spawner/src/…`, façade `hub/src/spawner.ts`) : schéma du descripteur, règles de domaines, registre, secrets SOPS, exécuteur, formats d'échange. Une seule source de vérité.

**Le hub n'a accès ni à Docker ni au cluster.** Il écrit l'état voulu dans le registre (même racine que le spawner) et lit l'état que le spawner remonte :

```
opérateur ─► hub ──écrit──► <racine>/clients/<code>/client.yaml          fiche voulue (sans secret)
                            <racine>/clients/<code>/secrets.enc.yaml     secrets fournis, chiffrés par « sops -e » (clair par stdin)
                            <racine>/demandes/<horodatage>-<code>-<action>.json   creer | appliquer | arreter | demarrer |
                                                                                  mettre-a-jour | sauvegarder | supprimer
             ◄──lit─────── <racine>/clients/<code>/etat.json             état, santé des briques, version, dernière sauvegarde, dernière erreur
spawner « veiller » : traite les demandes dans l'ordre, une à la fois, les range dans demandes/traitees/ avec leur résultat,
                      réécrit etat.json de chaque client à chaque passe.
journal : <racine>/journal/hub.jsonl, en ajout seul (quand, qui, client, action, détail sans valeur de secret)
```

Lancement (VM) : le hub et le spawner partagent la racine du registre (droits d'écriture du hub sur `clients/<code>/`, `demandes/` et `journal/` ; le spawner écrit `etat.json`).

```sh
cd infrastructure/spawner && npm install && npm run build
cd ../hub && npm install && npm run build
# 1. le spawner (seul à tenir Docker) :
CADRE_HUB_URL=https://hub.exemple.fr/api node ../spawner/dist/cli.js veiller
# 2. le hub (derrière le proxy TLS) :
CADRE_HUB_PORT=3100 node dist/hub/src/serveur.js
# essai sur un poste avec un vrai Entra : cp .env.exemple .env, compléter, puis
npm run essai
# développement, sans IdP ni Graph (opérateur fictif, annuaire en mémoire) :
NODE_ENV=development CADRE_HUB_AUTH=dev CADRE_SPAWNER_RACINE=/tmp/registre-essai npm run dev
```

| Variable | Rôle |
|---|---|
| `CADRE_SPAWNER_RACINE` | racine du registre (défaut `/srv/cadre`) |
| `CADRE_HUB_PORT`, `CADRE_HUB_HOTE` | port (3100) et interface (127.0.0.1) d'écoute |
| `CADRE_HUB_URL_PUBLIQUE` | URL publique du hub (adresse de retour OIDC : `<url>/connexion/retour`) |
| `CADRE_HUB_AUTH` | `oidc` (défaut) ou `dev` (opérateur fictif ; **refusé si `NODE_ENV=production`**) |
| `CADRE_HUB_OIDC_ISSUER`, `_CLIENT_ID`, `_CLIENT_SECRET`, `_SCOPES` | IdP des opérateurs (code + PKCE) |
| `CADRE_HUB_OIDC_CLAIM`, `CADRE_HUB_OIDC_ROLE` | revendication (défaut `groups`) et valeur (défaut `cadre-operateurs`) qui désignent un opérateur |
| `CADRE_HUB_SESSION_CLE` | secret de session, 32 caractères au moins (chiffre le cookie) ; `CADRE_HUB_SESSION_DUREE_S` (8 h) |
| `CADRE_HUB_CIAM_ISSUER` | émetteur OIDC du CIAM (Entra External ID), repris dans la fiche de chaque client |
| `CADRE_HUB_VERSION_CIBLE` | version des images proposée à la création et à la mise à jour |
| `CADRE_DOMAINE_BASE` | domaine générique pour proposer l'URL `<code>.<domaine>` (défaut `cadre.exemple.fr`) |
| `CADRE_HUB_ANNUAIRE` | `entra-external-id` (défaut en production) ou `memoire` (développement ; refusé en production) |
| `CADRE_HUB_ENTRA_TENANT`, `_CLIENT_ID`, `_CLIENT_SECRET`, `_EMETTEUR` | identité d'administration du hub dans le CIAM (secret client, jamais journalisé) ; émetteur des identités locales (domaine initial du tenant) |

`sops` et `.sops.yaml` (destinataires age, clé publique seulement) doivent être disponibles pour le hub ; il ne détient pas la clé privée.

**Écrans** : liste des clients (filtre par état, santé des briques, bandeau d'erreur), nouveau client (7 sections, erreurs sous les champs), fiche (Résumé, Domaines, Personnes en lecture, Sauvegardes, Journal), suppression par page de confirmation dédiée (le code se retape ; le bouton se grise par CSS, sans JavaScript) et journal général `/journal`. Les maquettes validées sont dans le dossier du porteur ; le CSS en est repris.

**Domaines autorisés** : réglés seulement ici (formulaire de création, onglet Domaines), avec les règles du spawner : grand public refusé, domaine d'un seul client (sous-domaines compris), au moins un domaine. Une modification dépose une demande `appliquer` : la stack reçoit `CADRE_DOMAINES_AUTORISES`.

**Annuaire des personnes (F06)** : API JSON appelée par la stack du client, pas par un opérateur : `GET|POST /api/clients/<code>/personnes`, `PATCH|DELETE /api/clients/<code>/personnes/<id>` (`par` = identifiant de la personne qui agit, dans le corps ou en `?par=`). Authentification : `Authorization: Bearer <jeton>`. Le jeton (32 octets aléatoires) est généré par le spawner à `creer`, rangé dans les secrets du client (`CADRE_HUB_JETON`, rendu dans l'API avec `CADRE_HUB_URL`) ; le hub n'en garde que l'empreinte SHA-256 (`clients/<code>/jeton-hub.sha256`), comparée en temps constant. **Le jeton détermine le client** : un jeton d'acme sur `/clients/helianthe/…` donne 403. Refus : 422 `domaine_non_autorise`, 409 `dernier_architecte`, 409 `propre_role`, 409 `deja_present`, 404 `personne_inconnue`, 400 `par_requis`. Rôles : architecte, decideur, porteur, lecteur. Port `Annuaire` (`hub/src/annuaire/port.ts`), adaptateurs `memoire` et `entra-external-id` (Microsoft Graph v1.0 ; appels listés en tête de `entra-external-id.ts`, avec ce qui reste **à vérifier sur un vrai tenant**). Chaque action est journalisée (qui = `par`, client, adresse masquée, rôle), refus compris ; la simple lecture ne l'est pas.

**Sécurité** : pages rendues côté serveur, HTML échappé, aucun script ni style en ligne (CSP `default-src 'self'`, `frame-ancestors 'none'`) ; OIDC code + PKCE, appartenance à `CADRE_HUB_OIDC_ROLE` vérifiée au retour ; cookie de session chiffré (AES-256-GCM) HttpOnly, Secure (préfixe `__Host-`), SameSite=Lax ; jeton anti-CSRF dans chaque formulaire POST ; aucun secret dans la fiche, le journal, les demandes ni les pages (les secrets saisis ne sont jamais renvoyés au navigateur) ; le hub doit rester derrière un proxy TLS.

**Tests** : `cd hub && npx tsc --noEmit && npx vitest run` (aucun réseau, aucun Docker, aucun sops réel : exécuteur et client HTTP factices).

## Développement du spawner

```sh
cd infrastructure/spawner
npm install
npx tsc --noEmit
npx vitest run
```

Le descripteur accepte `pilote: compose | kubernetes` (choisi dans le hub ; sans lui, `--pilote` s'applique) : `veiller` choisit le pilote de chaque client. Les tests n'appellent jamais `docker`, `sops`, `kubectl` ni `helm` pour agir (exécuteur injectable), sauf deux essais ignorés si l'outil manque : `docker compose config -q` sur le rendu compose, et `helm lint` / `helm template` (+ `kubeconform` s'il est là) sur le chart, pour les deux topologies. Pour les activer : `HELM_BIN=/chemin/helm KUBECONFORM_BIN=/chemin/kubeconform npx vitest run` (ou les mettre dans le `PATH`). Le test `coherence.test.ts` compare les variables `CADRE_*` / `NUXT_*` du gabarit à celles du `docker-compose.yml` racine et de `packages/api/src/configuration.ts` : si l'application gagne une variable, il échoue avec la liste des oublis. Il faut alors l'ajouter au descripteur et aux variables (`src/variables.ts`, partagées par les deux pilotes), ou la déclarer dans les exceptions commentées de `src/coherence.ts`. `rendu-helm.test.ts` vérifie en plus que chaque brique reçoit en Kubernetes les mêmes variables qu'en compose.
