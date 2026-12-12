# UX-E18-F13 · Clients typés par domaine côté front

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C1-d (après F03, avant F11)  
**Périmètre** : front (`app/api/`, composables, écrans), maquette (adaptateur du port), dépendances de développement (`openapi-typescript`)  
**Source** : idée du porteur du 12 décembre 2026, 14 h 23 (« un composable par domaine et un port/adapter hexa pour le lien BFF »)  
**LLD** : [catalogue-api-tools § 2.6](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant que développeur d'un écran, je veux appeler `useApiDecisions().deciderAdr(id, corps)` avec des types justes, plutôt qu'écrire un chemin et un type à la main, afin qu'un changement de route côté serveur se voie à la compilation et ne demande pas de toucher les écrans.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F13-1 | Port `TransportApi` (`lire`, `ecrire`, `flux`, `oublier`) sans chemin métier ; adaptateurs BFF et maquette choisis par `#porte` ; adaptateur en mémoire pour les tests. |
| RG-CAT-F13-2 | Un fichier généré par domaine du catalogue (`app/api/genere/<domaine>.ts`) : une fonction par opération, nommée comme l'`operationId`, arguments et réponse typés, rôles en commentaire. |
| RG-CAT-F13-3 | Types générés par `openapi-typescript` depuis `docs/api/openapi.json` (dépendance de développement seulement) ; le front ne dépend pas des paquets serveur. |
| RG-CAT-F13-4 | Composable `useApi<Domaine>()` généré, d'une ligne, qui branche le client sur le port. |
| RG-CAT-F13-5 | Fichiers générés versionnés ; un test régénère et compare. |
| RG-CAT-F13-6 | Aucun chemin littéral dans un écran : règle depcruise (avertissement pendant la migration, erreur à la fin). Seule exception : le flux SSE du chat (`transport.flux`). |
| RG-CAT-F13-7 | Une composition de plusieurs appels pour un écran se fait dans un composable (ou, au besoin, dans le BFF), jamais avec une règle ni un filtrage de droits (RG-CAT-12). |

## Critères d'acceptation

- [ ] `pnpm api:clients` produit les types et les clients ; le test de non-dérive est vert.
- [ ] Tous les écrans migrés, domaine par domaine, sur les chemins actuels (aucun changement serveur) ; tests ciblés verts à chaque domaine.
- [ ] La maquette fonctionne à l'identique (même port, adaptateur faux serveur).
- [ ] Règle depcruise en erreur : aucun `lire(`/`ecrire(` avec chemin littéral hors `app/api/`.
- [ ] Un champ renommé dans un schéma de route casse la compilation du front (essai documenté dans la PR).
