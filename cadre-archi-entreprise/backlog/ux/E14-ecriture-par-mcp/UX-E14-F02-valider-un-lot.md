# UX-E14-F02 · Valider un lot

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : V1  
**Périmètre** : application, API, droits (`permissions.ts`)  
**Sources** : LLD § 5.1, décision Q1 ; spécification MCP (élicitation)  
**Dépend de** : F01  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

Le protocole MCP n'a pas de confirmation native ; l'élicitation permet au client de demander à l'humain. Un agent scripté ne doit pas pouvoir se valider seul.

## Story

En tant qu'utilisateur, je veux valider un lot dans le client qui l'a demandé, ou dans Cadre, pour que personne ne puisse écrire à ma place.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F02-1 | La validation se fait dans le client qui a lancé la demande (Claude, Copilot) par élicitation, ou dans la carte de l'assistant, ou sur la page du lot dans Cadre. |
| RG-LOT-F02-2 | Seule l'élicitation d'un client de confiance compte (identifiant OAuth du jeton, liste `CADRE_MCP_CLIENTS_VALIDATION`) ; jamais le nom déclaré à l'`initialize`. |
| RG-LOT-F02-3 | La demande porte un état signé lié au `sub`, au lot et à son empreinte ; usage unique ; un lot modifié l'invalide. |
| RG-LOT-F02-4 | La page du lot exige une session du même `sub` que l'auteur. |
| RG-LOT-F02-5 | Le moyen de validation (`elicitation`, `carte_chat`, `page_cadre`) est tracé. |
| RG-LOT-F02-6 | Un lot non validé après 2 heures expire.

## Critères d'acceptation

UX-E14-F02-valider-un-lot.md0

## Cas limites

UX-E14-F02-valider-un-lot.md1
