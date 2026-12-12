# UX-E14-F07 · Références externes

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : plus tard  
**Périmètre** : domaine, application, front (PNG `04`)  
**Sources** : LLD § 6.4  
**Dépend de** : F03  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

Rejouer un import doit mettre à jour au lieu de dupliquer.

## Story

En tant qu'architecte, je veux qu'une application ou une initiative porte son identifiant dans la CMDB ou la cartographie.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F07-1 | Champ `references` : un identifiant par système, 5 systèmes au plus, unique par système et par type. |
| RG-LOT-F07-2 | Omis du fichier tant qu'il est vide, aucune migration. |
| RG-LOT-F07-3 | Une opération peut désigner un objet par référence. |

## Critères d'acceptation

UX-E14-F07-references-externes.md0

## Cas limites

UX-E14-F07-references-externes.md1
