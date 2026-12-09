# UX-E10-F14 · Export et import xlsx de la notation du parc

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; application (export, import), adaptateur `xlsx`, API ; boutons dans F09  
**Sources** : N7 (B : import d'un fichier tableur, obligatoire dès le départ) ; maquette validée le 6 décembre 2026, `06_saisie_criteres.html` (« Exporter en xlsx », « Importer un xlsx rempli »)  
**Dépend de** : F01, F02 ; import existant (`application/src/import/`, adaptateur `xlsx`)  
**LLD** : **court**, `docs/lld/UX-E10-F14.md` (feuille, colonnes, aperçu, application des lignes)

## Contexte

L'import xlsx existant **crée** des objets (feuilles par type, dont `applications` avec `adequationFonctionnelle` et `santeTechnique`) via la zone de préparation. Noter tout le parc demande l'inverse : **mettre à jour** les applications existantes. On exporte un classeur de notation pré-rempli, on le remplit (ou le fait remplir), on le réimporte avec un aperçu, et rien n'est écrit sans validation.

## Story

En tant qu'architecte, je veux exporter la notation du parc dans un tableur, la faire compléter puis la réimporter avec un aperçu des changements, pour noter des dizaines d'applications d'un coup.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-XLS-01 | **Export** : une feuille `notation`, une ligne par application non décommissionnée : ID, titre (lecture seule), criticité, nombre d'utilisateurs, six critères (codes neutres, listes de validation avec les libellés), santé et adéquation retenues, motif, TIME décidé (lecture seule), date de dernière revue (lecture seule). Une feuille `aide` (barème, codes). | N7 |
| RG-XLS-02 | **Import** : lecture en données seules (`securite.md`) ; lignes rattachées par ID ; une ligne d'ID inconnu, un code inconnu, une note hors 1 à 5 sont des **erreurs par ligne**, jamais bloquantes pour les autres. | `securite.md`, import existant |
| RG-XLS-03 | **Aperçu** avant écriture : par application, les changements (avant → après), la note proposée qui en résulte, les erreurs ; on coche les lignes à appliquer. | `ia.md` (geste humain), import existant |
| RG-XLS-04 | **Application** : critères écrits avec la provenance `importe` ; une note saisie dans le classeur est retenue en mode `manuelle` (pas de proposée) ou `forcee` (différente de la proposée, motif repris s'il existe) ; une cellule vide **ne change rien** (pas d'effacement par l'import). Chaque application écrite est tracée (note d'écriture `importerNotation`). | N1, N6 |
| RG-XLS-05 | Import borné (taille, nombre de lignes), limitation de débit, architecte. | `securite.md` |

## Critères d'acceptation

- [ ] Commandes `exporterNotationParc` et `importerNotationParc` (aperçu, puis application des lignes cochées)
- [ ] Libellés de colonnes et de listes par l'adaptateur `xlsx` (`langues/fr.ts`), codes neutres dans les cellules
- [ ] Aller-retour : un classeur exporté puis réimporté sans modification ne produit **aucun** changement
- [ ] Tests sur un classeur fictif (erreurs par ligne, cellules vides, note forcée)

## Critères Étant donné / Quand / Alors

- Étant donné APP-009 sans santé, quand j'importe stabilité `bonne` et dette `faible`, alors critères écrits (provenance `importe`), santé proposée 5, santé retenue inchangée tant que non saisie.
- Étant donné APP-010 avec santé 3 et adéquation 1 saisies, alors deux notes `manuelle`, APP-010 placée.
- Étant donné une ligne APP-099, alors erreur `id_inconnu`, les autres lignes passent.
- Étant donné une cellule vide sur un critère renseigné, alors le critère est conservé.

## Impacts modèle et stockage (existant → cible)

- Nouvelle feuille de gabarit `notation` (mise à jour, pas création), à côté de `FEUILLES` existantes ; l'import de création existant n'est pas modifié.
- Aucun champ ajouté au modèle ; **aucune migration**.
- Conventions à mettre à jour lors du dev : `stockage.md` (note d'écriture `importerNotation`) ; `securite.md` inchangé.

## Maquette de référence

`06_saisie_criteres.html#parc` (boutons d'export et d'import) ; l'aperçu reprend l'écran d'import existant (`pages/import.vue`), à adapter.

## Tests

- Application : export, import (aperçu, application partielle, erreurs, aller-retour neutre), refus hors rôle.
- Adaptateur : listes de validation, lecture sans formules.

## Questions ouvertes

1. **Effacer par l'import** : une cellule vide ne change rien (proposé) ; faut-il un code explicite (`-`) pour effacer ?
2. Une valeur importée est-elle **validée d'office** (proposé) ou à valider comme une proposition (F01 Q3) ?
3. L'aperçu réutilise-t-il la zone de préparation existante ou un écran dédié dans le parc ?
