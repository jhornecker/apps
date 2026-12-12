# UX-E18-F10 · Retirer les anciennes listes et documenter

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C3-d  
**Dépend de** : F06 à F09  
**Périmètre** : mcp, application, domaine, docs  
**LLD** : [catalogue-api-tools § 8](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'équipe de Cadre, je veux qu'il ne reste qu'une liste de ce que l'API et les assistants savent faire, afin qu'une nouvelle fonction soit visible partout dès qu'elle a sa route.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F10-1 | Retirés : `mcp/src/perimetre.ts`, le registre d'outils du chat, la liste `COMMANDES_SAISIE` comme liste de commandes (la description des champs reste). |
| RG-CAT-F10-2 | Processus MCP de lecture séparé retiré (selon Q2) ; `docker-compose` et la doc de déploiement suivent. |
| RG-CAT-F10-3 | Mis à jour : `docs/mcp.md`, `docs/conventions/ia.md`, `docs/conventions/securite.md` (provenance, jeton interne, Swagger), `architecture.md` (le MCP appelle l'API). |

## Critères d'acceptation

- [ ] Recherche dans le code : plus aucune liste d'outils écrite à la main.
- [ ] Suite complète verte à la remontée.
