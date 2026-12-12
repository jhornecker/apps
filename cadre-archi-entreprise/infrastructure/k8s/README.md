# Chart Helm `cadre` (profil Kubernetes)

Une release par client, dans un namespace dédié `cadre-<code>`. En pratique c'est `cadre-spawn --pilote kubernetes` qui rend les valeurs et lance Helm (voir [`../README.md`](../README.md), section Kubernetes) ; ce chart peut aussi s'installer à la main.

```sh
helm lint k8s/cadre --strict -f values-client.yaml
helm template cadre-acme k8s/cadre -n cadre-acme -f values-client.yaml | kubeconform -strict -kubernetes-version 1.30.0
helm upgrade --install cadre-acme k8s/cadre -n cadre-acme -f values-client.yaml --wait
```

Valeurs minimales : `version` (tag des images `ghcr.io/jhornecker/cadre-<brique>:<version>`), `ingress.hote`, `config.<brique>` (variables non secrètes, voir le descripteur) et `secretExistant` (Secret créé hors Helm, clés listées dans `secretsEnv`). `values.yaml` documente chaque option ; `values.schema.json` refuse une clé inconnue ou une valeur hors domaine.

## Topologies (`topologie`)

| | `separee` (défaut) | `groupee` |
|---|---|---|
| Objets | Deployments `front`, `api`, `rendu` (+ `mcp`) et Services du même nom | Un Deployment `cadre` (conteneurs front, api, rendu, + mcp), un Service `front` |
| Appels internes | `http://api:4000`, `http://rendu:8000` | `http://localhost:4000`, `http://localhost:8000` |
| Réplicas | front et rendu réglables ; api et mcp : 1 (`Recreate`) | 1 pour le pod entier (`Recreate`) |
| Rendu | Aucune sortie réseau | **Perd l'interdiction de sortie** : la `NetworkPolicy` vaut pour le pod entier, et l'API doit sortir |

Dans les deux cas : l'API est le seul écrivain du référentiel (PVC `ReadWriteOnce` : `referentiel`, `preparation`, `traces`, `conversations`) ; le MCP, en `separee`, est placé sur le nœud de l'API (affinité) pour relire le PVC en lecture seule.

## Ce que fait le chart

- **Durcissement** de chaque conteneur : `runAsNonRoot` (UID numériques : 1000 pour `node`, 10001 pour le rendu), `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`, `seccompProfile: RuntimeDefault`, `emptyDir` sur `/tmp`, jeton de compte de service non monté. Conçu pour le profil Pod Security `restricted` (posé sur le namespace par le spawner).
- **Sondes** : `/sante` (api, rendu, mcp) et `/` (front), comme les `HEALTHCHECK` des Dockerfiles.
- **NetworkPolicy** : refus par défaut, entrée et sortie, de tout le namespace ; front ← contrôleur d'ingress (`reseau.controleurIngress`) ; api ← front et mcp ; rendu ← api ; sorties : DNS, api → rendu, HTTPS 443 pour api, front (IdP) et mcp (IdP) vers Internet hors réseaux privés, SMTP de l'API sur un port réglable (mêmes exclusions) ; **rendu sans aucune sortie** en `separee`. Réseaux exclus : RFC 1918, `100.64.0.0/10` (CGNAT), `169.254.0.0/16` (métadonnées du cloud). Pour fermer davantage, `reseau.https.destinations` (spawner : `CADRE_K8S_SORTIES_HTTPS=20.190.128.0/18,40.126.0.0/18`, par exemple les plages de connexion Entra) remplace « Internet » par une liste fermée. Nécessite un CNI qui applique les `NetworkPolicy` (Calico, Cilium ; **pas** le kube de Docker Desktop).
- **Entrée** : Ingress vers le Service `front` (classe, hôte, TLS et annotation cert-manager réglables) ; `/mcp` et `/.well-known/oauth-protected-resource` vers le MCP de **lecture** s'il est actif (l'écriture par MCP n'est jamais publiée).
- **Configuration** : un ConfigMap par brique (`<brique>-config`) depuis `config`, les secrets par `secretKeyRef` depuis `secretExistant` (ou, hors spawner, un Secret rendu depuis `secrets`, à éviter hors essai).
- **Seeds** : initContainer facultatif (`seeds.actif`, désactivé par défaut) qui lit le jeu depuis un PVC existant ; jamais en production.
- **Les noms d'objets sont fixes** (`front`, `api`, `rendu`, `mcp`, `cadre`) : l'isolation entre clients vient du namespace, donc **une seule release par namespace**.

Vérifié par les tests du spawner (`helm lint --strict`, `helm template`, `kubeconform -strict`, topologies `separee` et `groupee`, avec ou sans MCP) quand `helm` et `kubeconform` sont installés ; non éprouvé sur un cluster réel (étape D5 : essai sur `kind` restant à faire).

## Vérifier l'isolation entre deux clients

Statiquement, un test du spawner rend le chart pour les deux topologies et vérifie qu'aucune règle n'ouvre un autre namespace ni le réseau privé.

Sur un vrai cluster (par exemple `k3d`, qui applique les `NetworkPolicy`), avec deux clients déployés :

```bash
./k8s/essai-isolation.sh acme beta
```

Le script lance une sonde éphémère dans `cadre-acme`, avec les étiquettes de l'API d'acme, et vérifie : rendu d'acme joignable ; API et front de beta, métadonnées du cloud et réseau privé **bloqués**. Il rend un code non nul au premier échec.
