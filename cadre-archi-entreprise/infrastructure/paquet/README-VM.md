# Installer Cadre multi-client sur une VM (sans le code)

Ce dossier est le **paquet d'installation** d'une version de Cadre (numéro dans `VERSION`). Il contient le spawner et le hub déjà compilés, le chart Helm, les scripts et les exemples. Les images des briques (api, front, mcp, rendu) sont tirées de GHCR au démarrage de chaque client.

Le guide complet (applis Entra, contenu des `.env`, dépannage) reste celui du dépôt, `infrastructure/README.md` ; ce fichier ne dit que ce qui change sur une VM.

## 1. Prérequis sur la VM (une fois)

- Docker Engine avec le plugin `compose` ;
- Node.js 22 ou plus (le spawner et le hub tournent avec, sans `npm install`) ;
- `sops` et `age` (secrets des clients chiffrés) ;
- un nom de domaine qui pointe sur la VM (`*.cadre.exemple.fr` et `hub.exemple.fr`), ports 80 et 443 ouverts.

## 2. Se connecter à GHCR (une fois)

Créer sur GitHub un jeton **classique** avec le seul droit `read:packages` (aucun droit sur le code), puis :

```bash
echo "<jeton>" | docker login ghcr.io -u <compte-github> --password-stdin
```

Ce même jeton sert à récupérer le paquet et à tirer les images.

## 3. Récupérer le paquet

Le paquet est publié comme une image « fichiers seulement » ; on la copie sans la lancer :

```bash
VERSION=2026.12.18
id=$(docker create ghcr.io/jhornecker/cadre-installation:$VERSION rien)
docker cp "$id":/cadre-installation /opt/cadre && docker rm "$id"
cd /opt/cadre && cat VERSION
```

Il est aussi joint à la release GitHub `cadre-v$VERSION` (`cadre-installation-$VERSION.tar.gz` et son `.sha256`), pour qui a accès au dépôt.

## 4. Configurer puis démarrer

```bash
cp spawner/.env.exemple spawner/.env   # CADRE_SPAWNER_RACINE=/srv/cadre, CADRE_HUB_URL=https://hub.exemple.fr…
cp hub/.env.exemple hub/.env           # NODE_ENV=production, appli « Cadre hub », certificat (README § 3 bis)
./deployer.sh                          # proxy, clients existants, boucle du spawner et hub
```

Le hub propose par défaut la version du paquet (`CADRE_HUB_VERSION_CIBLE`, réglable dans `hub/.env`).

## 5. Passer à une nouvelle version

1. Récupérer le nouveau paquet dans un **nouveau** dossier (§ 3), y recopier `spawner/.env`, `hub/.env` et le certificat du hub ; le registre (`/srv/cadre`) ne bouge pas.
2. `./deployer.sh arreter` dans l'ancien dossier, `./deployer.sh` dans le nouveau.
3. Client par client : `./spawner.sh mettre-a-jour <code> <version>` (sauvegarde, tire les images, recrée la stack, revient en arrière en cas d'échec).

## Kubernetes

`CADRE_SPAWNER_PILOTE=kubernetes` : le chart est dans `k8s/cadre` (utilisé par défaut) ; il est aussi publié en OCI (`helm pull oci://ghcr.io/jhornecker/charts/cadre --version <version>`). Les nœuds doivent pouvoir tirer de GHCR (secret `imagePullSecrets` du namespace, ou registre miroir). Voir `k8s/README.md`, dont l'essai d'isolation entre deux clients.
