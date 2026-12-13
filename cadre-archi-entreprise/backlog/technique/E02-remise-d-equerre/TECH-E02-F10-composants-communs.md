# TECH-E02-F10 · Composants communs du front (4 composants)

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P3  
**Chaîne d'agents** : dev-front → audit (comparaison d'écran)  
**Source** : fil « Faire émerger des composants communs » (analyse jscpd du 12 déc., lot validé par le porteur, gelé)

## Story

En tant que développeur du front, je veux un composant commun pour chaque motif recopié, afin qu'une correction (accessibilité, texte « en cours ») se fasse une fois.

## Constat et correction attendue

Le détail et les fichiers sont dans le fil d'origine ; ce fil fait le lot en une fois, après le gel.

1. **Pied de fenêtre « Annuler / Valider »** : `PiedDialogue`, ou un slot par défaut de `Dialogue.vue`, avec l'état « en cours ». Il est recopié dans `FenetreEquipe`, `FenetrePortefeuille`, `FenetreRattachement`, `DialogueGraphe`, `DialogueVerdict`.
2. **Icône « i »** : `IconeInfo.vue`, au lieu du SVG recopié dans `SansBudgetCampagne`, `SourceDates` et deux autres fichiers.
3. **Menu flottant** : composable `useMenuFlottant` commun à `PastilleEditable` et `PastilleRole` (positionnement, clic extérieur, Échap, défilement). Relire de près l'accessibilité clavier.
4. **Groupe de cases** : `GroupeCases` (légende, choix, valeurs cochées), pour `FiltresAdherences` et `FiltresGaps`.

Hors lot (au fil de l'eau) : `SelecteurEquipe`, petits restes, fixtures de tests (`masse-fixtures.ts`).

## Test de fin

- [ ] Captures avant et après identiques sur les écrans concernés.
- [ ] Tests front ciblés verts ; jscpd en baisse sur `packages/front` (hors tests).

## Avancement (12 déc.)

- Fait : `PiedDialogue` (FenetreEquipe, FenetrePortefeuille, FenetreRattachement, DialogueGraphe, DialogueVerdict) ; `IconeInfo` (SourceDates, LexiqueCampagne, SansBudgetCampagne, BandeauCampagnePeriode, DialogueInvitation) ; `useMenuFlottant` (PastilleEditable, PastilleRole, comportement clavier inchangé, tests existants verts) ; `GroupeCases` (FiltresGaps, FiltresAdherences). Tests : `pied-dialogue`, `groupe-cases`. Convention `front-nuxt.md` mise à jour.
- Pas vérifié : rendu visuel en navigateur (aucune capture avant/après) ; la construction de la maquette est vérifiée par la CI.
