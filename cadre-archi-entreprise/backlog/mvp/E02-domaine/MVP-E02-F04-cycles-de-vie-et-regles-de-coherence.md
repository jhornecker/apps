# MVP-E02-F04 · Cycles de vie et règles de cohérence

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E02-F03  
**Référence spec** : Schémas YAML du MVP › cohérences ; conventions/architecture.md › Règles de gestion

## Story

En tant qu'architecte, je veux que les transitions de statut et les règles de cohérence soient garanties par le domaine, afin que le référentiel reste juste quoi qu'il arrive.

## Critères d'acceptation

- [x] Transitions autorisées par type, toute autre refusée
- [x] Initiative non décidable tant qu'un ADR bloquant est proposé
- [x] NC acceptée seulement si ciblée par un lien accepte d'un ADR accepté
- [x] NC en remédiation seulement avec un lien remediee_par
- [x] Initiative transitoire seulement avec classement_echeance
- [x] Complétude calculée mais jamais bloquante

## Règles métier

- Spec d'epic `docs/epics/MVP-E02.md` (lot L2) ; transitions proposées, à valider.
- `TRANSITIONS` : une ligne par statut de chaque type, imposée par le compilateur ; tout passage absent est refusé.
- `verifierPassageInitiative` : transition autorisée, puis verrou « ADR bloquant non tranché » pour `decidee`.
- `erreursCoherence` : initiative transitoire sans échéance, initiative décidée avec ADR bloquant, NC acceptée sans ADR accepté, NC en remédiation sans `remediee_par`, plus les erreurs de liens.
- `calculerCompletude` : réponses validées sur 10, indicatif.

## Cas limites

- Un ADR bloquant en `brouillon` bloque aussi `decidee` (pas encore tranché) ; `accepte`, `refuse`, `remplace`, `deprecie` ne bloquent pas.
- Un ADR bloquant lié à une autre initiative, ou non bloquant, ne bloque pas.
- NC `acceptee` : l'ADR doit être `accepte` ET cibler cette NC par un lien `accepte` ; un ADR proposé, refusé ou remplacé ne suffit pas.
- La complétude stockée peut mentir : `avecCompletude` la recalcule depuis la qualification ; à 0 sur 10, aucun passage d'étape n'est bloqué.
- Rester sur le même statut n'est pas une transition (accepté) ; un statut inconnu est refusé.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E02-F04.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
