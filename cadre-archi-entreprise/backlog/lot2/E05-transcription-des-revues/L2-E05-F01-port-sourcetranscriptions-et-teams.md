# L2-E05-F01 · Port SourceTranscriptions et Teams

**Epic** : L2-E05 · Transcription des revues  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : aucune  
**Référence spec** : Revues › Transcription ; Ports

## Story

En tant qu'architecte, je veux récupérer la transcription Teams d'une revue (adaptateurs Plaud MCP et dépôt manuel en alternative).

## Critères d'acceptation

- [ ] Adaptateur Teams via Graph par défaut
- [ ] Dépôt manuel d'un fichier
- [ ] Mention d'enregistrement dans l'invitation

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E05-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
