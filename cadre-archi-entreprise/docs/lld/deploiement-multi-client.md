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
domaines_autorises: [acme.fr]   # suffixes de courriel admis (§ 2.4 bis)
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

Précisions et écarts constatés à la réalisation de D5 (chart et pilote écrits ; essai sur cluster réel non fait) :

- **Sorties de front et mcp** : en `separee`, la `NetworkPolicy` ouvre aussi la sortie HTTPS 443 du front (échange de code OIDC avec l'IdP) et du mcp (JWKS de l'IdP), plus DNS et appel de l'API : sans elles le refus par défaut casserait la connexion. Seul le rendu n'a aucune sortie.
- **Secret** : le Secret `cadre-secrets` est rendu par `rendreValeursHelm` mais appliqué par `kubectl` via l'entrée standard (application côté serveur), sans copie en clair dans le registre ; le chart le référence par `secretExistant`. Le dossier du client ne contient que `client.yaml`, `secrets.enc.yaml` et `values.yaml`.
- **Prérequis hors spawner** : Secret de tirage des images privées, PVC du jeu de démonstration (`jeu-<nom>`) et des gabarits (`gabarits`) à créer dans le namespace ; un CNI qui applique les `NetworkPolicy`.
- **Sauvegarde** : par `kubectl exec` dans le pod de l'API (le client doit être démarré), archive vérifiée avant d'être rangée.

### 2.4 Le hub

Petite application web (`infrastructure/hub/`) : liste des clients avec leur état et leur version, formulaire de création et de modification
du descripteur, saisie des secrets, boutons arrêter / mettre à jour / sauvegarder / supprimer.

- Le hub **n'a pas accès à Docker ni au cluster**. Il écrit l'état voulu (descripteur + secrets chiffrés) dans le registre et demande
  l'application ; le spawner, seul à tenir le socket Docker (ou le kubeconfig), applique et remonte l'état. Une faille du hub ne donne donc pas
  la main sur la machine.
- Accès réservé aux opérateurs (OIDC, groupe `cadre-operateurs`), jamais exposé sans authentification, chaque action journalisée (qui, quoi,
  quand, sans valeur de secret).
- Supprimer un client est irréversible : sauvegarde forcée, puis saisie du code du client pour confirmer.

### 2.4 bis Administration des personnes : écran Paramétrage > Utilisateurs de Cadre

Décision du porteur (11 décembre 2026) : l'écran d'administration des personnes est **dans Cadre, onglet Paramétrage**, pas dans le hub.
Les comptes et les rôles restent **dans le CIAM** (§ 6 Q1) : Cadre ne stocke aucun utilisateur, l'écran lit et écrit le CIAM.

- **Ce qu'il fait** (rôle `architecte` du client) : lister les personnes qui ont accès et leur rôle (architecte, décideur, responsable de la production, porteur, lecteur) ;
  inviter ou créer une personne (courriel, nom) ; changer son rôle ; retirer l'accès. Une personne fédérée par l'IdP du client apparaît après
  sa première connexion, « sans rôle » : l'écran la signale en tête. On ne peut pas retirer son propre rôle d'architecte ni le dernier
  architecte du client (refus servis par le serveur).
  Rôles proposés par l'annuaire (`ROLES_ANNUAIRE`) : les quatre rôles historiques + **`responsable_production`** (« Responsable de la production » :
  décide au comité de mise en production, droits du lecteur ailleurs ; voir `mises-en-production.md`). Côté CIAM, le rôle d'application
  `responsable_production` est **facultatif** : absent d'un tenant existant, le hub le signale sans refuser l'annuaire (l'attribuer échoue tant
  qu'il n'est pas créé). Priorité si une personne cumule des rôles : architecte, décideur, responsable_production, porteur, lecteur.
- **Chaîne d'appel** : front (Paramétrage > Utilisateurs) → BFF → API Cadre, use cases `listerPersonnes`, `inviterPersonne`,
  `changerRole`, `retirerAcces` (contrôle du rôle dans le use case, comme partout) → **port `AnnuairePersonnes`** → adaptateur.
- **Adaptateurs du port** :
  - `hub` (cas multi-client, par défaut) : l'API appelle le hub (`/clients/<code>/personnes`) avec un jeton propre au client, rendu par le
    spawner ; le hub, seul détenteur de l'identité d'administration du CIAM, applique **uniquement sur l'application de ce client**.
  - `ciam` (installation isolée, sans hub) : appel direct du CIAM avec une identité d'administration limitée à cette application.
  - `aucun` (défaut sans configuration) : l'écran est masqué, les rôles se gèrent dans le portail du CIAM.
  Côté CIAM, deux implémentations derrière le hub ou l'adaptateur `ciam` : Entra External ID (Microsoft Graph : utilisateurs, attributions
  de rôles d'application) et Cognito (API d'administration du pool, groupes), selon le fournisseur retenu.
- **Pourquoi le relais par le hub** : chez Microsoft, les droits Graph qui créent des personnes et attribuent des rôles valent pour tout
  l'annuaire. Posés dans chaque stack, une stack compromise pourrait toucher les personnes d'un autre client. Le hub les garde et borne chaque
  appel au client qui le fait (jeton → code client → application CIAM du client).
- **Comptes filtrés par client : domaines de messagerie autorisés.** Chaque client déclare dans son descripteur la liste des suffixes de
  courriel admis (`domaines_autorises: [bricodepot.fr, bricodepot.com]`). Une adresse est admise si son domaine est **exactement** l'un
  d'eux ou un sous-domaine (`x@it.bricodepot.fr`), comparaison sans casse après normalisation (IDN en punycode). Règles :
  - **qui la tient** : c'est un paramétrage du client **fait dans le hub, par l'opérateur seulement** (décision du porteur, 11 décembre 2026).
    Le client ne peut pas la modifier : l'écran Paramétrage > Utilisateurs l'affiche en lecture seule, et aucune route de Cadre ne l'écrit ;
  - **déclaration** (hub) : un domaine appartient à un seul client (refus `domaine_deja_pris`) ; les messageries grand public sont refusées
    (`domaine_public` : gmail.com, outlook.com, hotmail.*, live.*, yahoo.*, icloud.com, proton.me, gmx.*, orange.fr, free.fr…, liste tenue dans
    le hub) ; au moins un domaine par client ;
  - **invitation** (Cadre → hub) : une adresse hors liste est refusée (`domaine_non_autorise`), contrôlée par le use case **et** par le hub ;
  - **liste de l'écran** : le hub ne rend que les comptes du CIAM dont l'adresse est dans les domaines du client (avec ou sans rôle). C'est ce
    filtre qui fait apparaître les personnes « sans rôle » arrivées par le SSO, et qui empêche de voir un compte d'un autre client ;
  - **connexion** : l'API refuse un jeton dont la revendication `email` (vérifiée) n'est pas dans les domaines du client
    (`CADRE_DOMAINES_AUTORISES`, rendue par le spawner ; absente = pas de filtre, comportement actuel). Défense en profondeur : même avec un
    rôle attribué par erreur, une adresse hors domaine n'entre pas. Petit changement applicatif (vérificateur de jeton), dans le même lot ;
  - **côté CIAM** (selon le fournisseur) : l'inscription libre est fermée ; avec External ID, une extension d'authentification à la collecte
    des attributs peut aussi refuser un domaine hors liste dès l'inscription (à vérifier sur l'essai).
- **Journal** : chaque action est journalisée dans Cadre (qui, quelle personne, quel rôle, sans donnée superflue) et dans le hub.
- **Méthode du projet** : c'est un écran de l'application (`packages/*`), hors du dossier `infrastructure/`. Il suit le cycle habituel :
  **maquette d'abord**, validée par le porteur, puis développement serveur. Le hub n'expose que la route `/clients/<code>/personnes`.
- **Hors V1** : import en masse, invitation par lot.

Précisions et écarts constatés à la réalisation de D4 et D4 bis (hub et annuaire écrits ; essai sur un vrai tenant et une vraie VM non fait) :

- **Échange hub / spawner par le registre** : demandes `demandes/<horodatage>-<code>-<action>.json` traitées par `cadre-spawn veiller`, état remonté dans `clients/<code>/etat.json`, journal `journal/hub.jsonl` en ajout seul. Formats définis une fois, dans `infrastructure/spawner/src/echanges.ts`, importés par le hub.
- **Création** : le hub dépose la fiche et les secrets FOURNIS (chiffrés par `sops -e`) dans `clients/<code>/`, puis la demande `creer` ; le spawner complète les secrets générés (clé de session, jeton du hub) et rend. Un client déposé et pas encore créé s'affiche « En attente ».
- **Descripteur** : champ ajouté `pilote: compose | kubernetes` (l'hébergement se choisit dans le hub). Absent, le pilote global du spawner s'applique.
- **Jeton du hub (F06)** : `CADRE_HUB_JETON` (32 octets) est un secret GÉNÉRÉ par le spawner (créé aussi, une fois, à l'`appliquer` d'un client antérieur) ; il écrit `clients/<code>/jeton-hub.sha256`. `CADRE_HUB_URL` vient de la variable `CADRE_HUB_URL` du spawner. Les deux sont rendues dans l'API, consommées par UX-E15-F07 (à venir).
- **Route** : `/api/clients/<code>/personnes` (et `/<id>` pour PATCH/DELETE), et non `/clients/<code>/personnes` : le préfixe `/api` sépare l'API des stacks des pages d'opérateur.
- **`mettre-a-jour`** fait désormais une sauvegarde avant de changer de version (maquette validée) ; si elle échoue, rien n'est changé.
- **Non fait** : renouvellement d'un secret depuis le hub (le hub ne peut pas déchiffrer : il faudrait un fichier de mises à jour fusionné par le spawner), mesure du disque du référentiel, adaptateur Cognito, limitation de débit de l'API de l'annuaire.

### 2.4 ter Création automatique de l'application Entra d'un client (UX-E15-F10)

Demande du porteur du 11 décembre 2026, après l'essai sur Mac : le hub crée l'application Entra du client au lieu de la faire saisir.

**Droit ajouté à l'application du hub** : `Application.ReadWrite.OwnedBy` (Graph, *Application*, consentement administrateur). Le hub devient
propriétaire de chaque application qu'il crée et ne peut modifier ni supprimer que celles-là. Les droits existants (`User.ReadWrite.All`,
`AppRoleAssignment.ReadWrite.All`, `Application.Read.All`) ne changent pas.

**Appels Graph** (v1.0, ajoutés à l'adaptateur `entra-external-id` ; port `Annuaire` étendu de `creerApplication` et `supprimerApplication`) :

1. `POST /applications` : `displayName` « Cadre <nom> (<code>) », `signInAudience: AzureADMyOrg`, `web.redirectUris: [<url>/auth/retour]`,
   `api.requestedAccessTokenVersion: 2`, `api.oauth2PermissionScopes` (`acces`, *Admin*), `appRoles` (les cinq rôles, *User*),
   `optionalClaims.accessToken: [email]`, `requiredResourceAccess` (Graph délégué : `openid`, `profile`, `email`, `offline_access`),
   `tags: [cadre, cadre-client:<code>]`.
2. `PATCH /applications/{id}` : `identifierUris: [api://<appId>]` et `api.preAuthorizedApplications` (l'application elle-même pour `acces` :
   pas de consentement pour son propre scope).
3. `POST /applications/{id}/addPassword` : secret de 24 mois, chiffré aussitôt par SOPS (`CADRE_OIDC_CLIENT_SECRET`), jamais conservé en clair.
4. `POST /servicePrincipals` : `appId`, `appRoleAssignmentRequired: true`.
5. Premier architecte : appels 6 et 8 de l'annuaire (retrouver le compte, attribuer `architecte`). Compte introuvable : refus avant l'appel 1.
6. Échec à une étape : `DELETE /applications/{id}` (compensation), puis l'erreur est rendue dans le formulaire ; rien n'est écrit dans le registre.

Suppression du client : `DELETE /applications/{id}` si l'application porte le tag `cadre-client:<code>` et si le hub en est propriétaire.

**Reste manuel** (question Q6) : le consentement aux permissions déléguées `openid profile email offline_access`. Le donner par Graph
(`POST /oauth2PermissionGrants`) exige `DelegatedPermissionGrant.ReadWrite.All`, qui permet d'accorder n'importe quelle permission à
n'importe quelle application du tenant : trop large pour le hub. Recommandé : la fiche du client montre un lien de consentement administrateur
(`https://login.microsoftonline.com/<tenant>/adminconsent?client_id=<appId>`), un clic d'un admin du tenant ; à défaut, chaque personne
consent à la première connexion si le tenant le permet.

**À vérifier sur un vrai tenant** : création du principal de service avec `OwnedBy` seul ; préautorisation de l'application pour son propre
scope ; délai de réplication entre la création et l'attribution du premier rôle (réessais bornés).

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
| **D4 bis** | Route `/clients/<code>/personnes` du hub et connecteur du CIAM retenu ; puis écran Paramétrage > Utilisateurs de Cadre (maquette d'abord, puis port `AnnuairePersonnes` et use cases) | Créer une personne depuis Cadre, lui donner un rôle, se connecter avec ce rôle ; refus vers l'application d'un autre client |
| **D5** | Profil Kubernetes : chart Helm (topologies `groupee` et `separee`), pilote `kubernetes`, `NetworkPolicy` | `helm template` + `kubeconform` ; essai sur un cluster local (kind) |
| (hors périmètre) | Publication des images versionnées par la CI | PR séparée sur `.github/workflows/` |

## 6. Questions ouvertes (à trancher par le porteur, une à la fois)

- **Q1 — Identité** : *tranché en partie le 11 décembre 2026.* Les comptes et les rôles vivent **dans un CIAM**, jamais dans Cadre : on crée la
  personne dans le CIAM et on lui attribue un rôle (rôle d'application). Le CIAM fédère l'IdP du client quand il en a un (vrai SSO), sinon les
  comptes sont locaux au CIAM. Cadre lit seulement le rôle dans le jeton (`CADRE_OIDC_CLAIM_GROUPES=roles`, valeurs = noms des rôles dans
  `CADRE_GROUPES_*`) : **aucun changement applicatif**. Une application par client dans le CIAM (audience propre). L'écran
  Paramétrage > Utilisateurs de Cadre (§ 2.4 bis) crée les personnes et attribue les rôles, dans le CIAM. Fournisseur : **Entra External ID** (retenu le 11 décembre 2026 ; Amazon Cognito reste possible si
  l'hébergement passe chez AWS ; Keycloak écarté, à opérer soi-même).
Le 11 décembre 2026, le porteur a dit d'avancer (« on testera après ») : les questions Q2 à Q5 sont prises **avec la recommandation par
défaut**, révisables à l'essai.

- **Q2 — Secrets** : `.env` 0600 sur la VM, rendu par le spawner depuis un fichier de secrets **chiffré au repos par SOPS (clé age de la
  VM)**. Le spawner déchiffre au moment de rendre ; le hub n'écrit que des secrets chiffrés.
- **Q3 — Hub** : ligne de commande d'abord (D1 à D3), interface web ensuite (D4).
- **Q4 — Domaine** : un domaine générique réglable (`CADRE_DOMAINE_BASE`), un sous-domaine par client (`<code>.<domaine>`), certificats
  Let's Encrypt par le proxy (challenge HTTP par défaut, DNS pour un joker). Un domaine propre au client reste possible (`url` du descripteur).
- **Q5 — Registre** : GitHub Container Registry privé (`ghcr.io/jhornecker/cadre-*`), tag = version de Cadre ; publication par la CI dans une
  PR séparée.
- **Q6 — Consentement de l'application créée par le hub (§ 2.4 ter)** : lien de consentement administrateur dans la fiche du client
  (recommandé), ou droit `DelegatedPermissionGrant.ReadWrite.All` donné au hub pour tout automatiser. *Tranchée le 11 décembre 2026 : lien de consentement administrateur dans la fiche.*
