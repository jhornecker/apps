# UX-E18-F03 · Générer l'OpenAPI, la copie versionnée et l'annexe des droits

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C1-b  
**Dépend de** : F02  
**Périmètre** : API (générateur, route), `docs/api/`  
**LLD** : [catalogue-api-tools § 2.2](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'architecte ou intégrateur, je veux un document OpenAPI 3.1 complet et toujours à jour, afin de savoir exactement ce que Cadre expose et avec quels droits.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F03-1 | OpenAPI 3.1 généré par `z.toJSONSchema` (entrée `io: 'input'`, sortie `io: 'output'`) ; erreurs décrites une fois (400, 401, 403, 404, 409, 413, 429). |
| RG-CAT-F03-2 | Chaque opération porte `x-cadre-nature`, `x-cadre-action`, `x-cadre-roles`. |
| RG-CAT-F03-3 | `GET /catalogue/openapi.json` servie en local seulement (`CADRE_SWAGGER=actif`), filtrée par extension active ; la référence partagée est `docs/api/openapi.json`. |
| RG-CAT-F03-4 | Pas de `@fastify/swagger` (les routes valident par zod, la maquette n'exécute pas Fastify). |
| RG-CAT-F03-5 | `pnpm catalogue:api` régénère `docs/api/openapi.json` et `docs/api/droits.md`. |

## Critères d'acceptation

- [ ] Test de non-dérive : document généré = `docs/api/openapi.json` ; annexe générée = `docs/api/droits.md`.
- [ ] Le nombre de schémas sortis en « n'importe quoi » est mesuré et listé ; chacun est corrigé ou justifié.
- [ ] Un lecteur reçoit 403 sur la route ; un architecte 200.
