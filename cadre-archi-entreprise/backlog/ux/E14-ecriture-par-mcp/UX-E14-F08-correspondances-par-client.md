# UX-E14-F08 · Correspondances par client

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : plus tard  
**Périmètre** : application, front  
**Sources** : LLD § 6.2  
**Dépend de** : F03  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

L'IA propose « code de la source → valeur Cadre », validée avec le lot et réutilisée.

## Story

En tant qu'architecte, je veux que les correspondances validées servent aux lots suivants.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F08-1 | Fichier `parametrage/correspondances/<systeme>.yaml`, écrit à la validation. |
| RG-LOT-F08-2 | Une valeur sans correspondance validée ni proposée est refusée (`valeur_inconnue`). |

## Critères d'acceptation

UX-E14-F08-correspondances-par-client.md0

## Cas limites

UX-E14-F08-correspondances-par-client.md1
