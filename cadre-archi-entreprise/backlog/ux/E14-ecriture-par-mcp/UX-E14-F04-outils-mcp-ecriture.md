# UX-E14-F04 · Outils MCP d'écriture et montage dans l'API

**Epic** : UX-E14 · Écriture par le serveur MCP  
**Version** : V1  
**Périmètre** : mcp (`packages/mcp`), API (montage seulement dans `serveur.ts`)  
**Sources** : LLD §§ 3, 8, 9 ; `packages/mcp/src/outils.ts`, `perimetre.ts`  
**Dépend de** : F01 à F03  
**LLD** : [mcp-ecriture](../../../docs/lld/mcp-ecriture.md)

## Contexte

Aujourd'hui 8 outils de lecture, dépôt en lecture seule, processus séparé. L'écriture exige un seul écrivain (verrous mono-processus).

## Story

En tant qu'agent, je veux appeler `preparer_lot`, `appliquer_lot` et `etat_lot`, pour injecter des données avec validation.

## Règles

| RG | Règle |
| --- | --- |
| RG-LOT-F04-1 | Outils V1 : `preparer_lot`, `appliquer_lot`, `etat_lot`, plus la lecture étendue aux applications ; `decrire_type` pour les champs saisissables. |
| RG-LOT-F04-2 | Annotations MCP exactes : `readOnlyHint: false` pour les écritures, `destructiveHint: true` pour `appliquer_lot`. |
| RG-LOT-F04-3 | Le scope `cadre.ecriture` du jeton est exigé en plus du rôle. |
| RG-LOT-F04-4 | Écriture active (`CADRE_MCP_ECRITURE=actif`) : `/mcp` est servi par le processus de l'API ; le conteneur séparé reste en lecture seule. |
| RG-LOT-F04-5 | Test d'énumération : la liste des outils d'écriture est figée, aucune suppression possible. |
| RG-LOT-F04-6 | Journal sans contenu : `mcp_lot { lot, etape, comptes, dureeMs }`.

## Critères d'acceptation

UX-E14-F04-outils-mcp-ecriture.md0

## Cas limites

UX-E14-F04-outils-mcp-ecriture.md1
