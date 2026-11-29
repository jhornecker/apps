# MVP-E01-F03 · Internationalisation en place

**Epic** : MVP-E01 · Socle technique  
**Lot** : MVP  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Périmètre par phase › Socle

## Story

En tant que développeur, je veux vue-i18n configuré avec un fichier de langue français par rubrique, afin qu'aucun texte ne soit écrit en dur dès le premier écran.

## Critères d'acceptation

- [x] vue-i18n configuré, langue fr par défaut
- [x] Une règle de lint signale les textes en dur dans les templates
- [x] Formatage des dates et nombres par Intl selon la langue
- [x] Les codes neutres de statut ont leur libellé dans locales/fr

## Règles métier

- Spec d'epic `docs/epics/MVP-E01.md` (lot L1).
- Un fichier par rubrique (`locales/fr/<rubrique>.json`) → espace de clés `<rubrique>.*` ; clés de statut `statut.<type>.<code>`.
- Formats Intl nommés (`court`, `long`, `mois` ; `entier`, `decimal`, `montant`, `pourcentage`), aucune option de format dans les composants.

## Cas limites

- Date ISO `AAAA-MM-JJ` lue en date locale (aucun décalage de fuseau) ; date impossible → affichée telle quelle.
- Échéances `2027`, `2027-T3`, `2027-09-30` formatées ; autre valeur → affichée telle quelle.
- Code de statut inconnu → le code est affiché, jamais une clé i18n brute.
- Toute clé `t('…')` littérale du code doit exister en français (test).

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E01-F03.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
