# MVP-E05-F07 · Commentaires et pièces jointes

**Epic** : MVP-E05 · API et use cases  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E05-F01  
**Référence spec** : Modèle de données › Commentaires et pièces jointes

## Story

En tant qu'utilisateur, je veux commenter un objet et y joindre des documents, afin de garder la discussion avec la décision.

## Critères d'acceptation

- [ ] AjouterCommentaire (stocké dans l'objet)
- [ ] JoindreDocument : types en liste blanche, taille max, nom régénéré
- [ ] Téléchargement en Content-Disposition attachment

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E05-F07.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
