# Déployer Cadre pour plusieurs clients

Ce guide va de zéro jusqu'à une stack qui tourne. Il a été validé sur un Mac le 11 décembre, avec un tenant Entra classique.
Le fonctionnement interne (Kubernetes, isolation, format du registre) est dans [REFERENCE.md](REFERENCE.md).

**Pas encore fait ou pas vérifié :**

- La publication sur GHCR (images + paquet d'installation, workflow `cadre-publication`) est écrite mais n'a jamais tourné. D'ici là, on construit les images sur le poste (étape 4). Installation d'une VM sans clone : `paquet/README-VM.md`.
- AWS sans VM : `terraform/README.md` (deux modes, au choix : hub et spawner en Lambda avec les clients en ECS Fargate, ou tout sur EKS ; CloudFront + WAF ; CI GitHub par OIDC). Jamais lancé contre un vrai compte AWS.
- Rien n'a tourné sur une vraie VM.
- Sur un tenant classique, créer un compte depuis Cadre ne marche pas. Il faut inviter la personne dans Entra (étape 2.3).
- La colonne « Dernière connexion » reste à « Jamais ».

---

## 0. Qui fait quoi

```
navigateur ──https──► Traefik (proxy, seul exposé, ports 80/443)
                         │  route selon le nom : acme.localhost → front d'acme, beta.localhost → front de beta
                         ▼
                 stack « cadre-acme » : front ─► api ─► rendu      (réseau interne, rien d'autre n'est exposé)
                                                  │
                                                  └─► hub (écran Utilisateurs) ─► Microsoft Graph

opérateur ──► hub (http://localhost:3100) ──écrit une demande──► registre ◄──lit── spawner « veiller » ──► Docker
```

| Pièce | Rôle | Où |
|---|---|---|
| **Appli Entra « Cadre <client> »** | Connexion des utilisateurs du client et leurs rôles | Une par client, dans Entra |
| **Appli Entra « Cadre hub »** | Connexion des opérateurs au hub, et droits Graph pour gérer les comptes | Une seule, dans Entra |
| **Spawner** (`./spawner.sh`) | Seul à piloter Docker : crée, relance, sauvegarde les stacks | `infrastructure/spawner` |
| **Hub** | Site web de l'opérateur : liste des clients, création, domaines, personnes | `infrastructure/hub` |
| **Proxy Traefik** | Reçoit tout le trafic et l'envoie au bon client | Lancé par `./proxy.sh` |
| **Registre** | Dossier partagé par le hub et le spawner (descripteurs, secrets chiffrés, état) | `~/cadre-registre` (Mac) ou `/srv/cadre` (VM) |

---

## 1. Prérequis (une fois)

```sh
brew install node@22 sops age        # Node 22.6 ou plus
# Docker Desktop installé et lancé
```

Clé de chiffrement des secrets (une fois par machine) :

```sh
mkdir -p ~/cadre-registre ~/.config/sops/age
age-keygen -pq=false -o ~/.config/sops/age/keys.txt   # clé classique (les age récents créent par défaut une clé post-quantique, que sops ne gère pas) ; affiche la clé publique « age1… » : la noter
cat > ~/cadre-registre/.sops.yaml <<'YAML'
creation_rules:
  - path_regex: .*secrets.*\.yaml$
    age: age1…ta-clé-publique
YAML
```

---

## 2. L'appli Cadre dans Entra (une par client)

**Par défaut, le hub la crée tout seul** (« Créer l'application dans Entra » dans le formulaire Nouveau client) : redirection, scope, 5 rôles, adresse dans le jeton, attribution obligatoire, secret chiffré, rôle Architecte au premier architecte. Il ne reste qu'à cliquer **Donner le consentement (admin du tenant)** sur la fiche du client. Il faut pour cela le droit `Application.ReadWrite.OwnedBy` sur l'appli du hub (étape 3) ; le premier architecte doit déjà exister dans le tenant (2.3).

La suite de cette section ne sert que pour une **application existante** ou la ligne de commande. Sur https://entra.microsoft.com › **App registrations** › **+ New registration**.

### 2.1 L'inscription

| Écran | Quoi faire |
|---|---|
| **Register** | Name `Cadre acme`. *Accounts in this organizational directory only*. Redirect URI **Web** : `https://acme.localhost/auth/retour` (sur une VM : `https://<url du client>/auth/retour`). Noter **Application (client) ID** et **Directory (tenant) ID**. |
| **Certificates & secrets** | **+ New client secret**. Copier tout de suite la colonne **Value** (pas *Secret ID*). |
| **Expose an API** | **Application ID URI** › **Add** › garder `api://<client_id>` › **Save**. Puis **+ Add a scope** : nom `acces`, *Admins only*, **Enabled**. |
| **App roles** | 5 rôles, *Users/Groups*, cochés *enabled*. **Value** exactement : `architecte`, `decideur`, `porteur`, `lecteur`, `responsable_production`. |
| **Token configuration** | **+ Add optional claim** › **Access** › `email`. Accepter la permission Graph `email` si proposée. |
| **Manifest** | `requestedAccessTokenVersion` : `2`. |
| **API permissions** | Microsoft Graph, *Delegated* : `openid`, `profile`, `email`, `offline_access`. Puis **Grant admin consent**. |

### 2.2 Qui a le droit d'entrer

**Enterprise applications** › `Cadre acme` :

- **Properties** › **Assignment required?** = **Yes** (sinon une personne sans rôle entre et voit l'écran « Accès refusé »).
- **Users and groups** › **+ Add user/group** › une personne + un rôle (au moins un `Architecte`).

### 2.3 Une personne d'un autre domaine (tenant classique)

**Users** › **+ New user** › **Invite external user** avec son adresse pro, puis lui donner un rôle (2.2). « New user » tout court ne propose que les adresses du tenant.

### 2.4 Les valeurs à reporter

| Valeur | Va dans |
|---|---|
| Tenant ID | `issuer` du descripteur : `https://login.microsoftonline.com/<TENANT_ID>/v2.0` |
| Client ID | `client_id`, `audience` et `scopes` du descripteur (`api://<CLIENT_ID>/acces`) |
| Secret (Value) | `CADRE_OIDC_CLIENT_SECRET` de `secrets.yaml` |

---

## 3. Créer l'appli du hub dans Entra (une seule fois)

Même tenant, **+ New registration**.

| Écran | Quoi faire |
|---|---|
| **Register** | Name `Cadre hub`. Redirect URI **Web** : `http://localhost:3100/connexion/retour` (VM : `https://<hub>/connexion/retour`). Noter le **Client ID**. |
| **Certificates & secrets** | Nouveau secret, copier la **Value**. |
| **App roles** | Un rôle, Value `cadre-operateurs`, *Users/Groups*. |
| **Enterprise applications** › `Cadre hub` › **Users and groups** | Se donner le rôle `cadre-operateurs`. |
| **API permissions** › **+ Add a permission** › Microsoft Graph › **Application permissions** (pas *Delegated*) | `User.ReadWrite.All`, `AppRoleAssignment.ReadWrite.All`, `Application.Read.All`, `Application.ReadWrite.OwnedBy` (création automatique des applis clients). Puis **Grant admin consent** : la colonne Status doit être verte pour les quatre. |

Ces droits portent sur tout le tenant : seul le hub les a, jamais une stack client. `Application.ReadWrite.OwnedBy` ne permet de modifier ou supprimer que les applis créées par le hub ; supprimer un client dans le hub supprime son appli (corbeille Entra, 30 jours).

Pour vérifier les droits : `cd infrastructure/hub && npm run diagnostic -- <client_id de Cadre acme> <domaine>`. La commande affiche les rôles présents dans le jeton du hub et le code d'erreur Graph s'il y en a un.

### 3 bis. Sécuriser l'appli du hub (recommandé)

**Pourquoi.** `AppRoleAssignment.ReadWrite.All` en droit d'application permet au hub de s'attribuer n'importe quel rôle, y compris sur Microsoft Graph lui-même, donc de devenir administrateur du tenant. Aujourd'hui, celui qui vole `hub/.env` (secret en clair) a ce pouvoir. Deux mesures, indépendantes :

**1. Certificat au lieu du secret.** La clé privée reste sur la machine du hub. Rien de réutilisable ne passe sur le réseau, et le certificat se révoque dans Entra.

```sh
cd infrastructure/hub
openssl req -x509 -newkey rsa:2048 -nodes -keyout hub.key -out hub.crt -days 365 -subj "/CN=cadre-hub"
cat hub.key hub.crt > hub.pem && chmod 600 hub.pem && rm hub.key
```

Dans l'appli `Cadre hub` › **Certificates & secrets** › **Certificates** › **Upload** : `hub.crt`. Dans `hub/.env` : `CADRE_HUB_ENTRA_CERTIFICAT=/chemin/absolu/hub.pem`, et **supprimer** `CADRE_HUB_ENTRA_CLIENT_SECRET` (le hub refuse les deux à la fois). Puis supprimer le secret dans Entra. `npm run diagnostic` affiche « Jeton Graph (certificat) : OK ».

**2. Droits réduits (à l'essai).** On retire `AppRoleAssignment.ReadWrite.All` et `Application.Read.All` : il reste `User.ReadWrite.All` et `Application.ReadWrite.OwnedBy`. Le hub ne peut alors attribuer des rôles que sur les applis **dont il est propriétaire**. La documentation Microsoft exige toujours `AppRoleAssignment.ReadWrite.All` pour attribuer un rôle ; des retours d'expérience disent que l'appli propriétaire suffit, d'autres que non : seul un essai sur ton tenant tranche.

1. Retirer les deux droits dans **API permissions**, puis **Grant admin consent**.
2. Appli créée par le hub (mode « Créer l'application dans Entra ») : il en est déjà propriétaire. Appli créée à la main (ex. acme) : ajouter le hub comme propriétaire de l'**application d'entreprise**, dans Graph Explorer (compte administrateur) :
   `POST https://graph.microsoft.com/v1.0/servicePrincipals/<id de l'appli d'entreprise du client>/owners/$ref` avec `{"@odata.id":"https://graph.microsoft.com/v1.0/directoryObjects/<id de l'appli d'entreprise du hub>"}`.
3. `npm run diagnostic -- <client_id du client> <domaine>` : « MODE DROITS RÉDUITS », puis « le hub EST propriétaire ».
4. Dans le hub, donner puis retirer un rôle à quelqu'un sur la page Utilisateurs du client. Si Graph refuse, le message le dit (« le hub doit être propriétaire… ») : remettre `AppRoleAssignment.ReadWrite.All` et me le dire.

---

## 4. Construire (après chaque `git pull`)

```sh
cd infrastructure
./construire.sh              # images Docker (tag « local », construites depuis le dossier parent) + spawner + hub
./construire.sh --appliquer  # idem, puis recrée les stacks des clients existants avec les nouvelles images
```

---

## 5. Les fichiers de configuration

Tous les modèles sont dans le dépôt, avec des valeurs fictives. Les vrais fichiers sont ignorés par git.

| Fichier à créer | Modèle | Pour qui |
|---|---|---|
| `infrastructure/spawner/.env` | [`spawner/.env.exemple`](spawner/.env.exemple) | le spawner |
| `infrastructure/hub/.env` | [`hub/.env.exemple`](hub/.env.exemple) | le hub |
| `client.yaml` (n'importe où) | [`exemples/client.exemple.yaml`](exemples/client.exemple.yaml) | un client, sans secret |
| `secrets.yaml` puis `secrets.enc.yaml` | [`exemples/secrets.exemple.yaml`](exemples/secrets.exemple.yaml) | les secrets d'un client |

```sh
cd infrastructure
cp spawner/.env.exemple spawner/.env    # puis compléter (chemins absolus, pas de ~ ni de $HOME)
cp hub/.env.exemple hub/.env            # puis compléter avec les valeurs de l'appli « Cadre hub »
```

Les scripts, à lancer depuis `infrastructure/`, lisent ces fichiers tout seuls : `./deployer.sh` (tout), `./construire.sh`, `./proxy.sh`, `./spawner.sh`, `./hub.sh`. `./spawner.sh aide` liste ses commandes.

Le `.env` de chaque stack client, lui, n'est jamais écrit à la main : le spawner le génère dans `~/cadre-registre/clients/<code>/` à partir de `client.yaml` et `secrets.enc.yaml`.

---

## 6. Démarrer

**Tout d'un coup** (depuis `infrastructure/`) :

```sh
./deployer.sh                    # construit, lance le proxy, applique tous les clients, lance la boucle du spawner et le hub en arrière-plan
./deployer.sh --sans-construire  # même chose sans reconstruire
./deployer.sh statut             # ce qui tourne
./deployer.sh arreter            # arrête la boucle et le hub (les clients et le proxy restent en marche)
```

Journaux de la boucle et du hub : `infrastructure/journaux/veiller.log` et `hub.log` (`tail -f`).

**Ou pièce par pièce**, dans trois terminaux :

```sh
./proxy.sh              # Traefik (une fois ; à relancer seulement s'il est arrêté)
./spawner.sh veiller    # la boucle qui exécute les demandes du hub
./hub.sh                # le hub ; la ligne « Configuration du hub » doit dire auth=oidc et annuaire=entra-external-id
```

Puis ouvrir http://localhost:3100. Le hub demande une connexion Microsoft : il faut le rôle `cadre-operateurs`.

---

## 7. Créer un client

### Par le hub (le chemin normal)

**Nouveau client** › remplir le formulaire (création automatique de l'appli, ou valeurs de l'étape 2.4 pour une appli existante) › **Créer et lancer**. Puis, sur la fiche, **Donner le consentement**. `veiller` traite la demande dans les 10 secondes, et la fiche passe à « actif ».

### Ou en ligne de commande

```sh
cp infrastructure/exemples/client.exemple.yaml client.yaml           # remplir : code, url, idp, domaines_autorises, version: local
cp infrastructure/exemples/secrets.exemple.yaml secrets.yaml         # remplir CADRE_OIDC_CLIENT_SECRET
sops -e secrets.yaml > secrets.enc.yaml && rm secrets.yaml           # lancé depuis ~/cadre-registre, ou ajouter --age <clé publique>
./spawner.sh creer client.yaml secrets.enc.yaml
./spawner.sh etat                                                    # pour que le hub voie le client
```

Ensuite, ouvrir https://acme.localhost et accepter le certificat auto-signé.

À savoir sur le descripteur :

- `domaines_autorises` liste les suffixes de courriel admis. Les messageries grand public sont refusées, et un domaine n'appartient qu'à un seul client.
- Vos propres domaines (opérateur) s'ajoutent à TOUS les clients via `CADRE_DOMAINES_OPERATEUR`, à mettre dans `spawner/.env` ET `hub/.env`, puis `./spawner.sh appliquer-tout` et redémarrer le hub.
- `CADRE_CHARGEMENT` (`spawner/.env`, facultatif) : `actif` autorise le chargement d'un jeu de données depuis Paramétrage chez TOUS les clients, `inactif` (défaut, recommandé en production) le bloque. Rendu vers l'API de chaque stack par `appliquer`.
- `version: local` sert pour des images construites sur le poste.

---

## 8. Commandes du quotidien

| Je veux… | Commande |
|---|---|
| Voir toutes les commandes | `./spawner.sh aide` |
| Voir l'état des clients (et mettre à jour la liste du hub) | `./spawner.sh etat` |
| Appliquer une modification de `client.yaml` ou de nouvelles images | `./spawner.sh appliquer acme` (ou `appliquer-tout`) |
| Arrêter / redémarrer un client (données gardées) | `./spawner.sh arreter acme` / `./spawner.sh demarrer acme` |
| Sauvegarder | `./spawner.sh sauvegarder acme` |
| Supprimer (irréversible, sauvegarde d'abord) | `./spawner.sh supprimer acme` |
| Lire les journaux | `./spawner.sh logs acme` (ou `logs acme front`), `./proxy.sh logs` |
| Voir les variables reçues par l'API (sans secrets) | `./spawner.sh env acme` |
| Lister les stacks | `./spawner.sh liste` |
| Relancer / arrêter le proxy | `./proxy.sh` / `./proxy.sh arreter` |
| Vérifier les droits Graph du hub | `./hub.sh diagnostic <client_id> [domaine]` |

**Après un `git pull`** : `./construire.sh --appliquer`. Docker recrée les conteneurs dont l'image a changé.

> **Ne jamais lancer `docker compose -p cadre-acme up` à la main.** Depuis le dépôt, la commande prend le `docker-compose.yml` de développement au lieu de celui du client. Les conteneurs perdent alors leurs étiquettes Traefik, ce qui donne une erreur 404. Pour réparer : `./spawner.sh appliquer acme`.

---

## 9. Dépannage

| Symptôme | Cause et remède |
|---|---|
| 404 sur `https://acme.localhost` | Proxy arrêté (`./proxy.sh`) ou conteneurs recréés à la main (`./spawner.sh appliquer acme`). |
| Traefik : « client version 1.24 is too old » | Ancien Traefik avec Docker 29 : `git pull`, rebuild du spawner, `./proxy.sh`. |
| `creer` : « denied » sur `ghcr.io/…` | Images non construites en local (étape 4) ou `version` ≠ `local`. |
| `creer` : « Unrecognized key » | Spawner pas à jour : `git pull` puis `npm run build`. |
| Client « en attente » dans le hub | `veiller` ne tourne pas, ou `./spawner.sh etat`. |
| Entra `AADSTS50011` | Redirect URI pas exactement `https://<url>/auth/retour`. |
| Entra `AADSTS7000215` | Secret faux : il faut la **Value**, pas le *Secret ID*. |
| Entra `AADSTS70011` | Scope `api://<client_id>/acces` absent (Expose an API). |
| Entra `AADSTS50105` | Aucun rôle donné à la personne dans Enterprise applications. |
| Hub : « La création de l'application Entra a échoué » (droit manquant) | Ajouter `Application.ReadWrite.OwnedBy` à l'appli du hub + **Grant admin consent**. |
| Connexion : écran de consentement Microsoft ou AADSTS65001 | Le consentement admin n'a pas été donné : bouton sur la fiche du client dans le hub. |
| Cadre : « Vous n'avez pas accès » | Pas de rôle dans le jeton, ou adresse hors `domaines_autorises`. |
| Pas d'onglet Paramétrage › Utilisateurs | Il faut le rôle Architecte. Il faut aussi `CADRE_HUB_URL` dans `spawner/.env`, puis `./spawner.sh appliquer acme`. |
| Utilisateurs : « Annuaire indisponible » | Le hub est en annuaire `memoire` (voir sa ligne de démarrage), ou il manque un droit Graph. Lancer `npm run diagnostic` (étape 3). |
| Hub : « CADRE_HUB_SESSION_CLE » demandé | `openssl rand -base64 48` dans `hub/.env`. |
| Le hub ne prend pas `.env` | Lancer `npm run essai` (pas `npm run dev`), dans un terminal neuf. |
