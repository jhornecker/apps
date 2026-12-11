# LLD — Déploiement multi-client : hub et spawner

Demande du porteur (11 décembre 2026) : un **hub** où l'on saisit quelques informations sur un client, et un **spawner** qui crée et lance une
stack Cadre dédiée à ce client, avec ses propres variables. Au départ, tous les clients tournent **sur la même VM** (Docker Compose) ; un
**profil Kubernetes** doit être prévu, avec Helm ; le choix entre un pod multi-conteneurs et un pod par brique dépend du client. Tout le code de déploiement vit dans `cadre-archi-entreprise/infrastructure/`.

Choix d'emplacement : `cadre-archi-entreprise/infrastructure/` et non la racine du dépôt `apps/`. Le contexte de build des images, le
`docker-compose.yml` et la CI de Cadre sont déjà dans `cadre-archi-entreprise/` ; le dépôt `apps` peut héberger d'autres applications.

Ce document ne change **rien** au code applicatif : une stack client est la stack actuelle, paramétrée autrement.

## 1. Inventaire : ce qui se déploie aujourd'hui

| Brique | Image / source | Rôle | Réseau | État |
|---|---|---|---|---|
| `front` | `packages/front/Dockerfile` (Nuxt, BFF) | Seul point d'entrée : pages, session OIDC, relais vers l'API | `public` + `interne`, **port publié** `${CADRE_PORT:-3000}` | Aucun (cookie chiffré par `CADRE_SESSION_CLE`) |
| `api` | `packages/api/Dockerfile` (Fastify) | Use cases, droits, IA, notifications, planificateurs | `interne` + `public` (sortie seule : IdP, IA, Graph/SMTP, endoflife.date) | Volumes `referentiel`, `preparation`, `traces`, `conversations` ; index SQLite dans `/tmp` (reconstruit) |
| `rendu-python` | `services/rendu-python/Dockerfile` (uvicorn) | Rendu pptx/docx | `interne` seul, sans sortie | Aucun ; gabarits dans l'image (`CADRE_RENDU_GABARITS` peut pointer ailleurs) |
| `mcp` (profil `mcp`) | `packages/mcp/Dockerfile` | Serveur MCP en lecture seule | `interne` + `public`, aucun port publié | `referentiel` en lecture seule. LLD `mcp-ecriture.md` : en écriture, `/mcp` passe **dans le processus de l'API** |
| `seeds` | image de l'API | Copie le jeu fictif au premier démarrage (`CADRE_SEEDS`) | aucun | Écrit dans `referentiel` si vide |

Points qui empêchent aujourd'hui deux stacks sur la même machine :

1. **Volumes nommés en dur** (`name: cadre_referentiel`, etc.) : deux stacks partageraient le même référentiel. C'est le point le plus dangereux.
2. **Port publié fixe** du front : un seul client par port ; pas de TLS ni de routage par nom de domaine.
3. **Images construites sur place** (`build:` + `image: cadre/*:local`) : pas de version partagée entre clients, pas de montée de version
   client par client.
4. Le `seeds` monte `./seeds` depuis le dépôt : une stack client ne doit pas dépendre d'un clone du dépôt.

### Variables, par nature

| Nature | Variables | Source dans le modèle cible |
|---|---|---|
| **Identité du client** | `CADRE_URL_PUBLIQUE`, `CADRE_FUSEAU_HORAIRE`, `CADRE_NOTIFICATIONS_LANGUE`, `CADRE_RENDU_LANGUE`, `CADRE_RENDU_CLIENT` | Saisies dans le hub |
| **IdP (le CIAM, § 6 Q1)** | `CADRE_OIDC_ISSUER`, `CADRE_OIDC_AUDIENCE`, `CADRE_OIDC_CLIENT_ID`, `CADRE_OIDC_CLAIM_GROUPES`, `CADRE_OIDC_SCOPES`, `CADRE_GROUPES_{ARCHITECTE,DECIDEUR,PORTEUR,LECTEUR}` | Saisies dans le hub |
| **Offre** | `CADRE_EXTENSIONS`, `CADRE_LICENCE_PALIERS`, profil `mcp` (`CADRE_MCP_AUDIENCE`, `CADRE_MCP_URL`…), `CADRE_ASSISTANT_FOURNISSEUR` et modèles | Saisies dans le hub (cases à cocher, listes) |
| **Données de départ** | `CADRE_SEEDS` | Hub : `aucun` (production) ou un jeu de démo fictif |
| **Secrets générés** | `CADRE_SESSION_CLE` | Générée par le spawner, jamais affichée |
| **Secrets fournis par le client** | `CADRE_OIDC_CLIENT_SECRET`, `CADRE_ASSISTANT_CLE`, `CADRE_GRAPH_CLIENT_SECRET`, `CADRE_TEAMS_CLIENT_SECRET`, `CADRE_SMTP_MOT_DE_PASSE`, `CADRE_PLAUD_MCP_JETON` | Saisis une fois dans le hub, stockés hors dépôt (§ 4), jamais relus en clair |
| **Techniques fixes** | `CADRE_REFERENTIEL`, `CADRE_PREPARATION`, `CADRE_INDEX`, `CADRE_RENDU_URL`, `NUXT_API_URL`, `CADRE_TRACES_IA`, `CADRE_CONVERSATIONS` | Gabarit, identiques pour tous |

Le **paramétrage métier** d'un client (portefeuilles, équipes, enjeux, périmètres, notation…) est dans `referentiel/parametrage/` : il fait partie
des données du client, pas du déploiement. Le hub n'y touche pas ; il se remplit par l'application, l'import ou le seed.

## 2. Modèle cible

```
                    ┌──────────── VM (V1) ─────────────────────────────────────────────┐
  opérateur ──────► │ hub (web, OIDC opérateur) ──écrit──► registre clients/ (état voulu)│
                    │                                         │                         │
                    │                          spawner (CLI) ◄┘ rend + applique          │
                    │                                         │                         │
  utilisateurs ───► │ proxy (TLS, *.domaine) ─► cadre-acme   : front · api · rendu (· mcp)│
     client         │                       └─► cadre-hopital: front · api · rendu       │
                    └──────────────────────────────────────────────────────────────────┘
```

### 2.1 Le descripteur client

Une seule source de vérité par client : `client.yaml`, validé par un schéma zod (`infrastructure/spawner/src/descripteur.ts`). Il ne contient
**aucun secret**, seulement des références vers eux.

```yaml
code: acme              # [a-z0-9-]{2,30}, unique, sert au nom de projet, de volume, de namespace, de sous-domaine
nom: ACME Industrie
version: 2026.12.11     # tag des images Cadre
url: https://acme.cadre.exemple.fr
fuseau: Europe/Paris
langue: fr
idp:
  issuer: https://login.exemple/acme/v2.0
  client_id: cadre-acme
  audience: cadre-acme-api
  claim_groupes: groups
  groupes: { architecte: [...], decideur: [...], porteur: [...], lecteur: [...] }
offre:
  extensions: [architecture]
  licence_paliers: [25, 50, 100]
  mcp: { actif: false }
  assistant: { fournisseur: aucun }
  notifications: { mode: aucun }
donnees_depart: aucun   # aucun | demo-assurance | demo-hopital
ressources: { memoire_api: 1g, cpu_api: '1.0' }
kubernetes: { topologie: separee }   # ignoré par le pilote compose ; groupee | separee
etat: actif             # actif | arrete | supprime
```

### 2.2 Le spawner (CLI, une seule logique, deux pilotes)

`infrastructure/spawner/` : petit programme TypeScript autonome (Node 22, `zod`, `yaml`), hors du workspace pnpm de l'application.

```
cadre-spawn creer <client.yaml>      # valide, génère les secrets manquants, rend, démarre
cadre-spawn appliquer <code>         # re-rend et applique après une modification (idempotent)
cadre-spawn arreter|demarrer <code>
cadre-spawn mettre-a-jour <code> <version>
cadre-spawn sauvegarder <code>       # archive du référentiel (même format que exporterReferentiel)
cadre-spawn supprimer <code>         # sauvegarde d'abord, puis demande une confirmation explicite
cadre-spawn etat [<code>]            # santé de chaque brique
```

Le cœur est une fonction pure `rendre(descripteur, secrets, pilote) → fichiers`, testée sans Docker. Deux pilotes :

| | Pilote `compose` (V1, une VM) | Pilote `kubernetes` (profil prévu) |
|---|---|---|
| Rendu | `clients/<code>/compose.yml` + `.env` (0600) depuis `infrastructure/compose/client.gabarit.yml` | Valeurs Helm `clients/<code>/values.yaml` + `Secret` pour le chart `infrastructure/k8s/cadre/` (topologie § 2.3) |
| Isolation | Projet `cadre-<code>`, volumes `cadre-<code>_*`, réseau interne propre | Namespace `cadre-<code>`, PVC propres, `NetworkPolicy` |
| Entrée | Proxy partagé (Traefik) par étiquettes, réseau `cadre-proxy` | Ingress (classe fournie par le cluster), cert-manager |
| Application | `docker compose -p cadre-<code> up -d --wait` | `helm upgrade --install cadre-<code> … -n cadre-<code>` |
| Stockage | Volumes Docker locaux | PVC `ReadWriteOnce` (un seul pod API : un seul écrivain) |

Le gabarit compose reprend **à l'identique** le durcissement du `docker-compose.yml` actuel (`read_only`, `cap_drop`, `no-new-privileges`,
réseau `interne` sans sortie pour le rendu, API sans port publié). Seuls changent : `image:` versionnée au lieu de `build:`, volumes et
réseaux préfixés par le projet, front sans port publié mais rattaché au réseau du proxy. Un test de cohérence compare la liste des variables
du gabarit à celle du `docker-compose.yml` racine et à `configuration.ts`, pour qu'une nouvelle variable de l'application ne soit pas oubliée.

### 2.3 Profil Kubernetes (Helm) : un pod ou trois, au choix par client

Un seul chart, `infrastructure/k8s/cadre/`, avec une option du descripteur `kubernetes.topologie` :

| | `groupee` (un pod, plusieurs conteneurs) | `separee` (un pod par brique) |
|---|---|---|
| Forme | Un `Deployment` : front + api + rendu (+ mcp) dans le même pod, appels par `localhost` | Trois `Deployment` (front, api, rendu) et leurs `Service` |
| Pour qui | Petit client, démo, cluster modeste : moins d'objets, un seul cycle de vie | Client plus gros ou exigeant : front et rendu mis à l'échelle sans l'API, ressources réglées par brique |
| Isolation réseau | Le rendu partage la pile réseau du pod : il **perd** l'interdiction de sortie qu'il a aujourd'hui (la `NetworkPolicy` s'applique au pod entier, et l'API doit sortir) | Identique à aujourd'hui : rendu sans sortie, API sans entrée hors du front |
| Mise à l'échelle | Le pod entier ; **1 réplica au plus** (l'API est le seul écrivain du référentiel) | front et rendu : plusieurs réplicas possibles ; API : 1 réplica (`strategy: Recreate`) |

Dans les deux cas : l'API reste à un réplica sur un PVC `ReadWriteOnce` (écriture atomique et verrous propres à un processus,
cf. `mcp-ecriture.md`), les variables viennent d'un `ConfigMap` et d'un `Secret` rendus depuis le descripteur, le durcissement est repris
(`readOnlyRootFilesystem`, `runAsNonRoot`, `capabilities.drop: [ALL]`, `allowPrivilegeEscalation: false`, `emptyDir` pour `/tmp`).
Valeur par défaut proposée : `separee`, qui garde l'isolation du rendu ; `groupee` reste un choix explicite, signalé par le hub.

### 2.4 Le hub

Petite application web (`infrastructure/hub/`) : liste des clients avec leur état et leur version, formulaire de création et de modification
du descripteur, saisie des secrets, boutons arrêter / mettre à jour / sauvegarder / supprimer.

- Le hub **n'a pas accès à Docker ni au cluster**. Il écrit l'état voulu (descripteur + secrets chiffrés) dans le registre et demande
  l'application ; le spawner, seul à tenir le socket Docker (ou le kubeconfig), applique et remonte l'état. Une faille du hub ne donne donc pas
  la main sur la machine.
- Accès réservé aux opérateurs (OIDC, groupe `cadre-operateurs`), jamais exposé sans authentification, chaque action journalisée (qui, quoi,
  quand, sans valeur de secret).
- Supprimer un client est irréversible : sauvegarde forcée, puis saisie du code du client pour confirmer.

### 2.4 bis Console d'administration des personnes (dans le hub)

Les comptes et les rôles vivent dans le CIAM (§ 6 Q1) ; la console les rend simples à gérer, client par client, sans ouvrir le portail du CIAM.

- **Ce qu'elle fait**, pour un client choisi : lister les personnes qui ont accès et leur rôle (architecte, décideur, porteur, lecteur) ;
  inviter ou créer une personne (courriel, nom) ; changer son rôle ; retirer l'accès. Une personne fédérée par l'IdP du client apparaît après
  sa première connexion, « sans rôle » : la console la signale pour qu'on lui en donne un.
- **Comment** : un port `AnnuaireCiam` dans le hub, deux adaptateurs : Entra External ID (Microsoft Graph : utilisateurs, attributions de
  rôles d'application sur l'application du client) et Cognito (API d'administration du pool, groupes). Le choix suit le fournisseur retenu.
- **Sécurité** : seul le hub détient l'identité d'administration du CIAM (application avec les droits minimaux sur les applications Cadre),
  jamais une stack client. Accès réservé aux opérateurs ; chaque action journalisée (qui, quel client, quelle personne, quel rôle). La
  console ne voit que les applications Cadre du CIAM, client par client.
- **Hors V1** : délégation à un administrateur côté client (il ne gérerait que son propre client), import en masse.

### 2.5 Images

Les images sont construites **une fois par version** par la CI et poussées vers un registre privé (`ghcr.io/jhornecker/cadre-{api,front,mcp,rendu}`),
puis tirées par chaque stack. Un client peut rester sur une version pendant qu'un autre monte. (Changement dans `.github/workflows/`, hors
du périmètre de ce chantier : à faire par une PR séparée, signalée.)

## 3. Isolation des données entre clients

Principe : **une stack par client, rien de partagé sauf le proxy et les images**. Pas de multi-tenant dans le code de l'application : chaque API
ne connaît qu'un référentiel, donc une fuite entre clients exigerait une erreur de déploiement, pas un bug applicatif.

- Données : volumes / PVC propres au client, jamais montés ailleurs ; sauvegardes rangées par client.
- Réseau : réseau `interne` propre à chaque stack ; seul le front rejoint le réseau du proxy ; l'API et le rendu d'un client ne voient pas ceux
  d'un autre (en Kubernetes : `NetworkPolicy` qui refuse tout trafic entre namespaces).
- Identité : un client OIDC et une audience par client ; un jeton émis pour `acme` est refusé par `hopital` (audience différente).
- Session : un sous-domaine par client et une `CADRE_SESSION_CLE` propre : un cookie d'un client est illisible chez un autre.
- Ressources : limites mémoire et CPU par conteneur, pour qu'un client ne prive pas les autres.
- Secrets : un fichier `.env` par client (0600, propriétaire du spawner), jamais dans le dépôt ni dans le registre en clair.
- Données de démo : seuls les jeux fictifs sont proposés ; un client de production démarre avec `aucun`.

## 4. Hors dépôt

Rien de propre à un vrai client n'entre dans le dépôt : ni descripteur, ni secret, ni gabarit pptx client. Le dépôt contient le spawner, les
gabarits, le chart et **un descripteur d'exemple fictif**. Le registre réel (`/srv/cadre/clients/` par défaut, réglable) est sur la VM et
ignoré par git. Les gabarits de rendu propres à un client se montent depuis `/srv/cadre/clients/<code>/gabarits` (`CADRE_RENDU_GABARITS`).

## 5. Découpage en étapes

| Étape | Contenu | Vérification |
|---|---|---|
| **D1** | Descripteur (schéma zod), rendu compose (gabarit), test de cohérence des variables, exemple fictif | Tests du rendu ; `docker compose config` sur le rendu |
| **D2** | CLI `cadre-spawn` pilote compose : créer, appliquer, arrêter, démarrer, état ; proxy Traefik partagé | Deux clients fictifs sur une VM de test, chacun sur son sous-domaine, référentiels distincts |
| **D3** | Sauvegarder, mettre à jour, supprimer (avec sauvegarde forcée) | Restauration d'une sauvegarde dans un client neuf |
| **D4** | Hub web (formulaire, liste, actions, journal) relié au spawner | Parcours création → client joignable |
| **D4 bis** | Console d'administration des personnes (§ 2.4 bis), adaptateur du fournisseur retenu | Créer une personne, lui donner un rôle, se connecter à Cadre avec ce rôle |
| **D5** | Profil Kubernetes : chart Helm (topologies `groupee` et `separee`), pilote `kubernetes`, `NetworkPolicy` | `helm template` + `kubeconform` ; essai sur un cluster local (kind) |
| (hors périmètre) | Publication des images versionnées par la CI | PR séparée sur `.github/workflows/` |

## 6. Questions ouvertes (à trancher par le porteur, une à la fois)

- **Q1 — Identité** : *tranché en partie le 11 décembre 2026.* Les comptes et les rôles vivent **dans un CIAM**, jamais dans Cadre : on crée la
  personne dans le CIAM et on lui attribue un rôle (rôle d'application). Le CIAM fédère l'IdP du client quand il en a un (vrai SSO), sinon les
  comptes sont locaux au CIAM. Cadre lit seulement le rôle dans le jeton (`CADRE_OIDC_CLAIM_GROUPES=roles`, valeurs = noms des rôles dans
  `CADRE_GROUPES_*`) : **aucun changement applicatif**. Une application par client dans le CIAM (audience propre). La console
  d'administration des personnes du hub (§ 2.4 bis) crée les personnes et attribue les rôles. Reste ouvert : le fournisseur (Entra External ID
  recommandé ; Amazon Cognito si l'hébergement est chez AWS ; Keycloak écarté par principe, à opérer soi-même).
- **Q2 — Secrets** : `.env` 0600 sur la VM (simple), ou chiffrés au repos (SOPS + clé age de la VM) ? Recommandation : SOPS dès la V1, faible coût.
- **Q3 — Hub** : interface web dès D2, ou ligne de commande d'abord puis interface (D4) ? Recommandation : ligne de commande d'abord.
- **Q4 — Domaine** : un domaine générique avec sous-domaines (`<client>.cadre.exemple.fr`, certificat joker), ou le domaine du client ?
- **Q5 — Registre d'images** : GitHub Container Registry privé du dépôt, ou autre ?
