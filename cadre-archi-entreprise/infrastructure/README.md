# Déploiement multi-client de Cadre

Ce dossier contient tout ce qui sert à déployer Cadre **pour plusieurs clients sur une même VM** : une stack Docker Compose dédiée par client, un proxy partagé, et le CLI `cadre-spawn` qui crée, applique, sauvegarde et supprime ces stacks. Il implémente les étapes D1 à D3 et D5 (profil Kubernetes, chart Helm et pilote `kubernetes` du spawner) de la conception [`docs/lld/deploiement-multi-client.md`](../docs/lld/deploiement-multi-client.md), qui fait foi. Le hub web (D4) n'est pas encore là.

Aucun code applicatif n'est modifié : une stack client est la stack du `docker-compose.yml` racine, paramétrée autrement (images versionnées, volumes préfixés par le projet, entrée par le proxy).

```
infrastructure/
├── README.md
├── .gitignore               ignore tout registre réel, .env et secrets non chiffrés
├── exemples/
│   ├── client.exemple.yaml  descripteur FICTIF (client « acme »)
│   └── secrets.exemple.yaml modèle des secrets (valeurs vides)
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

## Développement du spawner

```sh
cd infrastructure/spawner
npm install
npx tsc --noEmit
npx vitest run
```

Les tests n'appellent jamais `docker`, `sops`, `kubectl` ni `helm` pour agir (exécuteur injectable), sauf deux essais ignorés si l'outil manque : `docker compose config -q` sur le rendu compose, et `helm lint` / `helm template` (+ `kubeconform` s'il est là) sur le chart, pour les deux topologies. Pour les activer : `HELM_BIN=/chemin/helm KUBECONFORM_BIN=/chemin/kubeconform npx vitest run` (ou les mettre dans le `PATH`). Le test `coherence.test.ts` compare les variables `CADRE_*` / `NUXT_*` du gabarit à celles du `docker-compose.yml` racine et de `packages/api/src/configuration.ts` : si l'application gagne une variable, il échoue avec la liste des oublis. Il faut alors l'ajouter au descripteur et aux variables (`src/variables.ts`, partagées par les deux pilotes), ou la déclarer dans les exceptions commentées de `src/coherence.ts`. `rendu-helm.test.ts` vérifie en plus que chaque brique reçoit en Kubernetes les mêmes variables qu'en compose.
