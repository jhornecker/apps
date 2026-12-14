# UX-E18 · Catalogue d'API et catalogue de tools commun

> **Demande du porteur le 12 décembre 2026** (discussion de 13 h 00 à 13 h 17, fil « Préparer le plan de test de l'assistant et du MCP »). Conception : [`docs/lld/catalogue-api-tools.md`](../../../docs/lld/catalogue-api-tools.md), **ouverte** (questions Q1 à Q5). État des lieux des droits : [annexe](../../../docs/lld/catalogue-api-tools-annexe-droits.md). **Aucun code** avant la fin de la remise d'équerre (TECH-E02) et le feu vert du porteur.

**Méthode** : pas d'ADR, les décisions sont dans la LLD et ici ; une idée nouvelle se note en une ligne ; au plus un travail serveur à la fois ; fichiers disjoints des autres fils (`routes-aide.ts`, `serveur.ts`, `permissions.ts`, `packages/mcp`, `application/src/chat` sont au cœur de ce chantier).

## Vision

Toutes les lectures et commandes de Cadre sont décrites en OpenAPI, **générées depuis le code** : c'est la seule vérité. Un Swagger UI les montre en local (développement). Sur ce catalogue, un **catalogue de tools commun** sert à la fois l'assistant de Cadre et les assistants externes (Claude, Copilot…). L'assistant de Cadre n'appelle plus les fonctions métier : il passe par le serveur MCP avec la provenance « Assistant ». Les droits sont portés par l'API : un mauvais usage est refusé par l'API elle-même, quel que soit le client.

### Décisions du porteur (12 décembre 2026)

- **Catalogue d'API** : toutes les lectures et commandes, en OpenAPI généré depuis le code ; un Swagger UI est obligatoire, en local seulement (12 décembre, 20 h 06).
- **Catalogue de tools** construit sur le catalogue d'API ; il remplace les listes séparées (MCP lecture, lots MCP, saisie du chat).
- **Provenance** : « Assistant » (interne) a accès à tous les tools ; « Autre » (externe) est en **lecture seule** pour démarrer, donc **sans dépôt de fichier**. « Demain, Claude & co n'obtiendront qu'un rôle lecture, mais le serveur permettra tout. »
- **Le rôle de l'utilisateur borne toujours l'assistant.** Les droits viennent des API ; 401 = pas connecté ou jeton invalide, 403 = droit refusé.
- **Les fonctions du chat** (cartes de masse, tableau, fichier d'arbitrage) deviennent des tools adossés à des API, exposables plus tard aux externes.
- **Chemins par ressource** (14 h 18) : « PATCH pour les modifs, POST pour les gestes métier » ; fin de `/commandes`, qui masque la ressource.
- **Intentions rhabillées pour le MCP** (14 h 19) : chaque tool porte un nom et une description métier clairs, au-dessus des routes REST.
- **Tout exposer sans tout lister** (14 h 20) : un socle de tools choisis et rhabillés est listé ; tout le reste du catalogue est atteignable par deux tools de découverte (`chercher_operation`, `appeler_operation`), filtrés par rôle et provenance.
- **Clients par domaine** (14 h 23) : un composable par domaine et un port/adaptateur pour le lien BFF. Conçus et codés à part (LLD clients-api-front, PR 100) ; cet epic ne garde que leur génération depuis l'OpenAPI (LLD § 2.6).
- **Agrégation et BFF** (14 h 25) : le BFF peut composer un écran, sans règle ni droit ; l'agrégation métier reste dans un cas d'usage exposé par l'API (LLD § 3.3).
- **Questions closes** (20 h 04 – 20 h 08) : MCP d'abord dans l'API, détachable plus tard ; Swagger en local seulement ; externes = données, pas d'export en fichier ; l'assistant interne peut tout proposer, carte « sans aperçu » pour les commandes non simulables.
- **Socle de lecture** (18 h 38 – 18 h 54) : tous les assistants passent par les tools MCP ; pas de RAG ; trois tools de lecture (`rechercher`, `chercher` par agrégat sur critères, `lire` par identifiant) et dix agrégats au grain des arbres et fiches de l'IHM ; parties masquées par les droits signalées ; banc de questions d'essai (LLD § 3.4).
- **Lectures agrégées** (14 h 21) : proposer des tools plus agrégés ; liste priorisée dans la LLD § 3.3, à valider.
- **État des lieux des droits** au niveau API : demandé avec cette spécification (annexe).

## Règles générales

| RG | Règle |
| --- | --- |
| RG-CAT-01 | **Une route = une entrée du catalogue**, écrite à l'endroit où la route s'enregistre. Une route sans entrée fait échouer les tests. |
| RG-CAT-02 | **La nature est écrite** (`lecture`, `apercu`, `commande`), jamais déduite de la méthode HTTP. |
| RG-CAT-03 | **L'OpenAPI est généré**, jamais écrit à la main ; sa copie versionnée est comparée à chaque test. |
| RG-CAT-04 | **Un tool = une route** ; il s'exécute en appelant la route, avec le jeton de l'appelant. Aucun tool n'appelle un cas d'usage directement. |
| RG-CAT-05 | **Provenance prouvée** par le jeton (audience, jeton interne signé), jamais déclarée par un en-tête ou un argument. |
| RG-CAT-06 | **« Autre » = lecture seule** au départ ; refus 403 `provenance_non_permise` par l'API. Réglage `CADRE_PROVENANCE_AUTRE` pour ouvrir plus tard. |
| RG-CAT-07 | **Les commandes de l'assistant sont confirmées** par l'utilisateur après simulation ; rien n'est écrit avant. |
| RG-CAT-09 | **Chemins par ressource** : `POST /<ressources>` (créer), `PATCH /<ressources>/{id}[/<partie>]` (modifier), `POST`/`DELETE` des sous-objets, `POST /<ressources>/{id}/<geste>` (geste métier) ; une route = une action ; anciens chemins en alias dépréciés pendant la migration. |
| RG-CAT-10 | **Un tool = une intention** (nom verbe_objet, description métier), même quand plusieurs tools partagent une route générique. |
| RG-CAT-11 | **Les clients du front sont générés** du catalogue, une fois le catalogue en place ; le champ `domaine` du catalogue reprend les 14 domaines des clients (LLD clients-api-front). |
| RG-CAT-12 | **Un droit ne se décide qu'au cas d'usage** : le BFF et les composables peuvent composer des appels, jamais filtrer ni calculer. |
| RG-CAT-13 | **Lecture par agrégats** : trois tools (`rechercher`, `chercher`, `lire`) sur dix agrégats ; une API d'agrégation compose les lectures existantes, sans décider de droit ; une partie refusée est rendue « masquée pour raison de droits ». |
| RG-CAT-08 | **Jamais exposés à un modèle** : personnes et rôles, périmètres, export complet, santé, licence, restauration, réglages de notifications, paramétrage de l'idéation, le catalogue lui-même. |

## Features et lots

| Feature | Titre | Étape | Couche |
| --- | --- | --- | --- |
| [UX-E18-F01](UX-E18-F01-corriger-les-trous-de-droits.md) | Corriger les trous de droits trouvés par l'état des lieux | C0 | application |
| [UX-E18-F02](UX-E18-F02-registre-du-catalogue.md) | Décrire chaque route au catalogue | C1-a | API, maquette |
| [UX-E18-F03](UX-E18-F03-openapi-genere.md) | Générer l'OpenAPI, la copie versionnée et l'annexe des droits | C1-b | API |
| [UX-E18-F04](UX-E18-F04-swagger-ui.md) | Swagger UI en local | C1-c | API |
| [UX-E18-F13](UX-E18-F13-clients-types-par-domaine.md) | Générer les clients du front depuis l'OpenAPI (les clients eux-mêmes : LLD clients-api-front, PR 100) | C1-d | front |
| [UX-E18-F11](UX-E18-F11-chemins-par-ressource.md) | Chemins par ressource et alias de transition | C1-e | API, maquette, clients générés |
| [UX-E18-F05](UX-E18-F05-provenance.md) | Provenance prouvée et lecture seule des externes | C2-b | API |
| [UX-E18-F06](UX-E18-F06-catalogue-de-tools-et-mcp.md) | Catalogue de tools généré et serveur MCP unique | C2-c | mcp, API |
| [UX-E18-F12](UX-E18-F12-lectures-agregees.md) | Lectures agrégées (état d'une initiative, synthèse de portefeuille, impact d'une application…) | C2-d | application, API |
| [UX-E18-F14](UX-E18-F14-lecture-par-agregats.md) | Lecture par agrégats : recherche globale, recherche sur critères, lecture par identifiant | C2-c | application, API, mcp |
| [UX-E18-F07](UX-E18-F07-assistant-lit-par-le-mcp.md) | L'assistant lit par le MCP | C3-a | application, API |
| [UX-E18-F08](UX-E18-F08-assistant-ecrit-par-simulation.md) | L'assistant écrit par simulation, carte et confirmation | C2-a, C3-b | application, API, front |
| [UX-E18-F09](UX-E18-F09-fonctions-du-chat-en-api.md) | Les fonctions du chat deviennent des API | C3-c | API, application |
| [UX-E18-F10](UX-E18-F10-retrait-des-anciennes-listes.md) | Retirer les anciennes listes et documenter | C3-d | tous |

Lots proposés : **L1** = F02 + F03 + F04 (registre, OpenAPI, Swagger UI) ; **L1 bis** = F13 puis F11 (clients typés du front, puis chemins par ressource) ; **L2** = F05 + F06 + essai F08 (C2-a) ; **L3** = F07 + F08 ; **L4** = F09 + F10. F01 peut partir tout de suite dans TECH-E02 (Q1).

## Critères de sortie

- [x] Plus d'alias `/commandes/<nom>` pour les commandes migrées (retirés le 14 déc.) ; restent les commandes de fichiers et de gros volumes.
- [ ] Toute route a son entrée au catalogue ; l'OpenAPI généré égale la copie versionnée.
- [ ] Swagger UI s'ouvre en local (`CADRE_SWAGGER=actif`) et n'existe pas sur un environnement déployé.
- [ ] Un client externe ne voit et n'appelle que des lectures ; une commande est refusée en 403.
- [ ] L'assistant n'importe plus aucun cas d'usage pour exécuter un tool ; ses écritures passent par simulation et confirmation.
- [ ] `perimetre.ts`, le registre du chat et la liste des commandes de saisie n'existent plus comme listes à part.
