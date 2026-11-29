# MVP-E02-F01 · Objets valeur et ID typés

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Schémas YAML du MVP ; conventions/typage.md

## Story

En tant que développeur, je veux des ID typés par préfixe et des objets valeur partagés, afin qu'un ID d'un type ne puisse pas être utilisé pour un autre.

## Critères d'acceptation

- [x] ID typés pour INI, ADR, REG, G, ENJ, APP, REV, NC avec motif validé
- [x] Un ID mal formé est refusé à la validation
- [x] Aucun ID valide ne peut contenir `/` ou `..`
- [x] Types Result et ErreurMetier disponibles

## Règles métier

- Spec d'epic `docs/epics/MVP-E02.md` (lot L1) en tient lieu de LLD.
- Huit ID typés (brand zod), motifs ancrés de `docs/conventions/typage.md` ; `typeDepuisId` déduit le type d'objet du préfixe.
- `ErreurMetier` : union discriminée sur `code`, sans libellé ; `Result` vient d'E01.
- Dates : `DateIso` à calendrier vérifié ; `Echeance` (`AAAA`, `AAAA-Tn`, `AAAA-MM-JJ`).

## Cas limites

- Espaces, retours à la ligne, `/`, `..`, `\` ou casse différente dans un ID : refusés (tests sur 16 formes mal formées × 8 types).
- Le préfixe du gap est `G` (`G-03`) : `typeDepuisId('G-03')` → `gap`.
- Le 29 février n'existe que les années bissextiles ; le 30 février est refusé.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E02-F01.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
