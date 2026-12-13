# UX-E18-F02 · Décrire chaque route au catalogue

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C1-a  
**Périmètre** : API (`routes-aide.ts`, nouveau `catalogue.ts`, tous les `routes-*.ts`), maquette (`routeur.ts`)  
**LLD** : [catalogue-api-tools § 2.1](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'équipe de Cadre, je veux que chaque route se décrive elle-même (nom, nature, schémas, action de droits, résumé), afin d'avoir une seule vérité sur ce que l'API sait faire.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F02-1 | `commande()` et `lecture()` reçoivent `meta` (`nature`, `domaine`, `resume`, `outil`) ; le reste vient de leurs arguments existants. |
| RG-CAT-F02-2 | `routeDecrite()` pour les 15 routes écrites à la main. |
| RG-CAT-F02-3 | L'action doit exister dans `PERMISSIONS` (vérifié au démarrage) ; exceptions nommées : `/sante`, `/moi`, `/parametrage/personnes/acces`. |
| RG-CAT-F02-4 | Les 17 exports en POST sont de nature `lecture`. |
| RG-CAT-F02-5 | Le registre est une donnée pure : la maquette l'alimente par le même chemin. |

## Critères d'acceptation

- [ ] Test : l'ensemble des routes Fastify (`printRoutes`) égale l'ensemble des entrées du catalogue (335 aujourd'hui).
- [ ] Test : toute entrée a une action connue (sauf les trois exceptions).
- [ ] Les tests existants de l'API et de la maquette passent sans changement de comportement.
