# UX-E14-F01 · Préparer et simuler un lot d'écriture

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : V1  
**Périmètre** : domaine (`lot-ecriture.ts`, fait), application (`saisie-lot/`)  
**Sources** : LLD §§ 3, 4 ; `chat/modification/construire.ts`, `chat/creation.ts`, `chat/masse/` (moteur réutilisé)  
**Dépend de** : F01 de UX-E13 à F08 (livrés)  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

Un agent prépare 38 lignes issues d'une CMDB. Avant toute écriture, l'humain doit voir ce qui sera créé, modifié, refusé.

## Story

En tant qu'agent d'un utilisateur, je veux déposer des opérations et obtenir une simulation, pour que l'humain voie le résultat avant d'écrire.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F01-1 | Opérations V1 : créer ou modifier une application ou une initiative (avec ses lots) ; désigner l'objet par identifiant ou par clé du même lot. |
| RG-LOT-F01-2 | La simulation reprend les règles du chat : valeurs normalisées par le code, droits par champ, alertes de l'écran, empreinte de chaque objet lu. |
| RG-LOT-F01-3 | Rappeler `preparer_lot` sur le même lot recalcule la simulation tant qu'il n'est pas validé. |
| RG-LOT-F01-4 | Le résultat ne porte que des comptes, des codes et des identifiants, jamais le texte des fiches.

## Critères d'acceptation

UX-E14-F01-preparer-et-simuler-un-lot.md0

## Cas limites

UX-E14-F01-preparer-et-simuler-un-lot.md1
