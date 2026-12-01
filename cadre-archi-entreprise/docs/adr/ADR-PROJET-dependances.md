# ADR projet · Dépendances entre initiatives, lots et décisions (L4-E02)

**Statut** : accepté (epic L4-E02, 1er décembre 2026). Complète `ADR-PROJET-registre-des-decisions-et-portefeuilles.md` (type `derogation`) et `ADR-PROJET-scenarios-compositions-et-cliches.md` (composition affichée, même schéma d'effet à l'acceptation).

**Contexte** : `CLAUDE.md` interdit d'ajouter un lien ou de changer le schéma d'un type sans ADR projet. La spec (`docs/spec-roadmap.md` › Dépendances déclarées) demande qu'une initiative ou un lot dépende d'une initiative, d'un lot ou d'une décision, avec une nature et une criticité. L4-E01 avait posé le lien dans un schéma **local au lot** (`LienLot`) en prévoyant sa promotion. La spec ne dit pas non plus comment une décision de dérogation désigne le lot dont elle classe l'alerte.

**Décisions** :

1. **`depend_de` rejoint l'union globale `Lien`** (source : initiative). Attributs, **définis une fois** (`dependances.ts`) et partagés avec `LienLot` : `nature` (`fin_debut` par défaut, `debut_debut`, `livrable`), `criticite` (`bloquante` par défaut, `souhaitable`), `justification` (nulle par défaut), `livrable_attendu` (nul par défaut ; requis quand la nature est `livrable`). Un fichier d'avant reste lisible : tout est défaut.
2. **Cible** : `CibleDependance` = ID de lot (`INI-009-L1`), d'initiative ou de décision. Le lot n'est pas un type d'objet : `LotIniId` passe dans `id.ts` (réexporté), la cible de `depend_de` est un schéma à part, et pour le couple de liens un lot compte comme une initiative. Couples ajoutés : `initiative depend_de initiative`, `initiative depend_de decision`, `decision deroge initiative`.
3. **Sources** : une initiative sans lot est un lot implicite désigné par l'ID de l'initiative ; une initiative avec lots porte un `depend_de` agrégé (début le plus tôt de ses lots non abandonnés ; chacun de ses lots pour les cycles). Un lot déclare dans l'entrée de lot de l'initiative (`LienLot`), comme L4-E01.
4. **Écriture** par commandes dédiées (`declarerDependance`, `retirerDependance`) : le lien n'entre pas dans `LIENS_GERABLES`. Refus : auto-dépendance, cible inconnue à la déclaration, `livrable_attendu` manquant. **Un cycle n'est jamais refusé** : il est enregistré et signalé avec son chemin, exclu des calculs de dates.
5. **Dérogation** : lien `decision deroge initiative { dependance }` (`cible` : la source citée, lot ou initiative ; `dependance` : la cible concernée, nulle pour toutes). Posé par `proposerDerogationDependance` ; **accepté**, il classe l'alerte pour la source citée. Aucune écriture à l'acceptation : l'effet est **lu** (les décisions acceptées portant `deroge`) ; alerte `derogation_sans_effet` à la lecture si la dépendance n'existe plus. Le lien ne se gère pas à la main.
6. **Alertes** (`prerequis_non_tenu`, `prerequis_en_retard`, `dependance_orpheline`, `decision_non_tranchee`, `cycle`) : calculées à la lecture, jamais stockées, jamais bloquantes ; niveau selon la criticité.
7. **Port `Index`** : `dependancesEntrantes(cible)` ; `liensEntrants` continue d'exclure les lots (aucun consommateur existant n'en voit).
8. **Migration** : étape `dependances` de `ETAPES_MIGRATION` (après `validation`) : attributs explicites écrits, auto-dépendances et cibles introuvables signalées `a_saisir`, rien supprimé.

**Conséquences** : `typage.md` (couples `depend_de`, `deroge`, ID de lot cible) et `stockage.md` (étape `dependances`) complétés ; aucun nouveau type d'objet ni port de stockage.
