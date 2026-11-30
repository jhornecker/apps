# ADR projet · Scénarios, compositions et clichés (L4-E08)

**Statut** : accepté (epic L4-E08, 30 novembre 2026). Complète `ADR-PROJET-registre-des-decisions-et-portefeuilles.md` (décision de type planification) et `ADR-PROJET-id-decisions-et-instances.md`.

**Contexte** : `CLAUDE.md` interdit d'ajouter un type ou un lien sans ADR projet. La spec (`docs/spec-roadmap.md` › Scénario, composition, cliché) décrit un type `scenario` indexé, une composition calculée et enregistrable, un cliché figé. Elle ne dit pas comment une décision de planification désigne son scénario, ni comment ranger un fichier qui ne doit jamais être réindexé.

**Décisions** :

1. **`scenario` est un type d'objet** (`TYPES_OBJET`, dossier `scenarios/`, indexé, historisé). ID `SCN-NNN` (outil) ou `SCN-<CODE>-<SUFFIXE>` en majuscules, chiffres et tirets (`SCN-DIG-B`, `SCN-MA-DSI-REF` pour le portefeuille `ma_dsi`).
2. **Statuts** `brouillon`, `soumis`, `elu`, `archive` (codes de la spec). `elu` n'est posé que par l'acceptation d'une décision de planification ; l'ancien élu du portefeuille passe `archive` dans la même opération. La référence créée par la migration est élue sans décision (`eluPar` nul).
3. **Lien `elit`** : `decision → scenario`, sans attribut, couple ajouté à `COUPLES` et à l'union `Lien`. Il désigne le scénario qu'une décision de type `planification` propose d'élire ; la décision acceptée en est la preuve (`eluPar` en est le reflet sur le scénario). Lien porté par le fichier de la décision (source), le sens inverse vient de l'index.
4. **Placements** : tableau `{ lot, debut, duree }` dans le fichier du scénario ; `lot` est un `LotIniId` ou, pour le lot implicite d'une initiative sans lot, un `IniId`. Jamais de période dans le fichier de l'initiative (spec). Seule la présence en double d'un lot est refusée par le schéma ; le reste est alerte.
5. **Composition et cliché ne sont pas des types d'objet** : ils ne sont ni indexés, ni liés, ni historisés. Ils sont **écrits une fois** (création exclusive, jamais réécrits) dans `compositions/CMP-AAAA-NN.md` et `cliches/CLI-AAAA-NN.md` (en-tête YAML `snake_case`, tableaux de lignes à clés fixes, aucune clé dérivée d'une donnée). L'observateur de fichiers et la reconstruction de l'index ne les voient pas : un cliché ne devient jamais source de vérité (RG-SCN-04). Leur état est recalculé à la lecture, jamais lu du fichier pour une composition ; celui d'un cliché est celui de l'instant figé.
6. **Un cliché contient** la composition (portefeuille → scénario ou `souhaite`), l'état et les raisons, puis, par portefeuille, les placements effectifs de chaque lot (période calculée), les priorités et rangs (vides avant L4-E05), les dépendances de lots (`depend_de`), les verdicts (vides avant l'extension Capacité) et la consolidation de chaque initiative.

**Conséquences** : `docs/conventions/typage.md` (ID `ScnId`, couple `elit`) et `stockage.md` (dossiers `scenarios/`, `compositions/`, `cliches/`, étape de migration) sont complétés ; deux ports et deux adaptateurs supplémentaires ; aucune modification des schémas existants hormis `Lien` (nouveau membre).
