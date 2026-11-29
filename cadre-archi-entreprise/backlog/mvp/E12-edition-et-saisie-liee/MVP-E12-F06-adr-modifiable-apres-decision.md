# MVP-E12-F06 · ADR modifiable après décision

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : dev-back → dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E12-F04  
**Référence spec** : ADR ; Édition

## Story

En tant qu'architecte, je veux corriger ou préciser le texte d'un ADR même décidé, afin de ne pas figer une coquille ou un contexte incomplet.

## Critères d'acceptation

- [ ] Un ADR brouillon ou proposé : tous ses champs modifiables (titre, décideur, étiquettes, description)
- [ ] Un ADR accepté, refusé, remplacé ou déprécié : **titre, étiquettes et description** seulement ; le décideur, le statut, les dates de décision restent figés
- [ ] Chaque modification d'un ADR décidé crée une version d'historique (la décision d'origine reste consultable et comparable)
- [ ] Le formulaire de modification (F05) ne propose pas le décideur pour un ADR décidé : il suit `modifiable` de la fiche

## Règles métier

- La liste des champs modifiables dépend du type **et de l'état** : `champsModifiablesDansEtat` (domaine), une seule source.
- Seul l'architecte modifie un ADR.

## Cas limites

- Tentative d'envoyer `decideur` sur un ADR décidé : refusée (`champ_non_modifiable`), rien n'est écrit.
- Remplacer un ADR reste le moyen de changer une décision : la modification de texte n'est pas une nouvelle décision.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
