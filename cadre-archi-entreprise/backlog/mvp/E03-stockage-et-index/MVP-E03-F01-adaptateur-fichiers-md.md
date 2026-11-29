# MVP-E03-F01 · Adaptateur fichiers .md

**Epic** : MVP-E03 · Stockage et index  
**Lot** : MVP  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E02-F02  
**Référence spec** : Architecture › Stockage ; conventions/stockage.md

## Story

En tant que système, je veux lire et écrire chaque objet dans un fichier .md (en-tête YAML + corps), afin que le référentiel soit lisible et réversible sans l'outil.

## Critères d'acceptation

- [ ] Un dossier par type, un fichier par objet nommé par son ID
- [ ] Écriture atomique (fichier temporaire puis rename)
- [ ] Dates conservées en texte, ordre des clés stable
- [ ] Conversion snake_case ↔ camelCase uniquement dans l'adaptateur
- [ ] Chemin toujours dérivé d'un ID validé et contenu sous la racine

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E03-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
