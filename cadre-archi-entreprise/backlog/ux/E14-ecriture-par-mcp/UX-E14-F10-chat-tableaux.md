# UX-E14-F10 · Chat : lire les cellules d'un tableau et le transformer

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : plus tard  
**Périmètre** : application, front  
**Sources** : LLD § 10, décision Q3  
**Dépend de** : F03  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

Le chat s'interdit de lancer un fichier Excel pour une transformation ; il plante.

## Story

En tant qu'utilisateur, je veux déposer un Excel et le faire transformer par l'assistant.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F10-1 | `lire_tableau` lit les cellules d'une plage (2 000 par appel) ; colonnes sensibles masquées. |
| RG-LOT-F10-2 | `transformer_tableau` : recette fermée décrite par le modèle, exécutée par le code, aperçu puis « oui ». |
| RG-LOT-F10-3 | Aucun code écrit par le modèle n'est exécuté. |
| RG-LOT-F10-4 | Plafonds du chat relevés (12 tours, 20 appels). |

## Critères d'acceptation

UX-E14-F10-chat-tableaux.md0

## Cas limites

UX-E14-F10-chat-tableaux.md1
