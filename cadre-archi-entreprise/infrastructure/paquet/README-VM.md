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

## AWS : Route 53, CloudFront + WAF, une VM (sans ALB)

Chemin d'une requête : **Route 53** → **CloudFront** (TLS, cache des fichiers statiques, **AWS WAF**) → **une EC2** (Traefik, puis la stack du client). Pas d'équilibreur de charge.

**Pas encore éprouvé** : rien de cette section n'a tourné sur un compte AWS.

### La VM

- `t3.large` (2 vCPU, 8 Go), Amazon Linux 2023 ou Ubuntu 24.04, IP élastique, disque gp3 de 50 Go au moins.
- **2 Go de swap** (filet de sécurité pendant un build ou un pic) :
  `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab`
- **Groupe de sécurité** : 443 en entrée **depuis la prefix list gérée CloudFront seulement** (`com.amazonaws.global.cloudfront.origin-facing`), rien d'autre ; pas de 22 (administration par SSM Session Manager).
- **Rôle IAM de l'instance** : `AmazonSSMManagedInstanceCore`, et pour les certificats de l'origine `route53:GetChange`, `route53:ListHostedZonesByName`, `route53:ListResourceRecordSets`, `route53:ChangeResourceRecordSets` (limité à la zone). **IMDSv2 avec une limite de sauts de 2**, sinon Traefik, dans son conteneur, ne lit pas le rôle.

### Certificats

- **CloudFront** : un certificat générique `*.cadre.exemple.fr` (et `cadre.exemple.fr`) dans **ACM, région us-east-1** (seule région lue par CloudFront), validé par DNS dans Route 53.
- **Origine (la VM)** : le port 80 n'étant pas ouvert, Let's Encrypt passe par le DNS. Dans `spawner/.env` : `CADRE_ACME_DEFI=route53` (et `CADRE_ACME_ROUTE53_ZONE` si plusieurs zones portent ce nom), puis `./proxy.sh`. Traefik obtient alors un certificat par client, valable pour le nom que CloudFront transmet.

### La distribution CloudFront

- **Nom alternatif** `*.cadre.exemple.fr`, certificat ACM ci-dessus.
- **Origine** : `origine.cadre.exemple.fr` (enregistrement A vers l'IP élastique), HTTPS seulement, TLS 1.2, délai de lecture 60 s (flux du chat et du MCP).
- **En-tête personnalisé d'origine** `X-Cadre-Origine` = le secret (`openssl rand -hex 32`), le même que `CADRE_PROXY_ENTETE_SECRET` dans `spawner/.env` ; puis `./proxy.sh` et `./spawner.sh appliquer-tout`. Traefik répond 404 à toute requête qui ne le porte pas : contourner CloudFront ne mène nulle part, même si le groupe de sécurité était trop ouvert. Changer le secret : d'abord dans CloudFront, puis dans `.env` et appliquer (quelques secondes de 404 au plus).
- **Comportement par défaut** (`*`) : politique de cache `CachingDisabled`, politique de requête d'origine `AllViewer` (Host, cookies, `Authorization`, paramètres), toutes méthodes HTTP. C'est lui qui sert `/api`, `/auth`, `/mcp` et `/.well-known/*` : **jamais en cache**.
- **Fichiers statiques** : comportement `/_nuxt/*` avec `CachingOptimized` (fichiers nommés par leur empreinte, donc sans risque de servir un vieux fichier) et compression.
- **AWS WAF** : règles gérées `AWSManagedRulesCommonRuleSet` et `KnownBadInputsRuleSet`, IP reputation, et une limite de débit par IP (par exemple 1 000 requêtes / 5 min). Vérifier avec un import xlsx que la règle sur la taille du corps ne bloque pas les dépôts de fichiers ; sinon, exception sur les chemins de dépôt.
- **Route 53** : un enregistrement ALIAS `*.cadre.exemple.fr` vers la distribution (le nom du hub à part, voir plus bas).

### Le hub, publié lui aussi par CloudFront

Choix du porteur (12 déc.) : environnement de **démo** (le développement reste sur le poste), donc pas de tunnel ; le hub passe par la même distribution.

- `spawner/.env` : `CADRE_HUB_HOTE_PUBLIC=hub.cadre.exemple.fr` (port `CADRE_HUB_PORT_LOCAL`, 3100 par défaut), puis `./proxy.sh`. Traefik route ce nom vers le hub, qui tourne sur la VM hors Docker, avec le même en-tête secret et un certificat Let's Encrypt.
- `hub/.env` : `NODE_ENV=production`, `CADRE_HUB_AUTH=oidc`, `CADRE_HUB_HOTE=172.17.0.1` (passerelle Docker : joignable par Traefik, pas depuis Internet), `CADRE_HUB_URL_PUBLIQUE=https://hub.cadre.exemple.fr`. Dans l'appli Entra « Cadre hub », ajouter l'adresse de retour `https://hub.cadre.exemple.fr/auth/retour`.
- `spawner/.env` : `CADRE_HUB_URL=https://hub.cadre.exemple.fr` (les API des clients appellent le hub par CloudFront).
- Route 53 : `hub.cadre.exemple.fr` est couvert par l'ALIAS générique.
- **Protection** : la connexion OIDC (seul le rôle `cadre-operateurs` entre) et, dans WAF, une **limite de débit stricte sur ce nom** (règle à portée `Host = hub.cadre.exemple.fr`, par exemple 100 requêtes / 5 min par IP). Une liste d'IP autorisées reste possible en option, sans être nécessaire.

### Coût minimal

- Une seule `t3.large` ; **l'arrêter hors démo** (`aws ec2 stop-instances`) : seuls le disque et l'IP élastique restent facturés pendant l'arrêt. Au redémarrage, Docker relance le proxy et les stacks (`restart: unless-stopped`) ; relancer `./deployer.sh` pour la boucle du spawner et le hub.
- CloudFront, WAF et Route 53 coûtent peu à faible trafic ; le forfait à prix fixe ci-dessous peut les plafonner.

### Points encore ouverts

- **Adresse IP réelle** : derrière CloudFront, Traefik reprend `X-Forwarded-For` (réglé par le spawner quand le secret est posé). La limite de débit de l'API par IP reste à vérifier dans ce montage.

### Option à évaluer : forfaits CloudFront à prix fixe

AWS propose depuis novembre 2025 des forfaits mensuels sans dépassement qui **incluent WAF et le DNS Route 53** : Free (0 $), Pro (15 $), Business (200 $), Premium (1 000 $). Pro : 10 M de requêtes et 50 To par mois, 25 règles WAF, 10 comportements de cache. Avant de choisir, trois limites :

- un forfait couvre **une distribution et un seul domaine racine** : il faut vérifier que `*.cadre.exemple.fr` y passe ;
- les **politiques personnalisées** (requête d'origine, cache) ne sont que dans Business et Premium. Free et Pro n'ont que les politiques gérées : `AllViewer`, `CachingDisabled` et `CachingOptimized` suffisent a priori ;
- les distributions multi-locataires et les journaux en temps réel ne sont pas compatibles.

Sources : [annonce AWS](https://aws.amazon.com/about-aws/whats-new/2025/11/aws-flat-rate-pricing-plans), [guide CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html).

## Kubernetes

`CADRE_SPAWNER_PILOTE=kubernetes` : le chart est dans `k8s/cadre` (utilisé par défaut) ; il est aussi publié en OCI (`helm pull oci://ghcr.io/jhornecker/charts/cadre --version <version>`). Les nœuds doivent pouvoir tirer de GHCR (secret `imagePullSecrets` du namespace, ou registre miroir). Voir `k8s/README.md`, dont l'essai d'isolation entre deux clients.
