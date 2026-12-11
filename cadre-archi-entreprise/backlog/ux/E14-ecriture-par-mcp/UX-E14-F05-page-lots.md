# UX-E14-F05 · Page « Lot à valider » et « Mes lots »

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : V1  
**Périmètre** : maquette (`packages/maquette`), front, API (`routes-lots.ts`)  
**Sources** : PNG `mcp-ecriture/01`, `02`, `05`  
**Dépend de** : F01 à F03  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

L'utilisateur valide, suit et retrouve les lots dans Cadre.

## Story

En tant qu'utilisateur, je veux une page par lot (simulation, refus, avant → après, Appliquer ou Refuser) et la liste de mes lots.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F05-1 | Le front n'affiche que ce que le serveur sert (comptes, refus, états) ; il ne calcule rien. |
| RG-LOT-F05-2 | Un lot à valider se valide ici ; le bouton `Appliquer` annonce le nombre de lignes écrites. |
| RG-LOT-F05-3 | Les textes venant d'une source sont affichés comme du texte. |
| RG-LOT-F05-4 | Un architecte voit aussi les lots des autres ; un autre utilisateur ne voit que les siens. |
| RG-LOT-F05-5 | Simulé dans la maquette : le moteur de lot, signalé ; les routes de lot sont écrites dans le vrai serveur. |

## Critères d'acceptation

UX-E14-F05-page-lots.md0

## Cas limites

UX-E14-F05-page-lots.md1
