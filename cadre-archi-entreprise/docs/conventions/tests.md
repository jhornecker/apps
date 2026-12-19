# Tests

- **Domaine** : tests unitaires exhaustifs des cycles de vie, des couples de liens et des règles de cohérence. C'est la partie la plus testée.
- **Use cases** : au moins un test par commande et par requête, avec des adaptateurs **en mémoire** (`DepotObjetsMemoire`, `IndexMemoire`, `AssistantFactice`, `HorlogeFixe`).
- **Adaptateurs** : tests d'intégration sur un répertoire temporaire (fichiers) et une base SQLite en mémoire.
- **Contrats** : chaque adaptateur d'un même port passe la même suite de tests de contrat.
- **Front** : composants du socle en unitaire, parcours clés en Playwright.
- **Filet Playwright** (`packages/e2e`, `pnpm e2e`, LLD `docs/lld/TECH-E03-P01a.md`) : un fichier par parcours métier ; avant chaque fichier, le jeu fictif de référence (`seeds/referentiel`) est recopié et l'API relancée dessus ; session d'essai du BFF (aucun IdP, voir `securite.md`), assistant et endoflife factices, aucun appel sortant. Sélecteurs par rôle, libellé et texte, jamais par classe CSS. **Vert** : le parcours passe aujourd'hui et bloque la fusion des lots ; **cible** (`test.fail()`, P01b) : comportement décidé mais pas encore livré, la source citée dans le test. CI : `cadre-e2e` sur `epic/**` et `lot/**`, rapport HTML en artefact.
- **Maquette** : pour chaque écran passé par la maquette, un **test de concordance** (`packages/maquette/tests/`) joue le même scénario (lectures, création, refus, modification, relecture) sur le faux serveur et sur le vrai, à partir du même jeu fictif, et compare statut, code d'erreur et corps. Obligatoire : sans lui, l'écran n'est pas rendu au vrai serveur.
- **Rendu Python** : pytest qui ouvre le pptx généré et vérifie les textes attendus.
- **IA** : jeu de calibrage (2 ou 3 initiatives réelles anonymisées) exécuté à chaque changement de prompt ou de modèle ; pas en CI par défaut (coût).
- Données de test fictives uniquement ; jamais de données client dans le dépôt.
- Une feature n'est terminée que si `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent.
