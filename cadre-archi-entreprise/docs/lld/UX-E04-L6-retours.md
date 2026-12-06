# LLD — UX-E04 · Lot L6 : retours du porteur après essai (R1, R3, R4, R5)

**Epic** : `backlog/ux/E04-campagne-budgetaire/EPIC.md`, section « Retours du porteur après essai (6 décembre 2026) » · **Lot** : L6, branche `lot/UX-E04-L6` · **Hors lot** : R2 (ordre « Arbitrage » / « Construction », non tranché) · **LLD amendés** : F05 (grille, R1), F06 (RG-RED, R3), F07 (onglet Réduire, R3), F09 (vues Budget et Capacitaire, R4, R5) · **Maquette validée par le porteur le 6 décembre 2026** : `docs/maquettes/campagne-budgetaire/l6/` (`index.html` : grille par portefeuille dans les quatre thèmes, vue Budget, vue Capacitaire) · **Dépend de** : lots L1 à L5 fusionnés dans `epic/UX-E04-campagne-budgetaire`.

Pas d'ADR (décision du porteur) : les décisions sont ici et dans l'EPIC. Aucune migration de fichier (§ R3.6).

## Décisions prises

| # | Point | Décision | Alternative écartée |
| --- | --- | --- | --- |
| L6-1 | **Nom de la commande d'ajustement** | Nouvelle commande **`acterAjustement`** ; `acterReduction` disparaît (use case, route, permission). Le préfixe `acter` est déjà reconnu par le test `extensions-aucune-trace` ; le bouton dit « Acter l'ajustement ». Les notes d'écriture déjà rangées (`action: 'acterReduction'`) restent lisibles : l'action reste dans `ACTIONS_BUDGET` et garde son libellé « réduction du coût total ». L'historique n'est jamais réécrit. | Garder `acterReduction` : un nom faux pour une hausse, dans le code, l'API et l'historique à venir. Garder une route alias : le seul client est le front du même lot. |
| L6-2 | **Hausse et baisse au prorata** | L'écart `nouveau − alloué` s'impute sur le build de l'exercice et le report **dans la proportion actuelle** de ces deux parts ; la part antérieure à l'exercice reste figée. Une initiative au nominal reste au nominal ; une initiative étalée garde son taux d'étalement, donc sa durée effective. | « Report d'abord, puis build » (F06, RG-RED-02) : remplacée par décision du porteur du 6 décembre 2026. |
| L6-3 | **Arrondi à l'euro sans dérive** | On écrit deux entiers : `coutTotalAlloue` et, si l'initiative est étalée, `etalement.build`. Le report n'est jamais stocké : c'est le reste (`alloué − antérieur − build`), la somme tombe juste par construction. À l'affichage, `antérieur`, `build` et `report` sont arrondis ensemble au plus fort reste (somme = alloué). Le phasage absorbe un reste de moins de `k` euros après `k` trimestres de report (RG-AJU-07), pour qu'un arrondi d'un euro n'ajoute pas un trimestre. | Arrondir build et report séparément : 1 € d'écart au total, ou un trimestre de 0,40 € en fin de phasage. |
| L6-4 | **Plus de plafond au coût alloué** | `coutTotalAlloue` écrit fait foi, même au-dessus du demandé (RG-BUD-03 modifiée) ; l'alerte `alloue_superieur_au_demande` disparaît (c'est un arbitrage, la pastille l'affiche). | Garder `min(alloué, demandé)` : la hausse serait écrite puis ignorée. |
| L6-5 | **Infobulles calculées par le domaine** | Une fonction du domaine produit, par trimestre, les **segments** de la barre (ordre stable) et l'**infobulle** (groupes triés, lignes, global, arrondis au plus fort reste) ; l'API les sert tels quels. Le front n'additionne, ne trie et ne filtre rien. | Regrouper les contributeurs dans le front (cause du défaut actuel, § R4.1). |
| L6-6 | **Teinte d'un portefeuille** | Une seule règle : le rang du portefeuille dans `exercice.portefeuilles` (`teinteDeRang` du domaine, 1 à 6, 0 sans portefeuille), variables `--portefeuille-N` des thèmes. Les vues Budget et Capacitaire reçoivent la teinte du serveur ; la grille et la Roadmap simplifiée gardent `teintePortefeuille` du front, qui applique la même règle sur la même liste (test d'égalité, § R4.6). | Une couleur saisie par portefeuille : changement de paramétrage non demandé. |
| L6-7 | **Run au global, annexes rattachées** | Dans les deux infobulles et les barres, le **run induit reste au global** (en bas, hors portefeuilles), détaillé par initiative avec sa nature (« INI-004 Facturation électronique · licences »). Un coût annexe saisi comme sous-enveloppe (libellé « licences », « hébergement ») fait partie du build de son initiative : il reste sur sa ligne. Voir A-L6-1. | Rattacher le run à son portefeuille : contraire à « run induit laissé au global », et les barres ne le montrent pas ainsi. |
| L6-8 | **Accordéon du socle** | Nouveau composant `socle/Accordeon.vue`, extrait de `FiltresAccordeon` (même mécanique : bouton `aria-expanded`, volet `inert`, chevron) ; `FiltresAccordeon` devient une enveloppe d'`Accordeon` sans changer son rendu. | Un `<details>` local à la vue Capacitaire : un deuxième accordéon dans le code. |

## 1. Objectif

Corriger quatre points relevés par le porteur en essayant la campagne 2027 : lisibilité des blocs de la grille par portefeuille (R1), ajustement du coût total à la hausse comme à la baisse (R3), barres et infobulles par portefeuille dans les vues Budget et Capacitaire, avec correction d'un défaut de cohérence (R4), alertes de capacité repliables (R5).

## 2. Couches touchées

| Couche | Fichier | R | Action |
| --- | --- | --- | --- |
| domaine | `src/budget-arbitrage-gestes.ts` | R3 | **modifié** : `controlerAjustement`, `imputerAjustement`, `ajustementAEcrire` (remplacent `controlerReduction`, `imputerReduction`, `reductionAEcrire`) ; `RefusArbitrage` |
| domaine | `src/budget-montants.ts` | R3 | **modifié** : RG-BUD-03 (plus de `min`), `plafondBuildExercice`, `phasage` (reste absorbé), alerte retirée, `repartirAuPlusFortReste` réemployé par `sousEnveloppesAllouees` |
| domaine | `src/budget-arrondi.ts` | R3, R4 | **créé** : `repartirAuPlusFortReste(exacts, pas)` |
| domaine | `src/budget-arbitrage.ts` | R3 | **modifié** : `LigneGrille.ajustement` (remplace `reduction`), `modifiable.ajustement`, `ajustementAffiche` |
| domaine | `src/budget-roadmap.ts` | R3, R4 | **modifié** : `BlocRoadmap.ajustee` (remplace `reduite`) ; `TrimestreBudget` et `RoadmapCapacitaire` (segments, infobulle) ; série « sans portefeuille » |
| domaine | `src/budget-roadmap-infobulle.ts` | R4 | **créé** : schémas et RG-PAR-01 à 09 |
| domaine | `src/historique.ts`, `src/observabilite.ts` | R3 | **modifiés** : `acterAjustement` ajouté, `acterReduction` gardé pour l'historique |
| application | `src/commandes/reduction.ts` → `ajustement.ts` | R3 | **renommé** : `acterAjustement` |
| application | `src/commandes/budget-initiative.ts` | R3 | **modifié** : RG-AJU-09 dans `definirSousEnveloppes` |
| application | `src/requetes/grille-arbitrage.ts`, `fiche-arbitrage.ts`, `roadmap-campagne.ts` | R3, R4 | **modifiés** |
| application | `src/securite/permissions.ts`, `src/composition.ts`, tests de garde | R3 | **modifiés** |
| api | `src/routes-budget.ts`, `src/sorties-budget.ts` | R3, R4 | **modifiés** |
| front | `components/budget/fiche/OngletReduire.vue` → `OngletAjuster.vue`, `FicheArbitrage.vue`, `utils/fiche-arbitrage.ts` | R3 | **renommé / modifiés** |
| front | `components/budget/GrilleCellules.vue`, `utils/grille.ts` | R3 | **modifiés** : pastille signée, crayon « Ajuster » |
| front | `components/socle/BarresEmpilees.vue`, `BarresEmpileesTableau.vue`, `MotifHachure.vue`, `utils/barres-empilees.ts` | R4 | **modifiés** : segment teinté hachuré, légende, regroupement du tableau équivalent |
| front | `components/budget/roadmap/InfobulleTrimestre.vue` | R4 | **créé** : l'infobulle commune aux deux vues |
| front | `components/budget/roadmap/CampagneBudget.vue`, `CampagneCapacitaire.vue`, `CapaciteTableaux.vue`, `utils/roadmap-campagne.ts` | R4, R5 | **modifiés** |
| front | `components/socle/Accordeon.vue` (créé), `FiltresAccordeon.vue` (modifié) | R5 | |
| front | `components/budget/GrilleArbitrage.vue`, `GrilleEntetePortefeuille.vue`, `utils/grille.ts`, `assets/themes/*.css` | R1 | **modifiés** |
| front | `locales/fr/budget.json`, `erreurs.json` (ou fichier des `erreur.detail.*`), `historique.json`, `socle.json` | tous | **modifiés** |
| docs | `docs/conventions/front-nuxt.md`, `stockage.md` ; bandeaux de renvoi en tête de F06, F07, F09 | tous | **modifiés** |

---

## R1 · Grille « Par portefeuille » : en-têtes contrastés, blocs détachés

### R1.1 Constat

Dans le thème clair, la ligne d'en-tête de portefeuille (`--tableau-entete`, `#eef1f7`) a **exactement** le fond des lignes de reliquat (`--grille-reliquat`, `#eef1f7`) ; dans les trois autres thèmes l'écart de luminance est inférieur à 1,1:1. Seule une bordure de 2 px sépare les blocs. Les montants de l'en-tête sont en gras sur fond pâle, comme les lignes.

### R1.2 Règles (front seulement, aucune donnée nouvelle)

| Règle | Contenu |
| --- | --- |
| RG-CON-01 | La ligne d'en-tête d'un bloc a son propre fond `--grille-entete-fond`, nettement plus soutenu que `--surface` et que `--grille-reliquat` (rapport de luminance ≥ 1,2:1 avec chacun). |
| RG-CON-02 | Texte de l'en-tête : `--grille-entete-texte` (nom et montants), `--grille-entete-discret` (libellés « Enveloppe », « Charge », « dont provisoire »), `--grille-entete-ko` et `--grille-entete-ok` (écart d'enveloppe, capacité dépassée). Chacun ≥ **4,5:1** sur `--grille-entete-fond` (WCAG AA, texte normal). |
| RG-CON-03 | La première cellule de l'en-tête porte un filet vertical de 4 px à la teinte du portefeuille (`box-shadow: inset 4px 0 0 var(--portefeuille-N)`, classe `teinte-N` posée par `classesLigne` avec `teintePortefeuille(grille.options.portefeuilles, code)`) ; un trait bas de 2 px `--grille-entete-bordure`. Le nom du portefeuille passe à 1,05 rem, graisse 700. |
| RG-CON-04 | Les blocs sont **détachés** : chaque en-tête sauf le premier reçoit au-dessus un espace de 0,9 rem (`border-top: 0.9rem solid var(--fond)` sur ses cellules : le tableau est en `border-collapse: collapse`, une marge de ligne est impossible). Aucune ligne vide ajoutée au DOM. |
| RG-CON-05 | Rien ne change en affichage « Liste », ni dans les autres usages de `Tableau` ; les variables sont déclarées dans les **quatre** thèmes et ajoutées à la garde de parité (`tests/socle/gardes-socle.test.ts`). |

### R1.3 Valeurs (rapports de contraste calculés, WCAG 2.1)

| Variable | clair | sombre | ardoise | chaud |
| --- | --- | --- | --- | --- |
| `--grille-entete-fond` | `#d5ddeb` | `#33405a` | `#c8d2e1` | `#e6d3b6` |
| `--grille-entete-texte` | `#1d2433` (11,4) | `#e8ebf2` (8,7) | `#1b2430` (10,3) | `#2b2118` (10,8) |
| `--grille-entete-discret` | `#434c5e` (6,3) | `#c3cbda` (6,4) | `#37414f` (6,8) | `#4e3f31` (6,9) |
| `--grille-entete-ko` | `#a02828` (5,4) | `#ffa3a3` (5,5) | `#962424` (5,4) | `#962a1f` (5,4) |
| `--grille-entete-ok` | `#156a39` (4,8) | `#7fdcaa` (6,3) | `#155f35` (5,1) | `#2f5f2c` (5,1) |
| `--grille-entete-bordure` | `#7f8ba3` | `#6a7894` | `#7a879c` | `#a48c6a` |
| fond / reliquat · fond / surface | 1,21 · 1,37 | 1,35 · 1,57 | 1,26 · 1,43 | 1,23 · 1,44 |

Les `ko`/`ok` remplacent les `color-mix` de `GrilleEntetePortefeuille.vue` (3,2:1 en sombre aujourd'hui).

### R1.4 Fichiers, tests, vigilance

- `GrilleArbitrage.vue` (règles `:deep(.ligne.entete-portefeuille …)`), `GrilleEntetePortefeuille.vue` (variables, taille du nom), `utils/grille.ts` (`classesLigne` ajoute `teinte-N` sur l'en-tête), quatre thèmes.
- Tests : `grille-arbitrage.test.ts` — l'en-tête porte `entete-portefeuille teinte-N` avec le N de `teintePortefeuille` ; garde de parité des thèmes (six variables) ; un test de contraste pur (`utils` de test : luminance relative) qui lit les quatre fichiers de thème et vérifie RG-CON-01 et 02.
- Vigilance : `--grille-selection`, `--grille-modifiee`, `--grille-provisoire` ne s'appliquent qu'aux lignes d'initiative ; ne pas laisser une classe de ligne d'initiative déborder sur l'en-tête (sélecteurs `.ligne.entete-portefeuille` en dernier, spécificité égale).

---

## R3 · Ajuster le coût total, à la hausse comme à la baisse

### R3.1 Notations

`D` coût demandé · `A` coût alloué courant · `ant` part antérieure à l'exercice (figée, RG-RED-06 inchangée) · `B` build de l'exercice · `R` report · `S = B + R = A − ant` (la base) · `A'` nouveau coût (entier, euros) · `S' = A' − ant` · `n`, `N` comme en F06 (trimestres nominaux dans l'exercice, depuis le premier trimestre de l'exercice).

### R3.2 Règles

| Règle | Fonction (`budget-arbitrage-gestes.ts`) | Contenu |
| --- | --- | --- |
| RG-AJU-01 | `controlerAjustement(i, ctx, nouveau)` | `A' = round(nouveau)`. Dans l'ordre : `A' = round(A)` → `aucun_changement` ; `A' < 1` → `cout_nul` ; `A' < ant − 0,5` → `inferieur_a_la_part_anterieure` ; `S < 0,5` **et** `A' > A` **et** aucun trimestre du phasage nominal ne tombe dans l'exercice ou après (`fin < premier trimestre`) → `termine_avant_l_exercice`. **Aucun plafond** : ni l'alloué, ni le demandé. Le motif n'est plus contrôlé. |
| RG-AJU-02 | `imputerAjustement(i, ctx, nouveau)` | Si `S ≥ 0,5` : `B' = B × S' ÷ S`, `R' = S' − B'` (hausse et baisse). Cas particuliers, conséquences de la formule : `R = 0` → `B' = S'`, `R' = 0` ; `B = 0` (`n = 0`, démarrage après l'exercice) → `B' = 0`, `R' = S'`. Si `S < 0,5` (build et report nuls : tout est antérieur) : `B' = B_nom(A')` (RG-ETA-01), `R' = S' − B'`. Invariant : `ant + B' + R' = A'`. Valeurs non arrondies. |
| RG-AJU-03 | `ajustementAEcrire(i, ctx, nouveau)` | Écrit `coutTotalAlloue = A'` et `etalement = null` si `n = 0` ou `\|B' − B_nom(A')\| < 0,5 €` (une initiative au nominal reste au nominal : `B ÷ S = n ÷ N` est conservé) ; sinon `etalement = { exercice, build: round(B') }`. Le report n'est pas écrit. |
| RG-AJU-04 | (effet, aucune fonction) | Durée et étalement : le rythme dans l'exercice devient `B' ÷ n`, le report s'écoule au même rythme ; `R' ÷ B' = R ÷ B`, donc le **nombre de trimestres de report et la durée effective sont inchangés** (à RG-AJU-07 près). Le run suit RG-BUD-11 (inchangé si la fin ne bouge pas). La pastille de la grille devient `A − D` signé (RG-AJU-08). |
| RG-AJU-05 | (application) | Étalement figé d'un exercice antérieur (RG-PAS-06) : seul `coutTotalAlloue` est écrit, l'étalement est conservé ; l'écart s'écoule par le phasage (RG-BUD-08) au rythme de l'étalement, la durée peut changer. L'aperçu le montre. |
| RG-AJU-06 | `etatArbitrageArrondi` (sortie de `previsualiserArbitrage`) | `partAnterieure`, `buildExercice`, `report` arrondis ensemble par `repartirAuPlusFortReste([ant, B, R], 1)` : leur somme est `round(coutTotalAlloue)`. Les autres montants restent arrondis un à un. |
| RG-AJU-07 | `phasage` (modifié, RG-BUD-08) | Après l'exercice, avant de poser le `k+1`-ième trimestre de report (`k ≥ 1`), un reste **inférieur à `k` euros** est ajouté au dernier trimestre posé et le phasage s'arrête. Justification : l'arrondi de `B'` à l'euro (`\|e\| ≤ 0,5`) laisse au plus `0,5 × (1 + k ÷ n) ≤ k` euros. Le premier trimestre de report (`k = 0`) est toujours posé (un étalement de 200 €, V6-15, reste un étalement). |
| RG-AJU-08 | `ajustementAffiche(m)` (remplace `reductionAffichee`, `budget-arbitrage.ts`) | `null` si `\|A − D\| ≤ 0,5` ou `D = 0` ; sinon `{ montant: round(A − D), pct: round((A − D) ÷ D × 100) }`, **signés** (« −200 K€ · −20 % », « +200 K€ · +20 % »). |
| RG-AJU-09 | `definirSousEnveloppes` (application) | Rechiffrage par le porteur : si, **avant** l'écriture, `coutTotalAlloue ≤ D` (alloué nul, égal ou réduit) et que le nouveau demandé lui est inférieur, l'écriture remet `coutTotalAlloue = null` (alloué = demandé, comme le `min` d'aujourd'hui). Une hausse actée (`coutTotalAlloue > D` avant l'écriture) est conservée. Voir A-L6-2. |
| RG-AJU-10 | `montantsInitiative` (RG-BUD-03 modifiée) | `coutTotalAlloue = alloué ?? demandé`, sans `min`. `facteurAlloue` peut dépasser 1 : les sous-enveloppes allouées (RG-BUD-04) et l'accompagnement augmentent au prorata. `plafondBuildExercice` (RG-ETA-02 modifiée) = `min(max(B_nom(max(D, A)), B), A − ant)` : après une hausse, le build courant reste saisissable. L'alerte `alloue_superieur_au_demande` est retirée (schéma `AlerteMontants`, front, libellé). |

### R3.3 Règles de F06 remplacées

| F06 | Devient |
| --- | --- |
| V6-2, RG-RED-02 (report d'abord) | RG-AJU-02 (prorata) |
| RG-RED-01 (`hausse_interdite`, `motif_requis`) | RG-AJU-01 : les deux refus **disparaissent** de `RefusArbitrage` et des libellés `erreur.detail.*` ; `termine_avant_l_exercice` est ajouté |
| RG-RED-03 | RG-AJU-03 |
| RG-RED-05, pastille « −X · −Y % » | RG-AJU-08 (signée) |
| V6-4, RG-ETA-02 (plafond) | RG-AJU-10 |
| V6-7 (`acterReduction`), V6-8 (hausse refusée), A6-3, A6-6 | L6-1, L6-2 ; A6-6 n'a plus d'objet (le build suit le prorata) |
| RG-BUD-03 (F02, `min`) | RG-AJU-10 |
| Inchangées | RG-RED-04 (prorata des sous-enveloppes), RG-RED-06 (antérieur figé), RG-RED-07 (aperçu : « coût total » appelle RG-AJU-01 à 03), RG-ETA-01, 03 à 06 |

### R3.4 Cas chiffrés (K€, fixture `campagne-2027`)

**INI-021** (1 000, 4 T depuis T2 2027, non étalée : `ant` 0, build 750, report 250, `n = 3`, `N = 4`).

| Nouveau | Build 2027 | Report | Écrit | Pastille |
| --- | --- | --- | --- | --- |
| 800 | 600 | 200 | `coutTotalAlloue = 800 000`, `etalement = null` | −200 K€ · −20 % |
| 700 | 525 | 175 | `700 000`, `null` | −300 K€ · −30 % |
| 1 200 | 900 | 300 | `1 200 000`, `null` | +200 K€ · +20 % |
| 2 000 (au-delà du demandé) | 1 500 | 500 | `2 000 000`, `null` | +1 000 K€ · +100 % |
| 800, motif vide | 600 | 200 | accepté, note `{ action: 'acterAjustement', motif: null }` | |
| 1 000 / 0 | — | — | `aucun_changement` / `cout_nul` | |

Durée effective 4 T dans tous les cas. Ancienne règle à 800 : build 750, report 50 (le test de F06 change).

**INI-009 étalée** (730 ; build 584, report 146, 5 T) : à 876 → build **700,8** (`etalement.build = 700 800`), report 175,2, 5 T ; à 365 → build 292, report 73, 5 T. **Arrondi** : à 730 003 € → `B'` exact 584 002,4 → écrit 584 002 ; report 146 001 ; rythme 146 000,5 ; reste 0,5 € après un trimestre de report → absorbé (RG-AJU-07) : **5 T**, pas 6.

**Part antérieure figée** (800 sur 4 T depuis T3 2026 : antérieur 400, build 400, report 0) : à 1 000 → antérieur 400, build 600 ; à 600 → build 200 ; à 400 → build 0, report 0 ; à 300 → `inferieur_a_la_part_anterieure`.

**Sous-enveloppes** (600 interne capex, 400 externe, accompagnement 60, demandé 1 060) : à 1 272 (× 1,2) → 720 / 480, accompagnement 72.

### R3.5 Use case, API, schémas zod

| Élément | Avant | Après |
| --- | --- | --- |
| Commande | `acterReduction` `{ id, empreinte?, exercice, coutTotal, motif: string (3 à 500) }` | **`acterAjustement`** `{ id, empreinte?, exercice, coutTotal: MontantSaisi, motif: z.string().max(500).optional() }` ; rôles `ARCHITECTE_DECIDEUR` ; erreurs : `validation('coutTotal', <RG-AJU-01>)`, `etat_incompatible`, `conflit`, `extension_inactive` |
| Note d'écriture | `{ action: 'acterReduction', motif }` | `{ action: 'acterAjustement', motif: <motif trimé> \| null }` (`NoteModification.motif` est déjà nullable) |
| Route | `POST /commandes/acterReduction` | `POST /commandes/acterAjustement` (même sortie `SortieMontantsInitiative`) ; l'ancienne route est **retirée** |
| `RefusArbitrage` | 8 valeurs | `build_nul`, `build_superieur_au_plafond`, `sans_build_sur_l_exercice`, `aucun_changement`, `inferieur_a_la_part_anterieure`, `cout_nul`, `termine_avant_l_exercice` (`hausse_interdite` et `motif_requis` retirés) |
| `LigneGrille` | `reduction: { montant: MontantEuros, pct: Pourcentage } \| null` ; `modifiable.reduction` | `ajustement: z.strictObject({ montant: MontantSigne, pct: z.number().int() }).nullable()` ; `modifiable.ajustement` |
| `FicheArbitrage.droits` | `reduction` | `ajustement` |
| `BlocRoadmap` | `reduite` | `ajustee` (`\|A − D\| > 0,5`) ; `BlocCampagne` affiche « coût alloué / coût demandé » quand `ajustee` |
| `AlerteMontants` | `alloue_superieur_au_demande` | retirée |
| `MontantsInitiative.reduction` | `D − A` (≥ 0) | inchangé de nom, **signé** (négatif : hausse) ; documenter le champ |
| Permissions, composition, `ACTIONS_BUDGET`, `observabilite` | `acterReduction` | `acterAjustement` ; `acterReduction` **reste** dans `ACTIONS_BUDGET` (notes existantes) et dans `locales/fr/historique.json` |
| `previsualiserArbitrage` | — | inchangé (entrée `coutTotal`), sortie arrondie par RG-AJU-06 |

### R3.6 Compatibilité

- **Fichiers** : aucun champ nouveau ni renommé (`cout_total_alloue`, `etalement`). Un fichier écrit avant L6 se relit à l'identique, sauf un cas : `cout_total_alloue > demandé` (possible seulement après un rechiffrage à la baisse sous une réduction) ; aujourd'hui l'alloué effectif vaut le demandé, après L6 il vaudra la valeur stockée. Les seeds n'ont aucun `cout_total_alloue` ; aucune base en production. Le dev vérifie `grep -r cout_total_alloue` sur les données de démonstration et le signale s'il en trouve.
- **Historique** : les versions archivées et leurs notes `acterReduction` restent lisibles et libellées. Les snapshots figent `coutTotalAlloue` et `etalement` : restaurer un snapshot pris avant L6 restaure les mêmes valeurs ; seule leur lecture change (prorata appliqué au prochain ajustement, pas rétroactivement).
- **Liens** : `?onglet=reduire` (liens partagés, historique du navigateur) ouvre l'onglet `ajuster` (`ongletFiche` accepte l'ancien code).

### R3.7 Front

- `OngletReduire.vue` → **`OngletAjuster.vue`** ; onglet `ajuster`, libellé « ✎ Ajuster » ; textes : intro « Ajuster le coût total alloué, à la hausse ou à la baisse. L'écart se répartit au prorata entre le build de l'exercice et le report ; la part antérieure ne change pas. », champ « Nouveau coût total, en k€ », lignes Avant / Après / Écart : **coût total alloué, build de l'exercice, report, durée effective** (plus « imputé en premier »), « Motif (facultatif) », bouton **« Acter l'ajustement »** actif dès qu'un aperçu à jour est sans refus (le motif n'est plus exigé).
- `FicheArbitrage` : l'onglet existe si `droits.ajustement` ou `montants.reduction ≠ 0` (`\|…\| > 0,5`).
- Grille : crayon du coût total, `aria-label` « Ajuster le coût total de {id} » (`budget.grille.ajuster_ouvrir`) ; pastille signée de RG-AJU-08 (`+` ou `−` venant du signe servi, jamais recalculé).
- Libellés : `budget.reduire.*` → `budget.ajuster.*` ; `budget.fiche.onglet.reduire` → `ajuster` ; `erreur.detail.hausse_interdite` et `motif_requis` supprimés si plus aucun code ne les émet, `termine_avant_l_exercice` ajouté ; `historique.action.acterAjustement` « ajustement du coût total ».

### R3.8 Tests

- **Domaine** (`budget-arbitrage-gestes.test.ts`) : tous les cas de § R3.4 ; les cas « réduire » de F06 réécrits au prorata.
- **Propriété** (sans dépendance nouvelle : générateur pseudo-aléatoire déterministe `mulberry32`, graine fixe, 500 tirages sur `D ∈ [1 k€, 50 M€]`, durée 1 à 12, démarrage de T−8 à T+6, étalement nul ou `build ∈ ]0, plafond]`, `A'` de `ant` à `3 × D`) :
  1. `ant' + B' + R' = A'` à 10⁻⁶ près (non arrondi) ; après écriture et relecture par `montantsInitiative`, `partAnterieure + buildExercice + report = coutTotalAlloue` à 10⁻⁶ près ;
  2. `round` par RG-AJU-06 : somme exacte des trois entiers = `A'` ;
  3. `partAnterieure` inchangée ;
  4. `B' ÷ S' = B ÷ S` (à 1 € près sur `B'`) quand `S ≥ 0,5` ;
  5. une initiative non étalée reste non étalée (`etalement` écrit `null`) ;
  6. durée effective inchangée quand `S ≥ 0,5`, `n > 0` et `B' ≥ n` euros ;
  7. aller-retour : ajuster de `A` à `A'` puis de `A'` à `A` rend `B` à 1 € près.
- **Phasage** : RG-AJU-07 (reste absorbé, premier trimestre de report toujours posé) ; non-régression des tests F02 et F06 (V6-15 : 729,8 → report 200 €).
- **Application** (`etalement-reduction.test.ts` → `etalement-ajustement.test.ts`) : hausse, baisse, motif absent, note d'écriture, `conflit`, exercice clos, lecteur et porteur refusés ; RG-AJU-05 (étalement figé) ; RG-AJU-09 (rechiffrage sous une réduction → `null`, sous une hausse → conservé). `controle-acces.test.ts`, `extensions-aucune-trace` (le nom `acterAjustement`). Test d'historique : une note `acterReduction` existante garde son libellé.
- **API** (`budget.test.ts`) : 200 hausse et baisse, 400 `aucun_changement`, 403 porteur, 404 sur l'ancienne route.
- **Front** (`fiche-arbitrage.test.ts`) : « Acter » actif sans motif ; envoi `commandes/acterAjustement` avec `motif` omis quand vide ; `?onglet=reduire` ouvre Ajuster ; pastille `+` et `−`.

### R3.9 Vigilance

- `facteurAlloue > 1` : vérifier les usages qui supposaient `≤ 1` (`compositionAllouee`, `sousEnveloppesAllouees`, snapshots, comparaison de snapshots) ; aucun ne borne, mais les tests de F02 qui attendaient le `min` changent (RG-BUD-03).
- Le lissage (F09) et le passage d'exercice (F10) lisent `coutTotalAlloue` : non-régression sur une initiative en hausse.
- RG-AJU-07 touche tout phasage étalé : relancer `budget-montants.test.ts`, `budget-roadmap.test.ts`, `budget-lissage.test.ts`, `budget-passage.test.ts`.

---

## R4 · Vues Budget et Capacitaire : barres et infobulle par portefeuille

### R4.1 Constat et cause du défaut

- **Barres** : les deux vues empilent déjà par portefeuille, mais les reliquats forment un segment gris hachuré (`--graphe-reliquat`) détaché de leur portefeuille, la couleur est choisie par le front à partir de listes différentes selon la vue, il n'y a **aucune légende** des portefeuilles, et la série « sans portefeuille » manque en Capacitaire (`seriesCharge` ne parcourt que les codes de l'exercice : Σ des séries < total quand une initiative n'a pas de portefeuille).
- **Défaut de l'infobulle Budget** (T4 2027 · 1 133 k€) : `CampagneBudget.vue` concatène en **une seule liste à plat** les contributeurs **build** de tous les portefeuilles et les contributeurs **run** (`contributeursRun`), sous la liste des totaux par portefeuille. INI-003 (portefeuille Socle) n'a pas de build en T4 mais un run d'hébergement de 22 500 € : elle apparaît comme une initiative parmi les autres, sans portefeuille ni mention du run, alors que Finance et Data sont à 0 k€ — d'où l'impression d'un détail qui ne correspond pas aux totaux. S'y ajoute un arrondi indépendant (`r` de chaque contributeur, `r` de chaque somme) qui peut décaler le détail de quelques euros. Correction : le domaine rend des **groupes** (portefeuille → initiatives ; global → run par initiative), arrondis au plus fort reste (RG-PAR-06), et le front n'affiche que cette structure.

### R4.2 Schémas (`domaine/src/budget-roadmap-infobulle.ts`)

```ts
export const Teinte = z.number().int().min(0).max(6)
/** Segment d'une barre, dans l'ordre d'empilement (stable d'un trimestre à l'autre). */
export const SegmentTrimestre = z.strictObject({
  cle: z.string(),                                   // `p-<code>`, `r-<code>` (reliquats), `p-_` (sans portefeuille), `run`
  genre: z.enum(['portefeuille', 'reliquats', 'run']),
  portefeuille: CodeParametre.nullable(),            // nul : sans portefeuille ou run
  teinte: Teinte,                                    // 0 pour le run et « sans portefeuille »
  valeur: z.number(),                                // euros (Budget) ou ETP (Capacitaire), arrondi d'affichage (RG-PAR-06)
})
export const LigneInfobulle = z.strictObject({ initiative: IniId, titre: z.string(), valeur: z.number(), reliquat: z.boolean(), nature: NatureRun.nullable() })
export const GroupeInfobulle = z.strictObject({ portefeuille: CodeParametre.nullable(), teinte: Teinte, valeur: z.number(), lignes: z.array(LigneInfobulle) })
export const LigneGlobale = z.strictObject({
  cle: z.enum(['run_induit', 'accompagnement', 'transverse']),
  code: CodeParametre.nullable(),                    // fonction transverse, sinon nul
  valeur: z.number(),
  compte: z.boolean(),                               // vrai : dans le total du trimestre (run induit) ; faux : information (« dont », pools)
  capaciteEtp: Etp.nullable(),
  lignes: z.array(LigneInfobulle),
})
export const InfobulleTrimestre = z.strictObject({
  total: z.number(),
  /** Budget : repère (budget ÷ 4) et écart repère − total ; Capacitaire : capacité et écart capacité − besoin. Nuls si non renseignés. */
  reference: z.number().nullable(), ecart: z.number().nullable(),
  groupes: z.array(GroupeInfobulle), global: z.array(LigneGlobale),
})
```

Modifiés : `TrimestreBudget` perd `portefeuilles` et `contributeursRun`, gagne `segments: z.array(SegmentTrimestre)` et `infobulle: InfobulleTrimestre` (garde `trimestre`, `dansExercice`, `runInduit`, `total`). `RoadmapCapacitaire` gagne `barres: z.array(z.strictObject({ trimestre: Trimestre, segments: z.array(SegmentTrimestre), infobulle: InfobulleTrimestre })).length(8)` ; `SerieCharge.trimestres[].contributeurs` est retiré. `RoadmapBudget` et `RoadmapCapacitaire` gagnent `legende: z.array(z.strictObject({ portefeuille: CodeParametre.nullable(), teinte: Teinte }))` (portefeuilles de l'exercice dans leur ordre, puis « sans portefeuille » s'il existe). `Contributeur` disparaît s'il n'a plus d'usage. Sorties API : mêmes schémas (`SortieRoadmapBudget = RoadmapBudget`).

### R4.3 Règles

| Règle | Fonction | Contenu |
| --- | --- | --- |
| RG-PAR-01 | `teinteDeRang` (existant, `roadmap.ts`) | Teinte d'un portefeuille = rang dans `exercice.portefeuilles` (1 à 6, modulo) ; 0 sans portefeuille. |
| RG-PAR-02 | `segmentsBudget(lignes, codes, k)` | Pour chaque portefeuille de l'exercice puis « sans portefeuille » (si une retenue en est) : segment `portefeuille` = Σ build des retenues hors reliquats, segment `reliquats` = Σ build des reliquats engagés (même teinte, hachuré) ; puis un segment `run` = Σ run de toutes les retenues. Ordre fixe, segments nuls conservés (le front ne dessine pas une hauteur nulle). |
| RG-PAR-03 | `segmentsCapacite(lignes, codes, k, selection)` | Sans sélection : un segment par portefeuille (Σ ETP des retenues datées et reliquats, RG-ROA-11), puis « sans portefeuille » s'il est non vide. Avec sélection : un seul segment, celui du portefeuille. |
| RG-PAR-04 | `infobulleBudget(lignes, codes, k, repere)` | `groupes` : un par portefeuille de l'exercice (**tous**, même à 0), plus « sans portefeuille » s'il a une ligne. Lignes d'un groupe : les retenues de valeur non nulle (`\|build\| ≥ 0,5 €`), `valeur` = build du trimestre (sous-enveloppes annexes et accompagnement compris), `reliquat` vrai pour un reliquat engagé. `global` : `run_induit` (`compte: true`, une ligne par initiative de run non nul, `nature` = nature du run), puis `accompagnement` (`compte: false` : la part d'accompagnement de l'externe incluse dans les builds ci-dessus, information). `total` = Σ groupes + run induit. `reference` = repère RG-ROA-06, `ecart = reference − total`. |
| RG-PAR-05 | `infobulleCapacite(lignes, exercice, codes, k, selection)` | Même structure en ETP : groupes = portefeuilles (tous à l'affichage « Tous », le seul sélectionné sinon), lignes = ETP de chaque initiative. `global` : `accompagnement` (ETP de l'accompagnement compris dans les groupes, `compte: false`), puis une ligne `transverse` par pool actif (`code`, charge ETP du trimestre, `capaciteEtp`, `compte: false` : les pools ont leur propre capacité, hors besoin des portefeuilles). `total` = besoin ; `reference` = capacité (du total ou du portefeuille sélectionné), `ecart = capacité − besoin` (négatif : dépassement). |
| RG-PAR-06 | `repartirAuPlusFortReste(exacts, pas)` (`budget-arrondi.ts`) | Arrondi d'affichage **hiérarchique** : `total` arrondi au `pas` ; réparti au plus fort reste entre les groupes et les lignes globales comptées ; chaque groupe (et le run induit) réparti au plus fort reste entre ses lignes. `pas` = **1 000 €** (l'infobulle et les segments Budget s'affichent en k€) ; **0,01 ETP** en Capacitaire. Les lignes `compte: false` sont arrondies seules. Valeurs négatives (run de décommissionnement) admises : plancher, puis +`pas` aux plus forts restes. Égalité de reste : ordre des lignes (RG-PAR-07). |
| RG-PAR-07 | tri | Groupes : valeur arrondie **décroissante**, puis ordre de l'exercice ; les groupes **à 0 en fin**, dans l'ordre de l'exercice ; « sans portefeuille » se range comme les autres. Lignes : valeur décroissante, puis ID (`comparerIds`). Lignes globales : run induit, accompagnement, puis pools dans l'ordre de l'exercice. Les segments ne sont **pas** triés (RG-PAR-02, 03). |
| RG-PAR-08 | invariants | Pour chaque trimestre, en unités de `pas` : Σ lignes d'un groupe = valeur du groupe ; Σ lignes du run induit = run induit ; Σ groupes + Σ global compté = `total` ; Σ segments = `total` ; segment `portefeuille` + segment `reliquats` d'un code = valeur de son groupe. En Capacitaire : `total` = besoin de la série totale arrondi. |
| RG-PAR-09 | périmètre | Mêmes lignes que les totaux (retenues, initiatives visibles : `lignesHorizon` de `chargerRoadmap`) : une initiative masquée n'entre ni dans un total ni dans une ligne. |

### R4.4 Application, API

`lireRoadmapBudget` et `lireRoadmapCapacitaire` appellent les fonctions de RG-PAR-02 à 05 (une par trimestre de l'horizon) et rendent `legende`. `tableauBudget`, `indicateurs`, `series`, `transverses` et `sansCompensation` sont inchangés (sauf la série « sans portefeuille », RG-PAR-03, qui apparaît aussi dans `series` et le tableau du besoin, capacité nulle). Le tableau Budget (enveloppe et écart par portefeuille, run du portefeuille compris, RG-BUD-20) reste un tableau d'**enveloppes** : son total par portefeuille diffère volontairement du segment (le run y est compté, A-L6-1).

### R4.5 Front

- **`InfobulleTrimestre.vue`** (nouveau, `components/budget/roadmap`, < 120 lignes), utilisé par les deux vues dans le slot `infobulle` de `BarresEmpilees`. Props : `libelle` (trimestre), `infobulle`, `formater`, `nom(code)`, `unite` (`budget` | `etp`). Rendu (maquette `l6/budget.html`) :
  - en-tête : « T4 2027 · 1 133 k€ » à gauche ; à droite « repère 1 050 k€ · écart −83 k€ » (Budget) ou « capacité 22 ETP · écart −6 » (Capacitaire), écart négatif en `--statut-ecart` ;
  - un filet ; chaque groupe : pastille ronde de la teinte (`teinte-N`), nom en gras, valeur alignée à droite ; ses lignes en retrait : `IdLink` (ID + titre) et valeur à droite ; reliquat : mention « reliquat » ; un groupe à 0 n'a pas de lignes ;
  - un filet ; lignes globales : « Run induit » et ses lignes (« INI-004 Facturation électronique · licences ») ; « dont accompagnement de l'externe (inclus) » en texte discret ; en Capacitaire, une ligne par pool « Architecture 1,2 ETP / 2 ».
  - grille CSS à deux colonnes (`1fr auto`), chiffres tabulaires (`font-variant-numeric: tabular-nums`), taille 0,875 rem, texte `--texte` (le gris `--texte-secondaire` réservé aux mentions), largeur maximale portée à 26 rem.
- **`BarresEmpilees`** : `SegmentBarre` gagne `hachure?: boolean` (un rectangle teinté puis un voile hachuré `MotifHachure variante="voile"`, trait `--graphe-hachure`) et `groupe?: string` ; le genre `reliquat` gris disparaît des vues de campagne (gardé dans le socle s'il sert ailleurs). Nouvelle prop `legende: readonly { cle, libelle, teinte?, genre: 'teinte' | 'run' | 'hachure' }[]` affichée sous le graphique (pastilles des portefeuilles, « reliquats (hachuré) », « run induit ») à côté des repères existants.
- **`BarresEmpileesTableau`** (équivalent accessible) : une colonne par `groupe ?? cle` (somme des segments du groupe : un portefeuille = nouvelles + reliquats), puis le run, puis le total ; mêmes libellés que la légende.
- `CampagneBudget.vue` et `CampagneCapacitaire.vue` ne construisent plus les segments qu'à partir de `segments` (libellé par `nom(portefeuille)`, `teinte`, `hachure: genre === 'reliquats'`, `groupe: portefeuille ?? '_'`) ; plus d'appel à `teintePortefeuille` ni de concaténation de contributeurs.
- Variable de thème nouvelle : `--graphe-hachure` (quatre thèmes : blanc à 55 % en clair, ardoise et chaud ; `#12151c` à 55 % en sombre).

### R4.6 Tests

- **Domaine** (`budget-roadmap-infobulle.test.ts`) : scénario de l'essai reconstitué (Socle : INI-002 build 845 000 ; Digital : INI-001 258 000 ; INI-003 Socle run hébergement 22 500 ; INI-004 Finance run licences 7 500 ; Data vide) → groupes Socle 845 000, Digital 258 000, Finance 0, Data 0 (dans cet ordre) ; run induit 30 000 avec INI-003 23 000 et INI-004 7 000 (plus fort reste, égalité départagée par l'ordre) ; total 1 133 000 ; **INI-003 n'apparaît dans aucun groupe de portefeuille**. Reliquat : un reliquat Finance compte dans le groupe Finance avec `reliquat: true` et dans le segment `r-finance`.
- **Propriété** (même générateur que R3, 300 campagnes de 1 à 15 initiatives, 0 à 7 portefeuilles, run positif ou négatif, une initiative sans portefeuille une fois sur cinq) : RG-PAR-08 sur les huit trimestres, pour les deux vues ; tri RG-PAR-07 ; un groupe par portefeuille de l'exercice.
- `teinteDeRang(codes, c) === teintePortefeuille(codes, c)` (test front important la fonction du domaine) ; série « sans portefeuille » : Σ séries = total.
- **Application / API** : sorties validées par les schémas ; fixture `campagne-2027` : invariants RG-PAR-08 sur les deux requêtes ; garde Capacité inchangée.
- **Front** : `infobulle-trimestre.test.ts` (ordre et montants affichés tels que servis, groupe à 0 sans ligne, run au global, écart négatif coloré) ; `barres-empilees.test.ts` (segment hachuré teinté, légende, tableau équivalent regroupé par portefeuille) ; tests des deux vues : plus aucun `contributeurs` lu.

### R4.7 Vigilance

- Arrondi au millier : un segment Budget de 400 € s'affiche 0 k€ et sa ligne aussi ; c'est voulu (la somme affichée tombe juste). Les indicateurs et le tableau restent à l'euro.
- `lireRoadmapCapacitaire` avec sélection : `transverses` et `infobulle.global` ne portent que le périmètre du portefeuille (déjà le cas pour `poolsTransverses`).
- Taille : `CampagneBudget.vue` doit **diminuer** (le détail part dans `InfobulleTrimestre`) ; `budget-roadmap.ts` ne grossit pas (les nouvelles fonctions sont dans leur fichier).

---

## R5 · Alertes « pas de compensation » en accordéon

| Règle | Contenu |
| --- | --- |
| RG-ACC-01 | Sans sélection de portefeuille et avec au moins une alerte (`sansCompensation` non vide), les alertes sont rangées dans un `Accordeon` placé où sont aujourd'hui les `MessageErreur`, au-dessus des indicateurs. Aucune alerte : pas d'accordéon. |
| RG-ACC-02 | En-tête toujours visible : « ⚠ Pas de compensation entre portefeuilles » et un compteur « {n} trimestre(s) » (pluriel vue-i18n), ton alerte : compteur en pastille, texte `--texte-sur-statut` (nouvelle variable, `#ffffff` dans les quatre thèmes : `--couleur-sur-accent` vaut `#0e1320` en sombre) sur fond `--statut-ecart` (5,0:1, identique partout puisque les couleurs de statut ne changent pas) ; jamais `--statut-ecart` en texte sur `--surface` sombre (3,3:1). |
| RG-ACC-03 | **Ouvert à chaque ouverture de la vue** (`ouvertParDefaut`, état local au composant, jamais mémorisé) ; une relecture après lissage ne le referme pas. Volet : une liste compacte, une ligne par trimestre (« T3 27 : Finance au-dessus de sa capacité, Data sous 70 % »), texte `--texte`. |

`socle/Accordeon.vue` : props `titre: string`, `compteur?: string`, `ouvertParDefaut?: boolean`, `ton?: 'neutre' | 'alerte'` ; slot par défaut ; `aria-expanded`, `aria-controls`, volet `inert` fermé. `FiltresAccordeon` l'emploie (titre `socle.filtres.titre`, compteur et résumé inchangés) : mêmes `data-testid`, ses tests restent verts. Tests : `accordeon.test.ts` (ouverture par défaut, bascule clavier, `inert`) ; `campagne-capacitaire` : accordéon ouvert au montage avec le bon compteur, absent sans alerte et avec sélection.

---

## 11. Découpage — étapes séquentielles du lot L6

Un seul agent à la fois sur `lot/UX-E04-L6`, un commit au vert par étape (`pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`).

| Étape | Contenu | Tests |
| --- | --- | --- |
| S1 — Domaine, ajustement (R3) | `budget-arrondi.ts` ; RG-AJU-01 à 03, 06, 07, 08, 10 ; `RefusArbitrage`, `LigneGrille.ajustement`, `BlocRoadmap.ajustee`, alerte retirée ; `ACTIONS_BUDGET`, `observabilite` | § R3.8 domaine et propriété ; non-régression F02, F06, F09, F10 |
| S2 — Application et API (R3) | `acterAjustement` (fichier `ajustement.ts`), RG-AJU-05, 09 ; grille, fiche, permissions, composition ; route ; libellé d'historique | § R3.8 application et API ; `controle-acces`, `extensions-aucune-trace` |
| S3 — Front, ajuster (R3) | `OngletAjuster`, `FicheArbitrage`, `ongletFiche` (alias `reduire`), grille (crayon, pastille), `BlocCampagne`, `OngletBudget` (alerte retirée), libellés | `fiche-arbitrage.test.ts`, `grille-arbitrage.test.ts` |
| S4 — Domaine, infobulles (R4) | `budget-roadmap-infobulle.ts` (RG-PAR-01 à 09) ; `TrimestreBudget`, `RoadmapCapacitaire`, `legende` ; série « sans portefeuille » | § R4.6 domaine et propriété |
| S5 — Application et API (R4) | `lireRoadmapBudget`, `lireRoadmapCapacitaire`, sorties | invariants sur la fixture, schémas de sortie |
| S6 — Front, socle (R4, R5) | `BarresEmpilees` (hachure teintée, légende, `groupe`), `BarresEmpileesTableau`, `MotifHachure` (voile), `Accordeon`, `FiltresAccordeon` ; `--graphe-hachure` et `--texte-sur-statut` dans les quatre thèmes | `barres-empilees.test.ts`, `accordeon.test.ts`, tests des filtres, garde de parité |
| S7 — Front, vues (R4, R5) | `InfobulleTrimestre`, `CampagneBudget`, `CampagneCapacitaire`, `CapaciteTableaux`, `utils/roadmap-campagne.ts`, libellés | tests des vues et de l'infobulle |
| S8 — Front, grille (R1) | variables `--grille-entete-*` dans les quatre thèmes, `GrilleArbitrage`, `GrilleEntetePortefeuille`, `classesLigne` | § R1.4 |
| S9 — Documentation et contrôle visuel | `front-nuxt.md` (onglet Ajuster, infobulle commune, `Accordeon`, variables), `stockage.md` (« réduction » → « ajustement », prorata), bandeaux de renvoi dans F06, F07, F09 ; EPIC (état) ; captures Playwright des trois écrans dans les quatre thèmes comparées à `docs/maquettes/campagne-budgetaire/l6/` | — |

## Validé par le porteur le 6 décembre 2026

La maquette `l6/` et les quatre propositions par défaut ci-dessous sont **validées par le porteur le 6 décembre 2026** ; elles sont appliquées telles quelles.

| # | Point | Décision (validée le 6 décembre 2026) |
| --- | --- | --- |
| A-L6-1 | Dans le croquis validé, INI-004 (licences, 8 k€) est sous Finance **et** le run induit (30 k€) est au global : le run serait compté deux fois (845 + 258 + 8 + 30 = 1 141 ≠ 1 133). | **Run au global**, détaillé par initiative avec sa nature (« INI-004 Facturation électronique · licences 7 k€ ») ; Finance à 0 k€ en T4 2027. Un coût annexe saisi en sous-enveloppe reste dans le build de son initiative. Le tableau des enveloppes sous le graphique compte toujours le run nouveau dans son portefeuille (RG-BUD-20, c'est lui qui consomme l'enveloppe). |
| A-L6-2 | Un rechiffrage du porteur à la baisse sous un coût alloué : faut-il garder l'alloué ? | Si l'alloué était réduit ou égal, il suit le nouveau demandé (comportement actuel, RG-AJU-09) ; une **hausse actée** est conservée. |
| A-L6-3 | « Accompagnement et transverses au global » | L'accompagnement reste **dans** le build de l'initiative (il fait partie de son coût et consomme la capacité de son portefeuille) ; il est rappelé au global en information (« dont accompagnement de l'externe »). Les pools transverses sont listés au global de l'infobulle Capacitaire avec leur capacité, hors du besoin des portefeuilles. En Budget, les transverses n'ont pas d'euros (imputés en structure) : rien à afficher. |
| A-L6-4 | En-tête de l'infobulle Budget : le croquis montre « capacité 22 ETP · écart −6 », grandeurs de la vue Capacitaire. | Budget : « repère {budget ÷ 4} · écart » ; Capacitaire : « capacité · écart » (capacité − besoin, négatif en rouge). |

## Écarts et précisions constatés au développement (6 décembre 2026)

- **S1 et S2 réunies** en un commit (le domaine et l'application ne se compilent pas l'un sans l'autre).
- **Tolérance de l'aller-retour** (propriété « hausse puis baisse ») : une baisse recompose le build par `B × S'/S` ; l'écart d'arrondi admis est `0,5 × S/S' + 0,5` euro, pas 1 €.
- **Lignes sous le seuil** : une ligne d'infobulle de valeur absolue inférieure à 0,5 € (Budget) ou 0,005 ETP (Capacitaire) est omise, sauf si toutes le sont (on garde alors les non nulles). `reference` est arrondie au `pas` comme les autres valeurs.
- **Portefeuille inconnu** : une ligne dont le portefeuille n'est pas dans l'exercice compte comme « sans portefeuille » (bande nulle, teinte 0) ; la série correspondante figure dans `series` (capacité nulle) : Σ séries = total.
- **Champ `capacite`** (et non `capaciteEtp`) sur `LigneGlobale` : la garde `extensions-aucune-trace` interdit toute clé `Etp` dans la sortie Budget.
- **Variable `--texte-ecart` ajoutée** : le LLD imposait `--statut-ecart` au texte négatif de l'infobulle (R4.5), ce qui contredisait RG-ACC-02 (texte à 4,5:1 au moins ; `--statut-ecart` donne environ 3,3:1 sur fond sombre). `--texte-ecart` (rouge `#b02a2a` en clair, ardoise et chaud ; `#ff8585` en sombre, soit 6,5 / 6,1 / 6,4 / 7,0:1 sur la surface) est définie dans les quatre thèmes ; `.negatif` de `InfobulleTrimestre` l'utilise ; `contraste-grille.test.ts` vérifie le ratio sur `--surface`, fond de l'infobulle.
- **Variable `--texte-sur-statut` non créée** : `--couleur-sur-statut` (`#ffffff`, commune à tous les thèmes) fait déjà cet office.
- **Test de parité des teintes** : le front n'importe pas le domaine ; la même table de valeurs est vérifiée des deux côtés (`budget-roadmap-infobulle.test.ts`, `teintes-portefeuille.test.ts`).
- **Seeds** : aucune donnée de démonstration ne porte `cout_total_alloue`.
