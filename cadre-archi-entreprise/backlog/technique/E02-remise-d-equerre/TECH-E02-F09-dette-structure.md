# TECH-E02-F09 · Dette de structure et de lisibilité

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P3 (au fil de l'eau, fichier par fichier)  
**Chaîne d'agents** : dev-back / dev-front → audit  
**Dépend de** : F02, F03 (ne pas mélanger correctifs de bug et refactoring dans le même commit)  
**Source** : audit Opus P3 ; Sonar (952 code smells) ; lot de dette PR 82 (20 fonctions déjà découpées)

## Story

En tant que développeur, je veux des fonctions et des fichiers de taille raisonnable et une seule façon de faire chaque chose, afin de modifier le code sans effet de bord.

## Constat et correction attendue

**Complexité.**
- Sonar S3776 : 166 fonctions au-dessus de 15, dans 129 fichiers ; la PR 82 en a traité 20.
- Restent signalées : dans `application/src/chat/` (`contexte.ts`, `carte-creation.ts`, `defauts-contexte.ts`, `normaliser-creation.ts`, `alertes-masse.ts`, `lignes.ts`, `segment.ts`, `modification/alertes.ts`, `gardes.ts`, `normaliser.ts:141`, `outils-creation.ts`, `outils-masse.ts`, `source/calibrer.ts`, `verifier.ts`, `arbitrage.ts`, `texte.ts`, `colonnes.ts:59`), `import/interpreter.ts` (`lireColonne`, 36), `commandes/importer-collecte.ts` (`traiterLot`, 38), `adaptateurs/fichiers/src/migration.ts` (3 fonctions de 22 à 28 et plus).
- Même méthode que la PR 82 : découpe en fonctions nommées, sans changement d'API, tests existants verts.
- `api/src/erreurs.ts` reste un `switch` exhaustif typé : exclu volontairement.

**Fichiers géants.** Découper par domaine, sans changer les routes ni les exports publics :
- `api/src/routes.ts` (58 Ko) ;
- `domaine/src/conversation.ts` (66 Ko) ;
- `front/components/fiches/OngletPlanning.vue` (942 lignes) ;
- le type `DepsApplication`.

**Doublons.**
- Deux formats de montant, `eurosCompacts` et `formaterMontant` : n'en garder qu'un.
- Les doublons domaine/front repérés par jscpd (`tags.ts`, `carte-time`, `arbre-enjeux`/`enjeux-okr`) : le front importe le domaine si la règle d'architecture le permet.

**Lisibilité (Sonar).**
- S3358, ternaires imbriqués (237) ; S7735, conditions niées (67) ; S4624, gabarits imbriqués (36) ; S2004, fonctions imbriquées (22) ; S4325, assertions inutiles (18).
- Proposer d'activer les règles ESLint équivalentes (`no-nested-ternary`, `@typescript-eslint/no-unnecessary-type-assertion`…) en avertissement, puis corriger par paquets. **Décision porteur** avant d'activer une règle en erreur.

**Nommage et maquette.**
- MEP : le code mélange français et anglais (`routes-mep.ts`, mais `Release` et `ajouterRelease`). Aligner sur le français, sans changer les fichiers de données.
- Maquette : deux registres de personnes fictives incohérents (Distrinova, Brico Démo) à fusionner. `/chat/etat` recopie les limites du chat au lieu de les lire.

## Test de fin

- [ ] Sonar S3776 sous 50 ; aucun fichier source au-dessus de 1 000 lignes hors données ; un seul format de montant.
- [ ] Tests ciblés verts à chaque commit ; aucun test réécrit pour passer.

## Avancement (12 décembre 2026)

- **Complexité** : mesurée avec la règle Sonar `sonarjs/cognitive-complexity` (seuil 15) sur le code TypeScript serveur, adaptateurs, MCP, maquette et front (`.ts`) : **158 → 0** fonctions au-dessus de 15 (deuxième passe le 12 décembre après-midi, demande du porteur). `lireColonne` et `traiterLot` ont été traités (PR 94).
- `api/src/erreurs.ts` reste un switch exhaustif (non signalé par la mesure cognitive). Le proxy BFF `front/server/api/[...chemin].ts` est découpé à la main, ordre des contrôles inchangé (écriture, jeton, chemin, taille) ; la règle de délai sort dans `bff/proxy.ts` avec son test.
- Vérifié : `pnpm verifier` vert (505 fichiers, 8 960 tests), aucun test modifié, aucune API ni aucun code d'erreur changé.
- **Doublons, format de montant** : déjà unique. `eurosCompacts` n'existe plus (retiré par 581aec69, le Flash passe par `formaterMontant` de `front/app/utils/budget.ts`, sortie « 400 k€ ») ; aucun autre formateur k€/M€ dans le front ni la maquette. Rien à changer.
- **Doublons, domaine/front** : laissés en l'état, volontairement. La règle `front-sans-domaine` de `.dependency-cruiser.cjs` interdit au front d'importer `@cadre/domaine` (le front ne connaît que les contrats d'API) et `front/package.json` ne le déclare pas. `tags.ts`, `carte-time` et `enjeux-okr.ts` restent donc des copies front. Les lever demanderait une décision d'architecture du porteur (assouplir la règle ou extraire un paquet pur partagé).
- Pas fait : fichiers géants (`routes.ts`, `conversation.ts`, `OngletPlanning.vue`, `DepsApplication`), règles ESLint de lisibilité, nommage MEP, registres de personnes de la maquette.
- **Nommage MEP** : décision porteur (12 décembre, 20 h 10) : « release » reste le terme officiel, dans le code comme à l'écran et dans les données. Pas de renommage.
- **Maquette** : un seul registre de personnes fictives (`personnesMaquette()`), le sélecteur du bandeau en dérive. `/chat/etat` lit les limites dans `LIMITES_CHAT` (`limitesAffichees()`).
