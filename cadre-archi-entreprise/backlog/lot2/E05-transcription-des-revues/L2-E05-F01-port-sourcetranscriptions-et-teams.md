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

- La transcription arrive dans la fiche de la revue, par défaut depuis Teams (spec, Revues › Transcription) ; Plaud MCP et le dépôt manuel sont des alternatives du même port (spec, Ports › `SourceTranscriptions`).
- La transcription est conservée avec ses intervenants ; c'est une donnée non fiable (conventions/securite.md › IA et données).
- L'invitation à la revue mentionne l'enregistrement (spec, Revues › Transcription ; securite.md › Données personnelles).
- Droits : architecte importe ; architecte et décideur lisent.

## Cas limites

- Étant donné une revue dont l'ordre du jour est validé, quand l'architecte dépose un fichier VTT valide, alors la transcription est jointe à la revue avec ses intervenants.
- Revue encore planifiée : refus. Fournisseur non configuré : indisponible, le dépôt manuel reste possible. Fichier vide, binaire, trop gros, d'une extension hors liste : refus.
- Teams : réunion ou transcription introuvable, droits insuffisants, service indisponible : erreurs distinctes sans détail technique.
- Ré-import : la transcription précédente est remplacée.
- Sans assistant : l'import fonctionne (aucune IA à cette étape).

## Questions ouvertes

Voir les hypothèses 2 à 5, 9 et 10 de `docs/epics/L2-E05.md` (lien d'invitation, contrat Plaud supposé, formats manuels, conservation, invitation à copier).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E05-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
