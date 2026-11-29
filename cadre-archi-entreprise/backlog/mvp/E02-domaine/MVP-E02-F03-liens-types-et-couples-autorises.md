# MVP-E02-F03 · Liens typés et couples autorisés

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E02-F02  
**Référence spec** : Modèle de données › Types de liens

## Story

En tant que développeur, je veux que les liens soient typés avec leurs attributs et que seuls les couples autorisés soient acceptés, afin de garantir l'intégrité du modèle.

## Critères d'acceptation

- [ ] Table des couples (source, lien, cible) conforme à la spec
- [ ] Schéma d'attributs par type de lien (niveau, bloquant, requis_avant, issue…)
- [ ] Un lien hors table est rejeté avec une erreur métier explicite
- [ ] Un lien est déclaré dans le fichier de sa source uniquement

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E02-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
