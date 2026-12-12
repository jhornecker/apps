# UX-E18-F04 · Page Swagger UI

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C1-c  
**Dépend de** : F03  
**Périmètre** : front (page Paramétrage › Catalogue d'API), maquette  
**LLD** : [catalogue-api-tools § 2.2](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'architecte, je veux parcourir le catalogue d'API dans Cadre et essayer un appel avec mes droits, afin de vérifier ce qu'un intégrateur ou un assistant peut faire.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F04-1 | `swagger-ui-dist` (Apache-2.0, 5.x) servi par le front ; le document vient de `GET /catalogue/openapi.json` par le BFF. |
| RG-CAT-F04-2 | « Essayer » passe par le BFF (cookie, CSRF) : mêmes droits que dans l'application. |
| RG-CAT-F04-3 | Compatible avec la CSP stricte (nonce) ; à défaut, la page est isolée et l'écart est écrit dans `securite.md`. |
| RG-CAT-F04-4 | Entrée de menu visible seulement si le serveur annonce le droit. |

## Critères d'acceptation

- [ ] Page visible par l'architecte, absente pour les autres rôles (selon Q3).
- [ ] Un « Essayer » sur une commande refusée affiche le 403 de l'API.
- [ ] La page marche dans la maquette (aperçu publié).
