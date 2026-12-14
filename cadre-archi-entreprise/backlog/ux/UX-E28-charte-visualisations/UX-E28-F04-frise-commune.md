# UX-E28-F04 · Frise d'étapes commune

**En tant que** lecteur, **je veux** que la frise de l'initiative et le fil de l'exercice aient le même dessin, **afin de** les lire pareil.

- Un composant `components/socle/FriseEtapes.vue`, utilisé par `ParcoursValidation` (frise de la fiche initiative) et `EtapesExercice` (fil de l'exercice) ; rien d'autre.
- Commun : taille du rond, trait, coche sur l'étape faite, halo sur l'étape en cours, nom puis une ligne de précision.
- Options : étapes cliquables ou non ; jalons en losange (portes A et B en grand ; revue intermédiaire en petit losange posé sur le trait, plein avec coche si tranchée, contour ambre si à rendre, aucune affichée d'office) ; étiquette « Vous êtes ici » ; phrase d'état au-dessus (dans `FriseOuOnEnEst`).
- Le fil de l'exercice ne change pas d'aspect ; seule la frise de l'initiative change (ronds plus grands et numérotés, coche sur ce qui est fait).
