# UX-E14-F03 · Appliquer un lot

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : V1  
**Périmètre** : application  
**Sources** : LLD § 4 ; `chat/masse/executer-masse.ts`  
**Dépend de** : F01, F02  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

Un lot validé s'écrit par les commandes habituelles, avec conflit détecté et reprise.

## Story

En tant qu'utilisateur, je veux que le lot validé soit écrit ligne par ligne par les commandes métier, avec un bilan.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F03-1 | Chaque écriture passe par la commande de l'application, sous le verrou habituel, avec l'identité du porteur et la note `canal: mcp`, `saisie: LOT-n`. |
| RG-LOT-F03-2 | Une ligne dont l'objet a changé depuis la simulation est en conflit et n'est pas écrite ; une ligne déjà à ses valeurs cibles est inchangée. |
| RG-LOT-F03-3 | Une ligne en échec n'arrête pas les autres ; paquets de 100 ; reprise après interruption. |
| RG-LOT-F03-4 | Le bilan donne appliquées, inchangées, conflits, échecs avec la clé et le code de chaque ligne non appliquée. |
| RG-LOT-F03-5 | Au plus 10 lots appliqués par utilisateur et par heure.

## Critères d'acceptation

UX-E14-F03-appliquer-un-lot.md0

## Cas limites

UX-E14-F03-appliquer-un-lot.md1
