# L2-E01-F03 · Carte et alertes

**Epic** : L2-E01 · Capacités métier  
**Lot** : Lot 2  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : L2-E01-F01  
**Référence spec** : Écrans › 9

## Story

En tant qu'architecte, je veux la carte des capacités colorée par couverture, TIME ou gaps, avec ses alertes.

## Critères d'acceptation

- [ ] Conforme à la maquette 09_capacites
- [ ] Alertes : sans application, redondance, critique servie par une appli à éliminer

## Règles métier

Les calculs sont fixés dans `docs/epics/L2-E01.md` (« Règles de calcul ») ; elles reprennent la spec, Écrans › 9.

1. **Carte** : les capacités actives groupées par domaine ; chaque cellule porte le libellé et le nombre d'applications servantes (« Vue carte »).
2. **Coloration au choix** (« Vue carte ») : par couverture applicative (couverte, partielle, sans application, redondante), par classement TIME des applications (le plus sévère), par nombre de gaps ouverts.
3. **Alertes** (« Alertes ») : sans application ; servie par plusieurs applications (redondance) ; critique servie uniquement par des applications à éliminer.
4. Une application servante est liée par `sert` et n'est pas décommissionnée ; un gap compte s'il est `ouvert` et `porte_sur` la capacité.
5. Lecture seule, tout rôle reconnu ; aucune écriture, pas d'assistant.
6. Chaque cellule mène à la fiche de la capacité ; chaque application et gap cité est un lien d'ID (`IdLink`).

## Critères d'acceptation (détaillés)

- Étant donné une capacité sans application, quand on ouvre la carte, alors elle est « sans application » (rouge), listée dans l'alerte « Sans application » avec ses gaps ouverts sans initiative.
- Étant donné une capacité servie par deux applications totales, alors « redondante » et listée dans « Redondances » avec le nombre d'applications.
- Étant donné une capacité servie par une seule application partielle, alors « partielle » ; avec deux applications dont une partielle seulement, « redondante » ; avec deux partielles, « partielle ».
- Étant donné une capacité de criticité haute servie uniquement par des applications classées `eliminate`, alors elle figure dans « Criticité à risque » ; si une servante est classée autrement, non.
- Étant donné le mode « Classement TIME », alors chaque cellule prend la couleur du classement le plus sévère de ses servantes, et l'étiquette le classement (« 1 · Eliminate ») ; « Gaps ouverts » : couleur selon 0, 1, 2 et plus.
- Étant donné une application décommissionnée, alors elle n'est pas comptée.
- Étant donné aucune capacité, alors un état vide explicite ; en cas d'erreur de l'API, l'écran d'erreur avec « réessayer ».
- Les sous-capacités n'ont pas de cellule : elles sont comptées dans leur capacité parente.
- Aucun texte en dur ; toutes les couleurs par variables CSS ; navigation clavier (les cellules sont des liens) et contraste AA.

## Cas limites

- Capacité sous un domaine retiré ou sans parent actif : non affichée (jamais d'erreur).
- Lien `sert` dont la couverture n'est pas renseignée (fichier antérieur) : compté comme partiel.
- Application servante sans classement TIME : ignorée du calcul TIME ; si aucune servante n'a de classement, « sans classement ».
- Capacité sans criticité : jamais « critique ».
- Mode dégradé sans IA : sans objet.

## Dépendances

L2-E01-F01 (type et liens). Indépendante de L2-E01-F02.

## Questions ouvertes

1. Règle de couverture « partielle » contre « redondante » quand les deux s'appliquent : hypothèse prudente, la couverture partielle l'emporte.
2. « À éliminer » = classement TIME `eliminate` seulement.
3. La liste en arborescence de la spec n'a pas d'écran propre : la carte la remplace dans cet epic.
4. Seuils de la coloration par gaps ouverts (0, 1, 2 et plus) : à confirmer.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E01-F03.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
