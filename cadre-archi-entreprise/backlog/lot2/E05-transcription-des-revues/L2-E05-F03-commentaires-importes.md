# L2-E05-F03 · Commentaires importés

**Epic** : L2-E05 · Transcription des revues  
**Lot** : Lot 2  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : L2-E05-F02  
**Référence spec** : Modèle de données › Commentaires

## Story

En tant qu'architecte, je veux importer des passages de la synthèse en commentaires sur les objets concernés.

## Critères d'acceptation

- [ ] Source et lien vers la séance conservés

## Règles métier

- Un commentaire importé garde le lien vers la séance et le passage d'origine ; sa `source` est l'ID de la revue (spec, Modèle de données › Commentaires). Le passage est celui de la transcription conservée, lu par le code.
- Objets concernés : ADR inscrits à la revue et initiatives traitées ; l'architecte importe.

## Cas limites

- Étant donné une transcription, quand l'architecte importe les segments 3 et 4 sur un ADR inscrit, alors un commentaire d'auteur l'architecte, de source l'ID de la revue, porte le repère et le passage.
- Objet hors revue, segment inexistant, plus de 5 segments, plus de 20 commentaires, rôle insuffisant : refus, rien n'est écrit. Passage déjà importé sur le même objet : ignoré (pas de doublon).

## Questions ouvertes

Voir l'hypothèse 8 de `docs/epics/L2-E05.md`.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E05-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
