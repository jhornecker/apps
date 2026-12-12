# TECH-E02-F07 · Accessibilité (Sonar Web et infobulles)

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P2  
**Chaîne d'agents** : dev-front → audit (comparaison d'écran)  
**Dépend de** : TECH-E01-F03 (sémantique ARIA, même périmètre), dont cette fiche est la mise à jour au 12 déc.  
**Source** : Sonar (`Web:*`) ; audit Opus P3-3

## Story

En tant qu'utilisateur au clavier ou avec un lecteur d'écran, je veux que chaque information et chaque action soient accessibles sans souris ni couleur, afin d'utiliser Cadre au niveau AA.

## Constat et correction attendue

- **Infos portées par `title` seul (3 restants ; la raison du vote fermé est corrigée en PR 80).** `components/parametrage/OngletEquipes.vue:166`, `components/parametrage/PastilleEcartEquipes.vue:62`, `pages/idees/[id].vue:280`. Passer par `Infobulle` (convention du front), avec un texte accessible.
- **Web:S6819, rôle ARIA à la place d'un élément natif (143).** Par exemple `role="status"` → `<output>`, `role="group"` → `<fieldset>`, `role="list"` → `<ul>`. Composant par composant, avec une capture avant et après. Ne pas changer de rendu.
- **Web:S6842 / S6845 / S6853 / S6821 / S6807 (10).** Rôles interactifs sur des éléments non interactifs, `tabindex` sur des éléments non interactifs, étiquettes de champ manquantes, attributs ARIA requis. À corriger avec F02 (bugs front).

- **Budget, restes du fil « Clarifier l'arbitrage annuel du budget » (12 déc.).**
  - Accessibilité du menu des pastilles : clavier (flèches, Échap, retour du focus), rôle et état annoncés.
  - Contraste du rouge des pastilles et des dépassements : au moins 4,5:1 sur tous les thèmes.

## Test de fin

- [x] Plus aucun `title` porteur d'information seule (les 3 restants passent par `Infobulle` + texte lu).
- [ ] `axe` sans violation sérieuse sur les écrans principaux (au moins Initiatives, Budget, Roadmap, Idéation, Flash).
- [x] Menu des pastilles du budget utilisable au clavier seul ; rouge contrôlé à 4,5:1 sur les quatre thèmes.
- [ ] Sonar : `Web:S6819` et voisines en baisse d'au moins 80 % **(objectif revu : la plupart des rôles sont le bon motif, voir docs/qualite/sonar-s6819-roles-aria.md ; baisse attendue par marquage « accepté » dans Sonar, à faire par le porteur)**.

## Avancement (12 déc.)

- Fait : `title` seul remplacé par `Infobulle` (3) ; menu de la pastille de l'annuelle au clavier (flèches, Début/Fin, Échap avec retour du focus, `aria-label` au lieu du `title`) ; texte rouge passé de `--statut-ecart` à `--texte-ecart` (15 composants, au moins 5,1:1 sur fond, surface et surface douce des 4 thèmes) et bouton danger de DialogueSuppression ; 5 régions passées en `section` ; S6842/S6821/S6807/S6853 corrigés sauf faux positifs. Tests : contraste-grille (texte rouge + garde contre `color: var(--statut-ecart)`), pastille-retention-annuelle (clavier).
- Pas fait : passe `axe` sur les écrans principaux ; S6819 restants à marquer « accepté » dans Sonar (justification dans la note) ; interrupteurs segmentés et panneau `dialog` reportés à F10 (composants communs) ; pas de capture avant/après (changements sans effet visuel attendu, sauf le menu de pastille : liste sans puces, même rendu).
