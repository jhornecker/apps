# TECH-E02-F02 · Bugs Sonar (27)

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P1  
**Chaîne d'agents** : dev-back / dev-front → audit  
**Source** : `/mnt/project-files/audit/sonar-issues-12dec.json` (`type = BUG`)

## Story

En tant que responsable de la solution, je veux que les 27 bugs signalés par Sonar soient corrigés ou justifiés, afin que la note de fiabilité remonte.

## Constat et correction attendue

**S2871, `sort()` sans comparateur (18, critiques).** Le tri par défaut compare des chaînes UTF-16 : les accents et les nombres sont mal triés. Correction : un comparateur explicite. Pour du texte affiché, `localeCompare(…, 'fr')` ; pour des identifiants ou des dates ISO, un comparateur ordinal nommé (par exemple `comparerChaines`). Sur des nombres, `(a, b) => a - b`. Faire le choix cas par cas, sans changer l'ordre attendu par les tests. Fichiers :
- application : `requetes/matrice-gaps.ts:129`, `requetes/roadmap-vues.ts:234`, `requetes/exporter-liste.ts:80`, `requetes/equipes.ts:94`, `requetes/ecran-technologies.ts:155`, `requetes/historique-exercice.ts:53`, `chat/tableau/classer.ts:93` (2), `chat/masse/alertes-masse.ts:71`, `memoire/source-cycle-de-vie-memoire.ts:24`, `commandes/propositions-notation.ts:54`, `commandes/synchroniser-technologies.ts:52` ;
- domaine : `roadmap-lecture.ts:89`, `rattachement.ts:19`, `architecture.ts:104`, `historique.ts:162`, `budget-passage.ts:94`, `budget-montants.ts:696`.

**S6959 et S7727, `reduce()` sans valeur initiale ou avec une fonction passée directement (3).** `chat/tableau/colonnes.ts:264` (`fusionner`), `domaine/src/cycle-de-vie.ts:122`. Correction : donner la valeur initiale, et passer `(acc, x) => fusionner(acc, x)`. Un tableau vide ne doit plus lever d'erreur.

**S5850, priorité des opérateurs dans une regex (3).** `chat/source/verifier.ts:24`, `domaine/src/catalogue-saisie.ts:200`, `domaine/src/technologies.ts:184`. Correction : grouper les alternatives (`^(?:a|b)$`). Ajouter un test sur une valeur qui passait à tort.

**Front (3).**
- `components/adherences/ArbreOrdreConstruction.vue:145` : un `<g>` cliquable sans équivalent clavier. Il faut `tabindex="0"`, `role="button"`, `@keydown.enter/space`, ou un vrai bouton.
- `components/fiches/CarteLot.vue:37` : un `<li>` hors de `<ul>`/`<ol>`.
- `components/socle/FiltresAccordeon.vue:28` : `:slotted` n'est pas reconnu par Sonar CSS, c'est un faux positif. À marquer « safe », avec la justification « pseudo-classe Vue SFC scoped ».

## Avancement (12 déc.)

- S2871 : les 18 tris passent par `comparerCodes` (domaine, `ordre-ids.ts`). C'est l'ordre binaire de `sort()`, écrit explicitement : l'ordre ne change pas. Test : `domaine/tests/bugs-sonar.test.ts`.
- S6959, S7727 : valeur initiale donnée (`colonnes.ts`, `cycle-de-vie.ts`).
- S5850 : alternatives groupées (`verifier.ts`, `catalogue-saisie.ts`, `technologies.ts`), testées.
- Faux positifs, à marquer dans Sonar :
  - `ArbreOrdreConstruction.vue:145` : le `<g>` a déjà `tabindex="0"`, `role="button"` et `@keydown` ; Sonar ne reconnaît pas `@keydown` de Vue.
  - `CarteLot.vue:37` : la racine `<li>` du composant est rendue dans le `<ol>` d'`OngletLots.vue:143`.
  - `FiltresAccordeon.vue:28` : `:slotted` est une pseudo-classe des SFC Vue.

## Test de fin

- [ ] Un test par famille : tri avec des accents (« Éco » avant « Fin »), `reduce` sur un tableau vide, regex sur une valeur limite, clavier sur l'arbre (Entrée ouvre le nœud).
- [ ] Tests ciblés des fichiers touchés verts.
- [ ] Au scan suivant : 0 bug ouvert, ou seulement des faux positifs justifiés.
