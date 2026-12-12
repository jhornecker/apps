# UX-E18-F04 · Swagger UI en local

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C1-c  
**Dépend de** : F03  
**Périmètre** : API (développement seulement)  
**Source** : décision du porteur du 12 décembre 2026, 20 h 06 (« dans Cadre on ne voit pas le Swagger, juste en local »)  
**LLD** : [catalogue-api-tools § 2.2](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant que développeur de Cadre, je veux parcourir le catalogue d'API sur mon poste et essayer un appel avec mon jeton, afin de vérifier une route sans écrire de script.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F04-1 | `swagger-ui-dist` (Apache-2.0, 5.x) en dépendance de développement, servi par l'API sur `/catalogue/` quand `CADRE_SWAGGER=actif`. |
| RG-CAT-F04-2 | Réglage absent par défaut ; l'API refuse de démarrer avec ce réglage en production. |
| RG-CAT-F04-3 | « Essayer » utilise le jeton collé dans « Authorize » : mêmes droits que dans l'application. |
| RG-CAT-F04-4 | Aucune page dans le front, aucune entrée de menu, rien dans la maquette ni dans les images de production. |

## Critères d'acceptation

- [ ] En local avec le réglage, la page s'ouvre et un « Essayer » sur une commande refusée affiche le 403 de l'API.
- [ ] Sans le réglage, `/catalogue/` et `/catalogue/openapi.json` répondent 404.
- [ ] Avec le réglage en production, l'API refuse de démarrer (test).
