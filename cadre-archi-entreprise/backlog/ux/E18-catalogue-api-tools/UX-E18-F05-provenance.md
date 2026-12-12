# UX-E18-F05 · Provenance prouvée et lecture seule des externes

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C2-b  
**Dépend de** : F02  
**Périmètre** : API (`serveur.ts`, adaptateur d'identité), configuration  
**LLD** : [catalogue-api-tools § 2.3](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant que responsable de Cadre chez un client, je veux que les assistants externes ne puissent que lire, et que cette limite soit appliquée par l'API, afin qu'aucun client mal réglé ne puisse écrire.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F05-1 | Provenance calculée par le hook : `interface` (audience de l'API), `assistant` (jeton interne signé par l'API, audience `cadre-assistant`, 5 minutes), `autre` (audience du MCP). |
| RG-CAT-F05-2 | Nature non permise à la provenance : 403 `provenance_non_permise`, journalisé. |
| RG-CAT-F05-3 | `CADRE_PROVENANCE_AUTRE` = `lecture` (défaut), `apercu`, `tout`. |
| RG-CAT-F05-4 | Provenance `autre` en lecture : cas d'usage composés avec `DepotLectureSeule` (défense en profondeur). |
| RG-CAT-F05-5 | Le jeton interne n'est jamais remis au navigateur ni au modèle ; refusé s'il arrive par le BFF ou de l'extérieur. Clé jamais journalisée. |

## Critères d'acceptation

- [ ] Jeton d'audience MCP : 200 sur une lecture, 403 `provenance_non_permise` sur une commande et sur un dépôt de fichier.
- [ ] Jeton interne expiré, mal signé ou d'une autre audience : 401.
- [ ] Rien ne change pour le front (provenance `interface`).
