# Bilan global — lots 4, 5 et 6

Branche de travail : `chore/bilan-global-audit-pnpm` (issue de `develop-cadre`). Ce document consolide les bilans d'epics (`docs/epics/`), il ne les remplace pas.

## 1. Ce qui est livré

| Lot | Epic | Contenu | Réserves principales |
|---|---|---|---|
| 4 | L4-E01 à L4-E10 | Portefeuilles et lots, dépendances, adhérences, planification, priorisation, réversibilité, décisions et instances, scénarios, roadmap, validation (portes A/B) | Vues capacitaires reportées puis livrées en L5-E01b |
| 5 | L5-E01 | Capacité (extension) : gabarits, besoin, verdict, lissage, export/import xlsx, équipes transverses | Export pptx du scénario retenu reporté ; signal d'adhérence « même squad » non fait |
| 5 | L5-E01b | Vues capacitaires : onglet par squad (`/planification`), onglet agrégé et export pptx (`/roadmap`), bande transverse | Vue par projet de la roadmap reportée ; écarts aux maquettes (plafond, occupation moyennée) |
| 5 | L5-E02 | Observabilité : journaux JSON, mesures, `GET /observabilite/sante`, page `/sante` | Mesures non persistées ; pas d'export Prometheus/OTel ; quelques journaux hors format |
| 6 | L6-E01 | Licence : comptage des contributeurs actifs (90 jours), palier, historique 12 mois, carte dans Paramétrage | Paliers « à fournir » ; pas de cache ; historique recalculé |

État du gate à la fin du lot 6 : lint, typecheck, depcruise (0 violation) et 4 304 tests (209 fichiers) passent.

## 2. Qualité : ce qui est vérifié et ce qui ne l'est pas

Les « audits » des lots 4 à 6 sont des **relectures par l'auteur** : les agents n'ont pas pu lancer de sous-agents. Ils ne remplacent pas un audit indépendant.

Vérifié en réel (Chrome headless, 1 440 et 390 px, API réelle en mémoire ou sur fichiers) : les nouveaux écrans de chaque epic, l'absence de trace des extensions inactives, les 403 par rôle sur les endpoints.

**Jamais vérifié sur les lots 4 à 6** :
- stack complète (Nuxt, BFF, CSRF, OIDC) et Docker ; le filtrage de menu et les contrôles de rôle des pages ne sont testés qu'en unitaire ;
- Playwright (non installé) et comparaison pixel aux maquettes (faite à l'œil) ; thèmes autres que clair ;
- lecteur d'écran / axe ;
- vrai LLM (`rediger_lissage`, assistant) ;
- pptx ouvert dans PowerPoint (rendu LibreOffice seulement) ; dépôt d'un vrai .xlsx depuis le navigateur ; classeur issu d'Excel ;
- migration d'un vrai référentiel ; performances sur gros volume (la licence, la vue par squad et le lissage n'ont pas de cache ni de mesure).

## 3. Décisions et hypothèses à confirmer par le métier

1. « Administrateur » = rôle architecte (page de santé, licence, export de réversibilité).
2. Seuils d'alerte de la santé (la spec n'en donne aucun) : p95 requêtes > 2 s ; 5xx > 5 % (avertissement) puis > 20 % (critique) ; appels IA en échec > 25 % ; au moins un rendu en échec ; reconstruction d'index > 30 s.
3. Paliers de licence 25, 50, 100, 250, 500 (la spec les marque « à fournir ») ; seuls les commentaires sont exclus des modifications comptées ; pas de liste nominative.
4. Capacité : charge répartie uniformément sur la durée du lot ; gabarit principal = le premier du portefeuille ; un lot porté par une seule squad (la fragmentation peut classer « hors capacité » un lot que le verdict agrégé ferait rentrer) ; édition du paramétrage des gabarits en lecture seule (le YAML fait foi).
5. Export pptx du scénario retenu : à planifier.

## 4. Dette technique connue

- Journaux ad hoc restant hors du journal structuré injecté : `commande_refusee`, `sortie_invalide` (`routes-aide.ts`), `assistant_echec`, `diagnostic_jeton`, `acces_refuse`. Ils passent désormais par `assainirChampsJournal` (voir §7), mais pas par le journal unique (audit m6, reporté).
- Mesures d'observabilité en mémoire, non partagées entre instances.
- Pas de cache sur le comptage de licence, la vue capacitaire par squad (rejoue `lirePlanification`) ni l'historique mensuel.
- Tests front : `happy-dom` est recréé 50 fois (8 s) ; piste de gain : `pool: 'vmThreads'` ou `isolate: false`.

## 5. Audit de dépendances (`pnpm audit`)

Avant : 44 alertes (5 faibles, 33 modérées, 6 hautes, 0 critique). Après cette branche : **11 alertes (3 faibles, 8 modérées, 0 haute, 0 critique)**.

Corrigé :
- `nodemailer` 7 → 10.6.2 (adaptateur notification ; l'API `createTransport` est inchangée, `@types/node` et `types: ["node"]` ajoutés au paquet car l'ancienne version apportait les types globaux par transitivité) ;
- `markdown-it` 14.1.0 → 14.3.3, `sanitize-html` 2.17.0 → 2.18.2 (front) ;
- `glob` et `minimatch` (dépendances de développement transitives de `@vue/test-utils`), via `overrides` dans `pnpm-workspace.yaml`.

**Reste ouvert : toutes les 11 alertes restantes viennent de Nuxt 3** (`nuxt`, `@nuxt/nitro-server`, `@nuxt/schema`, `@nuxt/vite-builder`). Les correctifs n'existent qu'en Nuxt 4 (ou n'ont pas de version corrigée pour la branche 3). C'est une montée de version majeure du front à traiter dans une epic dédiée, avec test sur la stack complète.

## 6. À préparer pour le bilan final

- **Audit complet du code** : fait (`docs/audit-independant-lots-4-6.md`), suites au §7.
- **Sonar** : les 811 retours ont été fournis et triés (§7). La couverture et la duplication ne faisaient pas partie de l'export : à fournir.
- **Vérifications bout en bout** de la section 2 sur un environnement avec la stack complète.

## 7. Suites de l'audit indépendant et des retours Sonar

Branche `chore/bilan-global-audit-pnpm`, un commit par thème. Gate à chaque commit : lint, typecheck, vitest (racine), depcruise. Résultat final : 4 316 tests passent (4 304 avant ; 12 de non-régression ajoutés), 0 violation depcruise.

### 7.1 Constats de l'audit indépendant

| Constat | État | Détail |
|---|---|---|
| M1 : Capacité inactive fuyait par le MCP et le chat | **Corrigé** | `masquerCapacite` est appliqué dans `creerRegistre` (`chat/registre.ts`), point commun au chat et au MCP, selon `extensionsActives`. Défaut sûr : sans liste d'extensions, Capacité est masquée. Tests : registre (`registre-capacite.test.ts`), chat (`chat.test.ts`), MCP (`capacite-inactive.test.ts`), avec les champs présents en base ; l'extension active rend toujours les champs. Les tests de fuite échouent sans le correctif. |
| M3 : nouvelle squad non proposée en fin de fenêtre | **Corrigé** | `proposerNouvellesSquads` calcule l'occupation sur les seuls trimestres connus de la fenêtre. Cas de l'audit (20 dev aux deux derniers trimestres) : 5 squads à 0,8 d'occupation au lieu de `[]`. Le milieu de fenêtre est inchangé. Limite assumée : un pic sur le seul dernier trimestre est évalué sur ce trimestre (la durée « soutenue » ne peut pas être vérifiée au-delà de la fenêtre). |
| M4 : 11 alertes `pnpm audit` Nuxt 3 | **Risque accepté, daté** | Section dédiée de `docs/conventions/securite.md` (1er décembre 2026) : avis applicables en production ou seulement en développement, mesures compensatoires, jalon de migration Nuxt 4 la semaine du 7 décembre 2026 (epic dédiée), expiration au plus tard le 31 janvier 2027. À valider par le responsable sécurité. La limitation des erreurs brutes côté BFF reste à vérifier dans l'epic de migration. |
| m1 : `as unknown as Decision` avec faux ID (`validation.ts`) | **Corrigé** | `inscriptionProchaineSeance` accepte déjà un type structurel : le brouillon lui est passé tel quel, sans cast ni faux ID. Les autres `as unknown as` (api, assistant, front) restent, hors périmètre. |
| m6 : journaux hors journal structuré, non assainis | **Corrigé en partie** | `routes-aide.ts`, `chat.ts`, `serveur.ts` (`journalAccesJson`), `main.ts` (diagnostic jeton) de l'API et `main.ts`, `serveur.ts` du MCP passent par `assainirChampsJournal`. Tests : courriel et jeton masqués, route sans chaîne de requête. Reporté : un journal unique injecté partout. |
| m4 : `chiffrage_non_ferme` et RG-GAT-03 | **Corrigé** | Arbitrage métier : le chiffrage est le budget de l'initiative (`valeur.cout`), figé par la porte B. `chiffrageNonFerme` (domaine, pure, date injectée) lève l'alerte orange si la porte B est franchie sans budget, de `portes.b.franchieLe` à la fin du 2e trimestre suivant celui du franchissement ; plus d'alerte porte B seulement prévue. Jamais bloquant. Tests : porte non franchie, franchie sans/avec budget, bords de trimestre, dates invalides, indépendance de `lot_avant_porte_b`. Hypothèse : budget donné = `cout` non nul (build et run renseignés). Après la fenêtre, plus d'alerte (lecture littérale de la spec). |
| M2 : RG-DEC-01 (décision acceptée modifiable) | **Décidé : comportement actuel conservé** | Arbitrage métier : une décision acceptée reste modifiable (on ne sait jamais si on doit la rouvrir). Le code est donc conforme. À aligner plus tard, avec les ADR : la ligne RG-DEC-01 de `docs/spec-roadmap.md` et l'ADR `registre-des-decisions-et-portefeuilles` disent encore « ne se modifie plus ». |

**Reportés** (constats structurants, hors mission) : m2 (entrée non validée castée en ID avant le contrôle d'accès), m3 (porteur sans périmètre de portefeuille sur scénarios, squads et lots), m5 (justification de surcharge transverse non obligatoire), m7 (cache et limite stricte de la licence), m8 (export du référentiel en base64 JSON en mémoire), m9 (détail d'erreur d'adaptateur dans le journal, déjà assaini par le journal structuré mais pas pour un chemin court), i1 à i5.

### 7.2 Retours Sonar (811 issues : 500 + 311)

Règle d'or tenue : aucun test n'a changé de résultat attendu, aucun `NOSONAR`, aucune règle lint désactivée. Les numéros de ligne de l'export ne correspondent pas toujours au code actuel (l'analyse porte sur un état antérieur) : chaque issue a été revérifiée sur le contenu.

| Règle | Signalées | Traitées | Remarque |
|---|---|---|---|
| S2699 (test sans assertion) | 1 | 1 | assertion sur les portefeuilles lus |
| S2871 (`sort` sans comparateur) | 20 | 20 | comparateur `(x, y) => Number(x > y) - Number(x < y)` : même ordre que le tri par défaut ; 6 occurrences non signalées traitées aussi |
| S6959 (`reduce` sans valeur initiale) | 5 | 5 | `periodeEnglobante` (domaine) et valeur initiale |
| S3923 (branche identique) | 1 | 1 | fonction identité supprimée, rendu inchangé (la logique « voulue » n'est pas déterminable : aucun libellé de statut ne devait être traduit) |
| S7781 (`replaceAll`) | 54 | 54 | expressions globales seulement |
| S7776 (`Set`) | 16 | 16 | |
| S7764 (`globalThis`) | 25 | 25 | `globalThis.window`, même objet |
| S7735 (condition négative) | 38 | 21 | les imbrications de ternaires sont laissées (S3358) |
| S7755 (`.at(-1)`) | 13 | 13 | |
| S6582 (chaînage optionnel) | 22 | 7 | les autres changeraient la lecture d'un `undefined` |
| S7780 (`String.raw`) | 19 | 17 | non traités : chaînes avec `\u${...}` (échappement invalide en gabarit étiqueté) |
| S4325 (assertion inutile) | 47 | 47 | détectées par `no-unnecessary-type-assertion` (73 assertions retirées au total), typecheck vert |
| S3863 (import en double) | 18 | 18 | |
| S4043, S7750, S6606, S7744, S7773, S7718 | 15 | 14 | S4043 : `toSorted`, `toReversed` ; `findLast` ; `??` |

**Faux positifs ou sans objet** (non modifiés) :
- S2187 (2 BLOCKER) : `depot-conversations-memoire.test.ts` et `memoire.test.ts` appellent des suites de contrat exportées (`contratDepotConversations`, `contratDepotObjets`, `contratIndex`, `contratDepotDocumentsFiges`) ; les tests existent à l'exécution. Pas de suppression.
- `Web:ItemTagNotWithinContainerTagCheck` (2) : `Chiffre.vue` (`dt`) et `LigneDependance.vue` (`li`) sont des composants dont le parent fournit le `dl` ou la `ul` (`sante.vue`, `SectionDependances.vue`, `BlocDependancesNonTenues.vue`). HTML valide ; l'enveloppe par composant dupliquerait la liste.
- S1128 (9) : imports signalés inutiles mais utilisés dans le code actuel (lint vert). S1854 (6) et S2681 (3) : variables et point-virgule de tête en réalité utilisés.
- S4782 (14) : `x?: T | undefined` est exigé par `exactOptionalPropertyTypes`.
- S7747 : `[...map.keys()]` copie volontairement avant suppression.

**Non traités, par prudence** (aucun changement de comportement toléré) :
- S3776 (102, complexité cognitive) et S2004 (13, imbrication de fonctions) : refactorisation de use cases et de requêtes, sans gain assez sûr pour cette passe. À planifier par module, avec les tests existants.
- S3358 (178, ternaires imbriqués) : réécriture hors cas triviaux, laissée.
- Web:S6819 (77, rôles ARIA) : `<output>`, `<fieldset>`, `<img>`, `<input>` changent l'affichage par défaut (en ligne, bordures) et les sélecteurs CSS ; non équivalents sans comparaison visuelle. Web:S6842, S6845, S6822, S6821 (12) pour la même raison.
- S4624 (32, gabarits imbriqués), S7743 (4), S2310 (2, compteur de boucle modifié dans le corps), S7763 (10, `export … from`), S7766 (6, `Math.min/max` sur des chaînes ou des trimestres), S7758 (14, `codePointAt`, `fromCodePoint` : changerait les empreintes et octets au-delà du plan de base), S7784 (`structuredClone` change le traitement de `undefined`), S7761 (`dataset` : `null` devient `undefined`, donc `Number(...)` change), S7778, S4138, S4144, S1871, S1994, S5843, S5869, S6564, S4323, S3735, S7765 (typage), S1135, `docker:S7020`.
- Couverture et duplication Sonar : non fournies.

### 7.3 Passe 2 Sonar (565 issues restantes)

Méthode : l'export JSON n'étant pas disponible, les occurrences ont été retrouvées avec des règles ESLint équivalentes (`eslint-plugin-sonarjs`, `eslint-plugin-unicorn`, `typescript-eslint` avec types) dans une configuration temporaire hors dépôt, sans toucher à `package.json`, au verrou ni aux règles lint du dépôt. Les décomptes ci-dessous sont ceux de cette détection sur le code non test : ils peuvent différer de ceux de Sonar. Règle d'or tenue : aucun test modifié (4 325 tests passent), aucun `NOSONAR`, aucune règle lint désactivée, lint, typecheck, vitest et depcruise verts à chaque commit. Quatre commits, un par thème.

**Traité**

| Règle | Traitées | Remarque |
|---|---|---|
| S7781 (`replaceAll`) | 20 sites | motifs littéraux simples passés en chaînes (`'\r\n'`, `'&'`, `'<'`, `'>'`, `'"'`, `"'"`, `'_'`, `':'`) ; 6 `.replace(/…/g, …)` devenus `replaceAll` avec la même expression |
| S7773 (`parseInt`) | 4 | `Number.parseInt` |
| S7741 (`typeof … === 'undefined'`) | 2 | `globalThis.window !== undefined` (la propriété d'un objet ne lève jamais) |
| S4323 (alias de type) | 1 | `ValeurEcart` (`string \| number \| null`) puis `ParamInsight` |
| S7747 | 1 sur 2 | la boucle synchrone qui ne supprime que la clé courante itère maintenant le `Map` directement ; l'autre (`purger`, avec `await` dans la boucle) garde la copie pour ne pas visiter des entrées ajoutées pendant les attentes |
| S7778 | 1 | un seul `push` à deux arguments |
| S7763 (`export … from`) | 10 | l'import est conservé quand le symbole sert aussi dans le fichier |
| S7735 (conditions négées) | 28 | branches affirmatives d'abord, disparues pour beaucoup avec le S3358 |
| S6582 (chaînage optionnel) | 13 sur 18 | seulement quand la comparaison porte sur une valeur jamais `undefined` |
| S6606 (`??`) | 3 sur 12 | `??=` sur deux `ref<number \| null>` ; branche `a === null ? null : (a)` réduite à `a` |
| S3735 (`void`) | 1 | `ecrireLigne` de `main.ts` passe en bloc ; sans `.catch` ajouté, donc comportement identique |
| S2310 (compteur modifié) | 2 | boucles `for (…; ; )` réécrites en `while` à l'identique (`utf8.ts`, `rattacher-capacite.ts`) |
| S5869 (doublon de classe) | 1 | `[A-Za-z…]` avec le drapeau `i` ramené à `[a-z…]` |
| S3358 (ternaires imbriqués) | 152 occurrences (environ 133 expressions) | `if`/`return` ou petites fonctions nommées ; évaluation paresseuse conservée ; calculs sortis seulement quand ce sont des lectures pures ; textes i18n inchangés |
| S4624 (gabarits imbriqués) | 26 | gabarit interne extrait dans une constante nommée |

**Reporté, avec la raison**

- S6551 (13) : les valeurs sont `unknown` (champs bruts YAML, cellules de tableau). `String(x)` s'applique aussi aux tableaux (`'a,b'`) et aux objets : une garde de type changerait le texte produit (tri et filtre de `tableau.ts`, formulaires). À traiter avec un type plus précis en amont.
- S7747 (1), S4138 (1, `schemas.ts` : la variable de boucle serait inutilisée, `no-unused-vars` du dépôt la refuse), S6606 (9 `||` sur des chaînes vides, où `??` changerait le résultat), S6582 (5, la comparaison porterait sur `null` ou `undefined`), S7765 (`slice()` → spread, hors liste).
- S1135, S2681, S2187, S1128, S1854, S4782, `ItemTagNotWithinContainerTagCheck` : faux positifs ou sans objet déjà étudiés en 7.2, non touchés.
- Occurrences situées dans des fichiers de test (S3358 : 23, S4624 : 2, S6551 : 6, S7735 : 1) : fichiers de test non modifiés.
- Hors périmètre de cette passe : S3776, S2004, Web:S6819, S6842, S6845, S6822, S6821, S7758, S7784, S5843, docker:S7020 (raisons en 7.2).
