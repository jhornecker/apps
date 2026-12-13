# Cadre sur AWS avec Terraform : guide pas à pas

Ce dossier installe la plateforme multi-client de Cadre sur AWS, de deux façons au choix :

| Mode | Hub et spawner | Stacks des clients | Entrée |
| --- | --- | --- | --- |
| `lambda-ecs` (cible) | AWS Lambda, mêmes images Docker (Lambda Web Adapter) | ECS Fargate, une stack par client créée par le spawner | CloudFront + WAF → ALB interne |
| `kubernetes` | Pods dans EKS | Releases Helm (namespace `cadre-<code>`) créées par le spawner | CloudFront + WAF → ALB interne → ingress-nginx |

La VM (phase 1, démo) reste manuelle : voir `../paquet/README-VM.md`.

> **À lire d'abord : ce qui n'a jamais été lancé.** Rien de ce dossier n'a été exécuté contre un vrai compte AWS.
> Ce qui a été vérifié : `terraform validate` des quatre racines (Terraform 1.17.3, fournisseur AWS 6.75), `actionlint`
> des deux workflows, la compilation et les tests du spawner et du hub (le pilote ECS est testé avec un faux AWS en
> mémoire), et le démarrage du spawner compilé en mode Lambda sur un poste. Les images Docker du hub et du spawner
> n'ont pas été construites ici (pas de Docker). Attendez-vous à quelques corrections au premier `apply` : la
> section 13 liste les erreurs les plus probables.

---

## Sommaire

1. Ce que Terraform crée, et ce qu'il ne crée pas
2. Prérequis
3. Amorçage (une fois, sur votre poste)
4. Régler GitHub : environnement, variables, secret
5. Appliquer « communs » (dépôts d'images ECR)
6. Publier une version des images
7. Mode `lambda-ecs`
8. Mode `kubernetes`
9. Vérifier après un apply
10. Coûts
11. Limites connues
12. Tout détruire
13. Dépannage
14. Lancer Terraform sur votre poste plutôt qu'en CI

---

## 1. Ce que Terraform crée, et ce qu'il ne crée pas

Quatre racines, chacune avec son propre état :

```
terraform/
  amorcage/          (état LOCAL)  bucket S3 de l'état, fournisseur OIDC GitHub, rôles cadre-github-plan / -apply
  communs/           (état S3)     6 dépôts ECR (api, front, mcp, rendu, hub, spawner) + rôle cadre-github-ecr
  modes/lambda-ecs/  (état S3)     réseau, EFS, ALB interne, CloudFront + WAF, DNS, cluster ECS, Lambdas hub et spawner
  modes/kubernetes/  (état S3)     réseau, EFS, ALB interne, CloudFront + WAF, DNS, EKS, ingress-nginx, hub et spawner
  modules/           reseau, stockage, entree, bordure (communs aux deux modes)
```

**Terraform ne crée aucune ressource de client.** Le hub dépose une demande, le spawner crée la stack, puis la supprime.
Sous ECS, il crée un service par brique, un groupe de sécurité par brique, un rôle de tâche, des points d'accès EFS, un
secret Secrets Manager et des règles d'ALB. Ces ressources portent l'étiquette `cadre-client=<code>`. Sous Kubernetes,
il crée un namespace et une release Helm. D'où la règle de la section 12 : supprimez les clients avant de détruire.

**Un seul mode à la fois par domaine.** Les deux modes publient `*.<domaine>` sur CloudFront, et deux distributions ne
peuvent pas porter le même nom. Pour les essayer côte à côte, donnez à l'un un autre `domaine` et un autre `nom`.

Chemin d'une requête (les deux modes) :

```
navigateur ─https─▶ CloudFront (WAF, certificat *.domaine us-east-1)
                      │  ajoute l'en-tête secret X-Cadre-Origine
                      ▼  origine VPC (l'ALB n'a pas d'adresse publique)
                    ALB interne (certificat *.domaine régional, règle : hôte + en-tête secret, sinon 404)
                      ├─ lambda-ecs : hub.<domaine> → Lambda du hub ; <code>.<domaine> → services Fargate du client
                      └─ kubernetes : *.<domaine> → ingress-nginx (NodePort 30080) → Ingress du client ou du hub
```

## 2. Prérequis

Sur AWS :

- Un compte AWS, et un accès administrateur pour l'amorçage (utilisateur IAM ou AWS IAM Identity Center).
- Un domaine dont la **zone hébergée Route 53 existe** dans ce compte. Notez son identifiant (`Z…`) :
  console Route 53 > Hosted zones, ou :
  ```bash
  aws route53 list-hosted-zones --query 'HostedZones[].[Name,Id]' --output table
  ```
  Si le domaine est acheté ailleurs, faites pointer ses serveurs de noms vers ceux de la zone (enregistrement NS).

Sur votre poste, pour l'amorçage seulement :

- AWS CLI v2 : `aws --version` (installation : https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
- Terraform 1.10 ou plus (testé avec 1.17.3) : `terraform version`
- `openssl`, `age` (`brew install age` ou `apt install age`), `git`.

Sur GitHub :

- Être administrateur du dépôt `jhornecker/apps`, pour les environnements, les variables et les secrets.

## 3. Amorçage (une fois, sur votre poste)

L'amorçage crée ce dont la CI a besoin pour se connecter à AWS **sans aucune clé stockée sur GitHub** :

- le bucket S3 de l'état Terraform, versionné, chiffré et privé ;
- le fournisseur OIDC de GitHub ;
- deux rôles :
  - `cadre-github-plan` : lecture seule, depuis toute branche ou PR ;
  - `cadre-github-apply` : administrateur, seulement depuis l'environnement GitHub `aws-production`, donc après votre approbation.

### 3.1 Se connecter à AWS en administrateur

```bash
aws configure sso          # ou : aws configure (clé d'un utilisateur IAM administrateur)
export AWS_PROFILE=<votre-profil>
aws sts get-caller-identity   # doit afficher votre compte
```

### 3.2 Lancer l'amorçage

```bash
cd cadre-archi-entreprise/infrastructure/terraform/amorcage
terraform init
terraform apply -var region=eu-west-3
```

Tapez `yes`. Notez les sorties :

```bash
terraform output
# bucket_etat = "cadre-tfstate-123456789012"
# region      = "eu-west-3"
# role_plan   = "arn:aws:iam::123456789012:role/cadre-github-plan"
# role_apply  = "arn:aws:iam::123456789012:role/cadre-github-apply"
```

L'état de l'amorçage reste dans `amorcage/terraform.tfstate`, sur votre poste. Gardez ce fichier. Il ne contient aucun
secret, et il est ignoré par git. Si vous le perdez, les ressources restent en place. On les réimporte avec
`terraform import`, ou on les gère à la main.

Si le fournisseur OIDC de GitHub existe déjà dans le compte, l'apply échoue sur `EntityAlreadyExists`. Importez-le :

```bash
terraform import aws_iam_openid_connect_provider.github \
  arn:aws:iam::<compte>:oidc-provider/token.actions.githubusercontent.com
terraform apply
```

### 3.3 Les politiques de confiance (pour information, ou pour créer les rôles à la main)

Rôle `cadre-github-plan`, endossable depuis n'importe quelle branche ou PR du dépôt :

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::<compte>:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
      "StringLike":   { "token.actions.githubusercontent.com:sub": "repo:jhornecker/apps:*" }
    }
  }]
}
```

Politiques attachées : `ReadOnlyAccess` (gérée par AWS), plus l'écriture des seuls fichiers de verrou `*.tflock` dans le bucket d'état.

Rôle `cadre-github-apply`, endossable **seulement** par un job qui tourne dans l'environnement `aws-production` :

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::<compte>:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:jhornecker/apps:environment:aws-production"
      }
    }
  }]
}
```

Politique attachée : `AdministratorAccess`. Terraform crée des rôles IAM, un cluster, une distribution… : un droit plus
étroit est possible, mais long à tenir à jour. La protection est l'approbation obligatoire de l'environnement.

Le rôle `cadre-github-ecr` (section 5) a la même forme. Son `sub` est limité aux tags `cadre-v*` et aux branches
`develop-cadre` et `lot/infrastructure-multi-client`. Ses droits se limitent à pousser dans les 6 dépôts ECR.

### 3.4 Préparer la clé age du spawner (une fois)

Le spawner chiffre les secrets de chaque client avec SOPS et age, comme sur la VM. Créez sa clé :

```bash
age-keygen -pq=false -o cadre-spawner.age.txt   # -pq=false : clé classique ; les age récents créent par défaut une clé post-quantique (age1pq1…), refusée par Terraform et non gérée par sops 3.9.4
grep 'public key' cadre-spawner.age.txt   # age1… : la clé publique (destinataire)
```

Si `age-keygen` répond « flag provided but not defined: -pq », votre version est ancienne et crée déjà une clé classique : relancez sans l'option. Gardez ce fichier hors du dépôt, par exemple dans un gestionnaire de mots de passe. Il ira dans Secrets Manager à la section 7.3.

## 4. Régler GitHub : environnement, variables, secret

### 4.1 L'environnement protégé `aws-production`

GitHub > dépôt `jhornecker/apps` > **Settings > Environments > New environment** :

1. Nom : `aws-production`, exactement (c'est le `sub` du rôle d'apply).
2. **Required reviewers** : cochez, ajoutez-vous. Chaque apply ou destroy attendra votre clic « Approve ».
3. **Deployment branches and tags** : « Selected branches and tags », puis ajoutez `develop-cadre` et
   `lot/infrastructure-multi-client`. Un apply lancé depuis une autre branche sera refusé.
4. Laissez « Prevent self-review » décoché si vous êtes seul.

### 4.2 Les variables (Settings > Secrets and variables > Actions > onglet **Variables** > New repository variable)

Une par une :

| Variable | Valeur | D'où elle vient |
| --- | --- | --- |
| `AWS_REGION` | `eu-west-3` | votre choix à l'amorçage |
| `CADRE_TF_BUCKET` | `cadre-tfstate-123456789012` | sortie `bucket_etat` de l'amorçage |
| `AWS_ROLE_PLAN` | `arn:aws:iam::…:role/cadre-github-plan` | sortie `role_plan` |
| `AWS_ROLE_APPLY` | `arn:aws:iam::…:role/cadre-github-apply` | sortie `role_apply` |
| `AWS_ROLE_ECR` | `arn:aws:iam::…:role/cadre-github-ecr` | sortie `role_publication` de « communs » (section 5), **à poser après** |
| `CADRE_TF_MODE` | `lambda-ecs` ou `kubernetes` | mode planifié automatiquement sur les PR |
| `CADRE_DOMAINE` | `cadre.exemple.fr` | votre domaine de base (zone Route 53) |
| `CADRE_ZONE_ROUTE53_ID` | `Z0123456789ABCDEFGHIJ` | section 2 |
| `CADRE_VERSION_IMAGES` | `2026.12.18` | la version publiée à la section 6, **à poser après** |
| `CADRE_AGE_DESTINATAIRES` | `age1…` | la clé **publique** age du spawner (`grep 'public key' cadre-spawner.age.txt`), non secrète : le hub s'en sert pour chiffrer les secrets d'un nouveau client |
| `CADRE_DOMAINES_OPERATEUR` | `["atic-si.com"]` | format liste JSON ; domaines admis chez tous les clients |
| `CADRE_CHARGEMENT` | `inactif` (défaut) ou `actif` | facultatif : verrou du chargement d'un jeu de données (Paramétrage), rendu vers l'API de TOUS les clients. Laisser `inactif` en production |
| `CADRE_IP_OPERATEURS` | `[]` ou `["203.0.113.10/32"]` | facultatif : n'ouvrir le hub qu'à ces IP (WAF) |
| `CADRE_ADMINISTRATEURS_EKS` | `["arn:aws:iam::…:user/moi"]` | mode kubernetes : qui peut lancer `kubectl` |

### 4.3 Le secret (onglet **Secrets** > New repository secret)

Un seul secret :

| Secret | Valeur |
| --- | --- |
| `CADRE_ENTETE_ORIGINE` | sortie de `openssl rand -hex 32` (64 caractères) |

CloudFront ajoute cet en-tête à chaque requête. L'ALB refuse (404) toute requête qui ne le porte pas. Ne le
réutilisez nulle part ailleurs. Pour le changer, mettez à jour le secret puis relancez un apply du mode. Les règles des
clients ECS sont réalignées au prochain `appliquer` de chaque client.

## 5. Appliquer « communs » (dépôts d'images ECR)

1. GitHub > **Actions > cadre-terraform > Run workflow**.
2. Branche : `lot/infrastructure-multi-client` (ou `develop-cadre` une fois fusionnée) ; racine : `communs` ; action : `plan`.
3. Lisez le plan dans le résumé du job : 6 dépôts, leurs politiques de cycle de vie, et un rôle.
4. Relancez avec action : `apply`. Le job `appliquer` attend : cliquez **Review deployments > Approve**.
5. Copiez la sortie `role_publication` dans la variable `AWS_ROLE_ECR` (section 4.2).

## 6. Publier une version des images

Le workflow `cadre-publication` construit les 6 images sur GHCR, puis les copie dans ECR (même empreinte) dès que `AWS_ROLE_ECR` est posée :

```bash
git tag cadre-v2026.12.18
git push origin cadre-v2026.12.18
```

Ou GitHub > Actions > cadre-publication > Run workflow, version `2026.12.18`. Laissez `arm64` décoché : Lambda et
Fargate tourneront en x86_64 (variable Terraform `architecture`, par défaut `X86_64`).

Vérifiez :

```bash
aws ecr describe-images --repository-name cadre/cadre-hub --query 'imageDetails[].imageTags' --output text
```

Puis posez la variable `CADRE_VERSION_IMAGES=2026.12.18`. Les tags ECR sont immuables : une version publiée ne change
plus. Pour corriger, publiez-en une nouvelle.

## 7. Mode `lambda-ecs`

### 7.1 Plan puis apply

Actions > cadre-terraform > Run workflow : racine `lambda-ecs`, action `plan`. Relisez. Comptez environ 90 ressources :
VPC, NAT, points de terminaison, EFS, ALB, certificats, WAF, CloudFront, cluster ECS, deux Lambdas, rôles.

Relancez en `apply` et approuvez. Comptez 15 à 25 minutes : CloudFront et la validation des certificats sont les plus longs.

Sorties utiles (résumé du job) : `url_hub`, `secret_hub`, `secret_spawner`, `fonction_spawner`, `cluster_ecs`.

### 7.2 L'application Entra du hub

Dans l'application Entra « Cadre hub », celle de votre essai sur le Mac, ajoutez le Redirect URI (plateforme Web) :

```
https://hub.<votre-domaine>/connexion/retour
```

### 7.3 Remplir les secrets de la plateforme

Terraform crée les secrets **vides**. Leurs valeurs ne passent jamais par Terraform, ni par son état, ni par GitHub.

Secret du spawner (clé age de la section 3.4) :

```bash
CLE=$(grep -v '^#' cadre-spawner.age.txt)
PUB=$(grep 'public key' cadre-spawner.age.txt | sed 's/.*: //')
aws secretsmanager put-secret-value --secret-id cadre/plateforme/spawner \
  --secret-string "$(jq -n --arg k "$CLE" --arg p "$PUB" '{SOPS_AGE_KEY:$k, SOPS_AGE_RECIPIENTS:$p}')"
```

Secret du hub : mêmes clés que `hub/.env`, en JSON. Une clé qui finit par `__FICHIER` est écrite dans un fichier
(0600), et la variable reçoit le chemin de ce fichier : c'est ainsi que passe le certificat du hub.

```bash
cat > /tmp/hub.json <<'JSON'
{
  "CADRE_HUB_SESSION_CLE": "<openssl rand -base64 48>",
  "CADRE_HUB_OIDC_ISSUER": "https://login.microsoftonline.com/<tenant>/v2.0",
  "CADRE_HUB_OIDC_CLIENT_ID": "<id de l'appli Cadre hub>",
  "CADRE_HUB_OIDC_CLIENT_SECRET": "<secret de l'appli Cadre hub>",
  "CADRE_HUB_OIDC_CLAIM": "roles",
  "CADRE_HUB_OIDC_ROLE": "cadre-operateurs",
  "CADRE_HUB_ENTRA_TENANT": "<tenant>",
  "CADRE_HUB_ENTRA_CLIENT_ID": "<id de l'appli Cadre hub>",
  "CADRE_HUB_ENTRA_EMETTEUR": "<domaine>.onmicrosoft.com",
  "CADRE_HUB_CIAM_ISSUER": "https://login.microsoftonline.com/<tenant>/v2.0",
  "CADRE_HUB_ENTRA_CERTIFICAT__FICHIER": "-----BEGIN PRIVATE KEY-----\n…\n-----END CERTIFICATE-----\n"
}
JSON
aws secretsmanager put-secret-value --secret-id cadre/plateforme/hub --secret-string file:///tmp/hub.json
shred -u /tmp/hub.json 2>/dev/null || rm -P /tmp/hub.json
```

Pour mettre le PEM dans le JSON sans casser les retours à la ligne :
`jq -Rs . < hub.pem`, puis collez la valeur entre guillemets.

Les Lambdas lisent leur secret **au démarrage**. Après un changement, forcez un redémarrage :

```bash
aws lambda update-function-configuration --function-name cadre-hub \
  --description "secrets $(date +%s)"
aws lambda update-function-configuration --function-name cadre-spawner \
  --description "secrets $(date +%s)"
```

### 7.4 Créer un premier client

Ouvrez `https://hub.<domaine>`, connectez-vous, puis « Nouveau client ». Choisissez **Hébergement : AWS ECS Fargate**.
Le hub dépose la demande et réveille le spawner. Le planificateur relance aussi le spawner toutes les 5 minutes. Le
client répond sur `https://<code>.<domaine>` quand les 3 services sont stables. Comptez 3 à 6 minutes : tirage des
images, puis contrôles de santé.

## 8. Mode `kubernetes`

### 8.1 Plan puis apply

Même chose qu'en 7.1, avec la racine `kubernetes`. Comptez 20 à 30 minutes : le cluster EKS est le plus long. Si le
premier apply échoue sur les ressources Kubernetes (`ingress-nginx`, namespace…), relancez-le. Il arrive que le cluster
ne réponde pas encore quand Terraform les crée.

### 8.2 Accéder au cluster

Votre ARN doit être dans `CADRE_ADMINISTRATEURS_EKS`. Ensuite :

```bash
aws eks update-kubeconfig --region eu-west-3 --name cadre
kubectl get nodes
kubectl -n cadre-plateforme get pods
```

### 8.3 Secrets du hub et du spawner

Ici, ce sont des Secrets Kubernetes, chiffrés par KMS dans le cluster :

```bash
kubectl -n cadre-plateforme create secret generic cadre-spawner \
  --from-literal=SOPS_AGE_KEY="$(grep -v '^#' cadre-spawner.age.txt)" \
  --from-literal=SOPS_AGE_RECIPIENTS="$(grep 'public key' cadre-spawner.age.txt | sed 's/.*: //')"
kubectl -n cadre-plateforme create secret generic cadre-hub --from-env-file=hub.env
kubectl -n cadre-plateforme rollout restart deploy/cadre-hub deploy/cadre-spawner
```

`hub.env` reprend les mêmes clés que le JSON de la section 7.3, au format `CLE=valeur`. Pour le certificat, montez
plutôt un volume : la clé `__FICHIER` n'est lue qu'en Lambda.

### 8.4 Créer un premier client

Comme en 7.4, mais avec **Hébergement : Kubernetes**. Vérifiez :
`kubectl get ns | grep cadre-`, puis `kubectl -n cadre-<code> get pods,ingress,networkpolicy`.

## 9. Vérifier après un apply

```bash
D=cadre.exemple.fr
# DNS et certificat
dig +short hub.$D
curl -sI https://hub.$D/sante | head -1                 # HTTP/2 200
# L'ALB n'est pas joignable sans CloudFront (aucune adresse publique) : rien à tester de l'extérieur.
# WAF : la limite du hub (300 requêtes / 5 min / IP par défaut)
for i in $(seq 1 400); do curl -s -o /dev/null -w '%{http_code}\n' https://hub.$D/sante; done | sort | uniq -c
```

Mode `lambda-ecs` :

```bash
aws lambda invoke --function-name cadre-spawner --invocation-type Event /dev/null   # réveil manuel
aws logs tail /aws/lambda/cadre-spawner --since 10m
aws logs tail /aws/lambda/cadre-hub --since 10m
aws ecs list-services --cluster cadre
aws ecs describe-services --cluster cadre --services cadre-<code>-front \
  --query 'services[0].[runningCount,desiredCount,deployments[0].rolloutState]'
aws logs tail /cadre/clients --log-stream-name-prefix <code>/api --since 10m
```

Mode `kubernetes` :

```bash
kubectl -n cadre-plateforme logs deploy/cadre-spawner --tail=50
kubectl -n ingress-nginx get pods
kubectl get pvc -A
```

Isolation entre clients, à tester quand deux clients existent :

- `lambda-ecs` : les groupes de sécurité d'un client ne citent que ses propres groupes, plus l'ALB, l'EFS et les points
  de terminaison. Le rôle de tâche d'un client ne monte que ses points d'accès EFS. Pour le vérifier :
  `aws iam get-role-policy --role-name cadre-<code>-tache --policy-name efs-du-client`.
- `kubernetes` : `../k8s/essai-isolation.sh` (refus attendu d'un namespace vers l'autre).

## 10. Coûts

Ordres de grandeur en eu-west-3 (Paris), hors taxes et hors offre gratuite, au 12 décembre 2026. Vérifiez sur
https://calculator.aws avant de laisser tourner.

**Socle commun aux deux modes**, avec `haute_disponibilite = false` :

| Poste | Par mois |
| --- | --- |
| Passerelle NAT (1) + données | ~ 35 à 40 $ |
| 4 points de terminaison d'interface (1 zone) | ~ 32 $ |
| ALB interne | ~ 18 $ + trafic |
| WAF (1 ACL, ~6 règles, 1 M requêtes) | ~ 12 $ |
| CloudFront | quelques $ pour une démo |
| Route 53, Secrets Manager, EFS, journaux | ~ 3 $ |
| **Socle** | **~ 100 $** |

**`lambda-ecs`** : les Lambdas du hub et du spawner coûtent presque rien (quelques centimes). Chaque client actif coûte
le temps Fargate de ses 3 ou 4 services, selon les ressources de son `client.yaml`. Avec les valeurs par défaut (front
0,5 vCPU et 1 Go, api 1 vCPU et 2 Go, rendu 0,5 vCPU et 1 Go), comptez **~ 80 à 90 $ par client et par mois**. Un
client « arrêté » depuis le hub ne coûte que son stockage EFS.

**`kubernetes`** : le plan de contrôle EKS coûte ~ 73 $. Deux nœuds t3.large à la demande coûtent ~ 140 $ (~ 55 $ en
Spot avec `noeuds_spot = true`). Un nœud t3.large porte environ 3 clients. Les volumes EBS coûtent ~ 1 $ par client.
**Total ~ 310 $ par mois pour environ 6 clients.**

Pour une démo de quelques jours : `apply`, démo, puis section 12. Le socle seul revient à ~ 3 à 4 $ par jour.

## 11. Limites connues

Pas testé, ou pas fait :

- **Jamais exécuté contre AWS** : premier apply attendu avec des corrections (section 13).
- **Images hub et spawner** non construites ici. La base est `node:22-bookworm-slim`. Sont ajoutés : le Lambda Web
  Adapter 0.9.1, sops 3.9.4 et age 1.2.1 (sommes de contrôle vérifiées à la construction), kubectl 1.31.4 et helm 3.16.4.
- **Jeux de démonstration** (`donnees_depart: demo-…`) : non disponibles sur AWS. Le spawner attend les seeds sous
  `/jeux/<nom>` sur l'EFS (ECS) ou dans un PVC `jeu-<nom>` (Kubernetes), et rien ne les y dépose encore. Créez les
  clients avec `donnees_depart: aucun`.
- **Délai du hub** : CloudFront attend l'origine 60 s au plus. La création d'une application Entra (F10), avec ses
  réessais de réplication, peut dépasser ce délai. Si la page tombe en erreur 504, rechargez la fiche : la création
  continue côté Lambda (délai 60 s) et l'anti-doublon empêche une seconde application.
- **Droits du spawner** : sous ECS, ils sont bornés par des noms (`cadre/clients/*`, `/cadre-clients/`), par la limite
  de permissions des rôles et par l'étiquette `cadre-client` pour modifier ou supprimer un groupe de sécurité. La
  création de règles d'ALB et de services ECS reste ouverte dans le compte. Sous Kubernetes, le spawner a `cluster-admin`.
- **Plateforme Kubernetes** : le namespace `cadre-plateforme` n'a pas de NetworkPolicy. Les clients en ont (chart).
- **IP réelle** des visiteurs : la limite de débit de l'API Cadre voit l'adresse de l'ALB. Le WAF limite par IP réelle à l'entrée.
- **Changement d'en-tête secret** : les règles d'ALB des clients ECS ne sont réalignées qu'au prochain « appliquer » de chaque client.
- **Sessions S3** : le bucket est créé, mais le hub n'en a pas besoin aujourd'hui. Sa session est un cookie chiffré,
  sans état côté serveur.

## 12. Tout détruire

Dans cet ordre :

1. **Supprimez chaque client depuis le hub** (fiche > Supprimer). Sinon, les services ECS, leurs groupes de sécurité et
   leurs règles d'ALB, ou les volumes EBS sous Kubernetes, empêchent la suppression du VPC.
   Pour vérifier qu'il ne reste rien :
   ```bash
   aws resourcegroupstaggingapi get-resources --tag-filters Key=cadre-client \
     --query 'ResourceTagMappingList[].ResourceARN'
   ```
2. Actions > cadre-terraform : racine du mode, action `destroy`, puis approuver. Les volumes EBS des clients Kubernetes
   sont en `Retain` : supprimez-les à la main après vérification
   (`aws ec2 describe-volumes --filters Name=tag-key,Values=kubernetes.io/created-for/pvc/name`).
3. Si vous abandonnez AWS : videz les dépôts ECR, puis lancez `destroy` sur `communs` :
   ```bash
   for b in api front mcp rendu hub spawner; do
     aws ecr batch-delete-image --repository-name cadre/cadre-$b \
       --image-ids "$(aws ecr list-images --repository-name cadre/cadre-$b --query 'imageIds' --output json)"
   done
   ```
4. Amorçage, en dernier, sur votre poste. Le bucket d'état est protégé (`prevent_destroy`) : retirez cette ligne,
   videz le bucket (toutes ses versions), puis `terraform destroy`.

Les secrets Secrets Manager restent récupérables 7 jours après destruction. Pour recréer immédiatement un secret de
même nom : `aws secretsmanager delete-secret --secret-id <nom> --force-delete-without-recovery`.

## 13. Dépannage

| Symptôme | Cause probable | Que faire |
| --- | --- | --- |
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` | `sub` refusé | apply lancé hors de l'environnement `aws-production`, ou depuis une branche non autorisée (4.1) ; pour la publication, ref absente de `refs_publication` (communs) |
| `Error acquiring the state lock` | un autre passage tourne, ou un passage interrompu | attendre ; sinon `terraform force-unlock <id>` en local (section 14) |
| Lambda : `Source image … does not exist` | image absente d'ECR | section 6 avant le mode ; vérifier `CADRE_VERSION_IMAGES` |
| Lambda : `image manifest … media type … not supported` | index d'image avec attestations | republier sans `arm64` ; le workflow pousse hub et spawner sans attestation |
| Certificat bloqué en « Pending validation » | zone Route 53 pas celle du domaine, ou serveurs de noms non délégués | `dig NS <domaine>` doit donner les serveurs de la zone |
| CloudFront : `CNAMEAlreadyExists` | l'autre mode ou une autre distribution porte `*.<domaine>` | un seul mode par domaine (section 1) |
| `aws_cloudfront_vpc_origin` en échec | le VPC doit avoir une passerelle Internet ; l'ALB doit être interne | c'est le cas ici ; relancer après 5 min (propagation) |
| 502 ou 504 sur `hub.<domaine>` | Lambda du hub en erreur au démarrage (secret mal formé, OIDC) | `aws logs tail /aws/lambda/cadre-hub` ; message « Secret de démarrage… » ou « Configuration invalide… » |
| 404 « Introuvable » sur un client | règle d'ALB absente (spawner pas passé) ou en-tête différent | réveil manuel (section 9), journaux du spawner ; vérifier `CADRE_ENTETE_ORIGINE` |
| Service ECS en boucle `CannotPullContainerError` | le rendu n'a pas joint ECR | les points de terminaison `ecr.api`, `ecr.dkr`, S3 existent-ils ? (module réseau) |
| Service ECS : `ResourceInitializationError … secrets` | rôle d'exécution, ou point de terminaison Secrets Manager | `aws iam get-role-policy --role-name cadre-execution-taches --policy-name secrets-clients` |
| Montage EFS refusé (`access denied by server`) | rôle sans `ClientMount`, ou montage sans point d'accès | la politique du système de fichiers exige TLS et un point d'accès (module stockage) |
| Spawner : `Pilote ecs : variables manquantes` | fonction lancée sans les variables de Terraform | relancer un apply du mode |
| Spawner : `Déchiffrement SOPS impossible` | secret du spawner vide ou clé différente | section 7.3, puis forcer le redémarrage |
| `kubectl` : `You must be logged in to the server` | ARN absent de `CADRE_ADMINISTRATEURS_EKS` | ajouter l'ARN, puis apply |
| Ressources Kubernetes en échec au premier apply | cluster pas encore prêt | relancer l'apply |

## 14. Lancer Terraform sur votre poste plutôt qu'en CI

Possible, avec vos identifiants d'administrateur :

```bash
cd cadre-archi-entreprise/infrastructure/terraform/modes/lambda-ecs
terraform init -backend-config="bucket=cadre-tfstate-<compte>" -backend-config="region=eu-west-3"
cp exemple.tfvars terraform.tfvars && $EDITOR terraform.tfvars   # ignoré par git
export TF_VAR_entete_origine='<même valeur que le secret GitHub>'
terraform plan -out=plan.tfplan
terraform apply plan.tfplan
```

L'état est le même que celui de la CI, dans le même bucket et derrière le même verrou : poste et CI se succèdent sans conflit.
