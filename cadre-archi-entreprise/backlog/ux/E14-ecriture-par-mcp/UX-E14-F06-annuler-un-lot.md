# UX-E14-F06 · Annuler un lot

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : plus tard  
**Périmètre** : application, front (PNG `03`)  
**Sources** : LLD § 5.3  
**Dépend de** : F03  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

Défaire un lot appliqué pendant 30 jours.

## Story

En tant qu'utilisateur, je veux annuler un lot sans écraser le travail des autres.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F06-1 | Annulation ligne par ligne, dans l'ordre inverse ; une ligne modifiée depuis est laissée et listée. |
| RG-LOT-F06-2 | L'annulation est un lot : simulée, validée, tracée, non annulable. |
| RG-LOT-F06-3 | Une création est annulée par la corbeille, seulement si personne ne l'a modifiée ni liée depuis. |

## Critères d'acceptation

UX-E14-F06-annuler-un-lot.md0

## Cas limites

UX-E14-F06-annuler-un-lot.md1
