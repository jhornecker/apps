# UX-E12-L4 — LLD : retrait de la Priorisation, menu et adresses (F07, F08)

> **Changements de contrat (à lire d'abord)**
>
> - **Schéma `Initiative`** (`domaine/src/objets/initiative.ts`) : le champ `rang` disparaît. `Initiative` est un `z.strictObject` : un fichier qui porte encore `rang:` est **refusé** à la lecture. Aucune migration, aucune lecture tolérante (RG-MEN-04) : le référentiel de démo est régénéré, un référentiel local doit l'être aussi.
> - **Schéma `InitiativeSnapshot`** (`domaine/src/budget-snapshots.ts`) : `rang` disparaît (strictObject, champ requis aujourd'hui). Les clichés figés sont régénérés.
> - **`TypeDecision`** : `priorisation` disparaît (après le retrait de `planification` par L3).
> - **Liens** : le lien `priorise` (décision → initiative) et son couple disparaissent. Le métamodèle généré (`docs/metamodele`) est régénéré.
> - **Port `Assistant`** (`application/src/ports/assistant.ts`) : les usages `proposer_classement` et `rediger_priorisation` disparaissent de `USAGES_ASSISTANT` et de `NIVEAU_USAGE`.
> - **API** : `noterValeur` accepte `taille` ; les routes de priorisation et `GET /priorisation` disparaissent ; `rang` disparaît des sorties.
>
> Prérequis : **L3 fusionné** (back pour le back de L4, front pour le front de L4). L4 ne refait rien de ce que L3 retire.

## 0. Ce qui part, ce qui reste

Le mot « priorité » et le mot « classement » ont plusieurs sens dans le code. Le lot ne touche qu'un seul d'entre eux.

| Notion | Où | Sort |
|---|---|---|
| **Priorité P1, P2, P3** de l'initiative (`priorite`, `Priorite`, `PRIORITES`) | `domaine/src/priorisation.ts`, `objets/initiative.ts:118` | **Reste.** Saisie dans la fiche (en-tête), elle range la Roadmap sans Budget (`rangerParPriorite`, `roadmap-lecture.ts:78`). Le code n'a que trois valeurs (l'EPIC dit à tort « P1 à P4 »). |
| `rangPriorite` (ordre d'affichage d'une priorité : p1 → 0, p2 → 1…) | `budget-arbitrage.ts:181-182`, `budget-grille-campagne.ts:64` | **Reste.** C'est la priorité, pas le rang. |
| Plafond P1 par portefeuille (`plafondP1De`, `etatPlafond`, `etatsPlafond`, `estP1Actif`, `PLAFOND_P1_PAR_DEFAUT`) | `priorisation.ts` | **Reste** : alerte P1 du Flash (`requetes/flash.ts:105`) et alertes de l'Arbitrage (`budget-arbitrage.ts:422`). |
| WSJF (`Wsjf`, axes de valeur, `taille` 1/2/3/5/8, `scoreWsjf`, `niveauValeur`, ancienne échelle) | `priorisation.ts` | **Reste.** La taille devient saisissable dans l'onglet Valeur. |
| `classement` de l'initiative (cible, transitoire, tactique, hors trajectoire ; `classerInitiative`) | fiche, bandeau | **Reste.** Sans rapport avec la priorisation. |
| Classement TIME des applications | applications | **Reste.** |
| Priorité d'un gap (basse, moyenne, haute) ; `taille` de l'extension Capacité (`TailleMacro`) ; « rang » au sens trimestre, palier, segment, arrondi | divers | **Reste.** Homonymes sans rapport. |
| **Rang P1** (`rang`, `Rang`), **classement P1** (ordre des P1 d'un portefeuille), page Priorisation, brouillon de classement, décision `priorisation`, lien `priorise`, règle `priorite_par_decision`, alertes de rang et de classement, `ordreWsjf`, usages `proposer_classement` et `rediger_priorisation` | voir § 2 | **Part.** |

## 1. Objectif

- **F07** : retirer la Priorisation (page, rang, classement P1, décision `priorisation`, lien `priorise`, droits, usages d'assistant). La priorité P1–P3 reste, se modifie dans l'en-tête de la fiche avec ou sans Budget (Q13), et range la Roadmap sans Budget. La taille WSJF se saisit dans l'onglet Valeur (R5).
- **F08** : dernier nettoyage du menu (retrait de Priorisation, ordre final RG-MEN-01), anciennes adresses supprimées sans redirection (R6, RG-MEN-02), seeds régénérés sans `DEC-011` ni `rang` (RG-MEN-03), conventions et `seeds/README.md` à jour.

Critère de sortie F07 : aucune trace de `rang` (au sens P1), `priorise`, `classement` P1 dans le code exporté, les locales et l'API (vérifié par une recherche ciblée, § 10).

## 2. Couches touchées

Chemins relatifs à `cadre-archi-entreprise/packages/`. « (L3) » signale un fichier aussi modifié par L3 : partir de l'état fusionné.

### 2.1 Supprimés

| Fichier | Contenu |
|---|---|
| `application/src/commandes/priorisation.ts` | `enregistrerBrouillonPriorisation`, `validerBrouillonPriorisation`, `proposerClassement`, `redigerPriorisation` |
| `application/src/commandes/priorisation-effet.ts` | `effetPriorisation` |
| `application/src/requetes/priorisation.ts` | `lirePriorisation` |
| `adaptateurs/assistant/prompts/fr/proposer_classement.md` | prompt |
| `adaptateurs/assistant/prompts/fr/rediger_priorisation.md` | prompt |
| `front/pages/priorisation.vue` | page (adresse `/priorisation` supprimée, sans redirection) |
| `front/components/priorisation/TableauClassement.vue` | tableau de classement (et le dossier s'il devient vide) |
| `front/tests/socle/arbitrage-ecran.test.ts` | tests de l'écran de priorisation |
| `seeds/referentiel/decisions/DEC-011.md` | décision `priorisation` (régénéré : absent) |

### 2.2 Adaptés

**Domaine** (`domaine/src/`)
- `priorisation.ts` : retirer `Rang`, `cleClassement`, `comparerPriorite`, `ALERTES_PRIORISATION`, `alertesRang`, `ClassementEnVigueur`, `classementEnVigueur`, `PositionClassement`, `construireClassement`, `ErreurClassement`, `verifierClassement`, `NATURES_CHANGEMENT`, `ChangementClassement`, `changementsClassement`, `ALERTES_CLASSEMENT`, `ContexteClassement`, `alertesClassement`, `clePaireInitiatives`, `effetPriorise`, `ordreWsjf`. `InitiativeClassable` perd `rang`. Le reste est gardé (§ 0). Le nom du fichier ne change pas (À valider A1).
- `objets/initiative.ts` : retirer l'import de `Rang` (l.9) et `rang` (l.119) ; corriger le commentaire l.114-117.
- `liens.ts` : retirer l'import l.7 et `lien('priorise', …)` l.60-62.
- `couples.ts:34` : retirer `['decision','priorise','initiative']`.
- `objets/decision.ts:14` : retirer `priorisation` de `TypeDecision` (L3 a retiré `planification`).
- `decisions.ts` : retirer l'import de `effetPriorise` (l.5), `case 'priorisation'` (l.49), `priorisation_sans_effet` de `ALERTES_DECISION` (l.93), `priorites` et `dernieresPriorisations` du contexte (l.110-112), la règle l.156-165.
- `budget-snapshots.ts` : retirer l'import de `Rang` (l.10), `rang` de `InitiativeSnapshot` (l.28), du `Pick` (l.119) et de la construction (l.139).
- `historique.ts:69` : retirer `'rang'` de `CHAMPS_SUIVIS.initiative`.
- `budget-arbitrage.ts` : retirer `rang` de `LigneGrille` (l.56) et de `classable` (l.410), supprimer `redistribuerRangP1` (l.206-221) ; `ordonner` (l.232-233) trie par `rangPriorite` puis par ID. `alertesGrille` (plafonds) reste.
- `budget-campagne.ts:88` : retirer `LigneCampagne.rang`.
- `adherences.ts:345-355` : `ordreMatrice` trie par `rangPriorite(priorite)` puis par ID, au lieu de `cleClassement(priorite, rang)`.
- `index.ts:62` : export inchangé (le fichier existe toujours).

**Application** (`application/src/`)
- `commandes/decisions.ts` : retirer l'import l.32, l'effet de priorisation dans `deciderAdr` (l.297-302) et la boucle d'écriture des `priorites` (l.332).
- `commandes/priorite.ts` : `appliquerPriorite` perd la règle `priorite_par_decision` (l.57-59) ; corriger le commentaire de `definirPriorite` (l.61-65). `peutModifierPriorisation`, `modifierPriorisation`, `definirPriorite`, `noterWsjf` restent. Appelants de `appliquerPriorite` vérifiés : `retention.ts:7,25` (commentaire l.30-31 à corriger) et `arbitrage-campagne.ts:10,73` — comportement inchangé pour eux, sinon que le refus `priorite_par_decision` ne peut plus survenir.
- `commandes/valeur.ts` : `EntreeNoterValeur` (l.6-14) et `lireSaisieValeur` (l.20-42) acceptent `taille?: NoteTaille | null` ; corriger le commentaire l.45.
- `requetes/valeur.ts` : inchangé (l'aperçu accepte déjà `taille`, l.28 et 42-45).
- `requetes/grille-arbitrage.ts` : `gestesDeLigne(m, priorite, i, u, ouvert)` sans `rang` ; retirer `p1Classee` (l.23) et son usage (l.27). Appelants : `requetes/grille-campagne.ts:151`, `requetes/fiche-arbitrage.ts:98` (et `rang` de la sortie, l.117), `requetes/roadmap-campagne.ts:88`.
- `requetes/campagne.ts:43`, `requetes/budget-initiative.ts:211`, `requetes/matrice-adherences.ts:145` : retirer `rang`.
- `requetes/registre-decisions.ts:21-33` : retirer le calcul des dernières priorisations et des `priorites`.
- `requetes/fiche.ts:81` : ajouter `'priorite'` à `Fiche.modifiable` quand `peutModifierPriorisation(i, u, 'definirPriorite')` réussit (À valider A5).
- `securite/permissions.ts` : retirer `lirePriorisation`, `enregistrerBrouillonPriorisation`, `validerBrouillonPriorisation`, `proposerClassement`, `redigerPriorisation` (l.64-68) ; garder `definirPriorite` et `noterWsjf` (l.59-60) ; corriger le commentaire l.58.
- `composition.ts` : retirer les imports l.84-85 et les entrées l.340-344 ; garder l.336-337.
- `index.ts:197-199` : retirer les exports.
- `ports/assistant.ts` : retirer `proposer_classement` et `rediger_priorisation` de `USAGES_ASSISTANT` (l.4) et de `NIVEAU_USAGE` (l.13, l.17).

**Adaptateurs**
- `assistant/src/prompts.ts` : retirer les imports l.14-15 et les entrées l.23.
- `fichiers/src/migration.ts` : supprimer `CLES_PRIORISATION` et `etapePriorisation` (l.403-450) et l'étape `priorisation` de `ETAPES_MIGRATION` (l.528-529 ; L3 y retire déjà `scenarios_reference`) (À valider A3).
- `mcp`, `rendu-python` : rien (leurs « rang » sont homonymes).

**API** (`api/src/`)
- `routes.ts` : retirer l.152-156 (`classement`, `enregistrerBrouillonPriorisation`, `validerBrouillonPriorisation`, `proposerClassement`, `redigerPriorisation` et sa `limiteStricte`), l.178-185 (`GET /priorisation`), les imports de `SortieVuePriorisation` et `SortieResultatIaPriorisation` (l.32) ; corriger le commentaire l.149. Garder `definirPriorite` (l.150) et `noterWsjf` (l.151).
- `routes-valeur.ts:18-26` : la commande `noterValeur` accepte `taille: noteTaille.nullable().optional()` (même schéma que la route `noterWsjf`).
- `sorties.ts` : retirer `LignePriorisation`, `SortieVuePriorisation`, `SortieResultatIaPriorisation` (l.373-404), les imports `ALERTES_PRIORISATION`, `NATURES_CHANGEMENT`, `ALERTES_CLASSEMENT` (l.3), `rang` l.355 (matrice).
- `sorties-budget.ts` : retirer `rang` l.65 et l.122.
- `scripts/generer-seeds.ts` : `PRIORITES_DEMO` (l.376-387) sans `rang` ; retirer `DEC-011` (l.552-559).
- `scripts/generer-metamodele.ts` : inchangé, mais relancé.

**Front** (`front/`)
- `utils/menu.ts` (L3) : retirer l'entrée `priorisation` (l.19) ; ordre final RG-MEN-01.
- `utils/priorisation.ts` : garder `PrioriteApi`, `PRIORITES`, `NotesWsjfApi`, `ECHELLE_VALEUR`, `ECHELLE_TAILLE`, `echelleNote` ; retirer `AlerteRangApi`, `LignePriorisationApi`, `DeclasseApi`, `NatureChangementApi`, `ChangementApi`, `AlerteClassementApi`, `PlafondApi`, `VuePriorisationApi`, `decalerDansListe`.
- `components/socle/PastillePriorite.vue` : retirer la prop `rang` et la clé `pastille_rang` (l.9, 11).
- `pages/flash.vue:107` : avec Budget, le lien de l'alerte P1 mène à `/arbitrage` (inchangé) ; **sans Budget, pas d'alerte P1 du tout** (décision du porteur, A4).
- `utils/fiches/configuration.ts` : retirer `nombre('rang')` (l.31), `entrant('priorise')` (l.42), `sortant('priorise')` (l.56) ; ajouter `priorite` au bandeau de l'initiative (l.29).
- `utils/edition.ts:195-212` : `pastilleModifiable` gagne une branche `priorite` (commande `definirPriorite`, options `PRIORITES`), sur le modèle de la branche `classement`.
- `utils/adherences.ts:16`, `utils/fiche-arbitrage.ts:25` : retirer `rang`.
- `utils/actions.ts:79` (L3), `utils/listes.ts:34` (L3) : retirer `priorisation` des types de décision.
- Onglet Valeur : `utils/valeur.ts` (`brouillonValeurDe`, `parametresApercuValeur`, `corpsNoterValeur` portent `taille`), `composables/useValeurBrouillon.ts` (brouillon `taille`), `components/valeur/OngletValeur.vue` et `CalculValeur.vue` (la taille devient un choix 1, 2, 3, 5, 8 ; plus de lecture seule).
- Locales `locales/fr/` :
  - `priorisation.json` : garder `court`, `priorite`, `nature` ; retirer `pastille_rang`, `plafond_alerte`, `priorite_seule`, `titre`, `intro`, `portefeuille*`, `aucun_portefeuille*`, `plafond`, `etat`, `classement`, `ligne`, `wsjf`, `alerte`, `changements`, `declassees`, `autres`, `actions`, `decision`, `glyphe` (chaque clé vérifiée par `cles-i18n.test`) ;
  - `navigation.json:5` `priorisation` ; `choix.json:91` et `code.json:71` (`type_decision.priorisation`) (L3) ;
  - `fiche.json:131,133` (`rang`, `rangAvant`) et l.179-180 (`sortant_priorise`, `entrant_priorise_decision`) (L3) ;
  - `historique.json:4` `rang` ; `instances.json:12` `priorisation_sans_effet` (L3) ;
  - `budget.json:560` (`refus.validation`, « P1 classée… ») à réécrire sans classement ; `budget.json:524` (« priorisée à placer ») reformulé en « P1 à placer » ;
  - `valeur.json` (ou espace équivalent) : libellé et aide de la taille saisissable.

**Seeds et documentation** (`cadre-archi-entreprise/`)
- `seeds/` régénérés : plus de `rang` dans `initiatives/`, plus de `DEC-011`, `CLI-2026-01` régénéré (plus de `rang` dans `initiatives` du cliché). Les lots datés existent déjà (L1/L2) : rien à ajouter.
- `seeds/README.md` : ligne Décisions sans `DEC-011` (ni `DEC-013`, retiré par L3), décompte d'objets recalculé.
- `docs/metamodele` : régénéré (plus de couple `priorise`).
- `docs/conventions/ia.md:49` : retirer `rediger_priorisation` et `proposer_classement` des niveaux.
- `docs/conventions/typage.md:72` (couple `priorise`) et l.167 (`Wsjf` : préciser que `priorisation.ts` ne porte plus que priorité, plafond et WSJF).
- `docs/conventions/stockage.md:22` : retirer l'étape de migration `priorisation`.
- `docs/conventions/front-nuxt.md` : menu final (RG-MEN-01) et mention « anciennes adresses supprimées sans redirection ».
- EPIC E12 : corriger « P1 à P4 » en « P1 à P3 » et la référence `budget-arbitrage.ts:181-182` (c'est `rangPriorite`, la priorité).
- Docs historiques (`docs/epics/L4-E05.md`, `docs/lld/L4-E05-*`, `docs/adr/ADR-PROJET-priorisation.md`) : **non modifiés**.

## 3. Types

```ts
// domaine/src/objets/initiative.ts — après
priorite: Priorite.default('p3'),          // P1–P3, saisie dans la fiche
// (plus de `rang`)

// domaine/src/priorisation.ts — après
export interface InitiativeClassable { id: IdInitiative; priorite: Priorite; portefeuille: … ; statut: … } // sans rang

// application/src/commandes/valeur.ts — après
export interface EntreeNoterValeur {
  id: IdInitiative
  valeurMetier?: NoteValeur | null; urgence?: NoteValeur | null
  reductionRisque?: NoteValeur | null; /* 4e axe inchangé */
  taille?: NoteTaille | null                 // nouveau ; absent = inchangé, null = effacé
  // … champs existants inchangés
}

// application/src/ports/assistant.ts — après
// USAGES_ASSISTANT et NIVEAU_USAGE sans 'proposer_classement' ni 'rediger_priorisation'
```

`TypeDecision` : sans `priorisation`. `Lien` : sans `priorise`. `InitiativeSnapshot`, `LigneGrille`, `LigneCampagne`, sorties API : sans `rang`.

## 4. Règles

- **RG-RPR-01/02** : plus de rang ni de classement P1 ; plus de décision `priorisation` ni de lien `priorise` ; `priorisation_sans_effet` disparaît des alertes de décision.
- **RG-RPR-03** : `definirPriorite` change la priorité d'une initiative non finale, pour l'architecte et le porteur de l'initiative (`peutModifierPriorisation`), **sans** la règle `priorite_par_decision`. Une P1 se rétrograde librement.
- **RG-RPR-04** (Q13) : la priorité se modifie dans l'en-tête de la fiche, avec ou sans Budget. Le serveur annonce le droit par `Fiche.modifiable` (contient `'priorite'`) ; le contrôle reste dans le use case.
- **RG-RPR-05** : `noterValeur` accepte `taille` (1, 2, 3, 5, 8, ou `null` pour effacer ; absent = inchangé). Une autre valeur est refusée `valeur_invalide`. L'aperçu (`apercuValeur`) l'accepte déjà ; le score WSJF de l'aperçu et de l'enregistrement utilise la taille saisie.
- **RG-RPR-06** (Q11) : l'alerte « plafond P1 dépassé » du Flash reste ; son lien mène à `/arbitrage` quand l'extension Budget est active, sinon à `/roadmap` (rangée par priorité).
- **Ordres** : la Roadmap sans Budget range par `rangerParPriorite` (inchangé) ; l'ancienne grille et la matrice des adhérences rangent par priorité puis par ID.
- **RG-MEN-01** : menu = Flash, Roadmap, Initiatives, Adhérences, Décisions, Instances, Applications, Technologies, [extension Architecture], Budget (titre) : Budget, Arbitrage ; Configuration : Portefeuilles, Import, Paramétrage (maquette `parcours-portefeuille`, écran 1).
- **RG-MEN-02** : `/priorisation` (et, par L3, `/planification`, `/scenarios`, `/capacite`) renvoient la page « introuvable » de Nuxt ; aucun lien interne n'y mène.
- **RG-MEN-04** : aucune lecture tolérante de `rang` : le strictObject refuse le fichier, l'erreur de lecture nomme la clé (comportement existant).

## 5. Use cases

| Use case | Sort |
|---|---|
| `lirePriorisation`, `enregistrerBrouillonPriorisation`, `validerBrouillonPriorisation`, `proposerClassement`, `redigerPriorisation`, `effetPriorisation` | supprimés |
| `definirPriorite` | adapté (sans `priorite_par_decision`) |
| `noterWsjf` | gardé tel quel (À valider A2) |
| `noterValeur` | adapté (accepte `taille`) |
| `apercuValeur` | inchangé |
| `deciderAdr` | adapté (plus d'effet de priorisation) |
| `lireFiche` | adapté (`modifiable` peut contenir `priorite`) |
| `lireRegistreDecisions`, `lireGrilleCampagne`, `lireFicheArbitrage`, `lireRoadmapCampagne`, `lireCampagne`, `lireBudgetInitiative`, `lireMatriceAdherences`, `lireFlash` | adaptés (plus de `rang`) ; `lireFlash` inchangé sur le fond |
| `retention`, `arbitrage-campagne` (via `appliquerPriorite`) | comportement inchangé |

## 6. Ports

- `Assistant` : deux usages retirés (`proposer_classement` niveau `analyse`, `rediger_priorisation` niveau `simple`). `niveaux-modele.test.ts` mis à jour (l.13, 15). Aucun autre port touché.

## 7. Adaptateurs

- Assistant : deux prompts supprimés, `prompts.ts` réduit. Les adaptateurs factices qui connaissent ces usages (s'il y en a dans les tests) sont réduits.
- Fichiers : étape de migration `priorisation` supprimée. La lecture d'une initiative avec `rang:` échoue (strictObject).
- Index SQLite : dérivé, reconstruit ; rien de spécifique (vérifier qu'aucune colonne `rang` n'y est déclarée ; s'il y en a une, la retirer).

## 8. API

| Route | Sort |
|---|---|
| `GET /priorisation` | supprimée |
| commandes `classement`, `enregistrerBrouillonPriorisation`, `validerBrouillonPriorisation`, `proposerClassement`, `redigerPriorisation` | supprimées |
| commande `definirPriorite` | gardée |
| commande `noterWsjf` | gardée (À valider A2) |
| commande `noterValeur` | gagne `taille` |
| `GET` fiche, grille, fiche d'arbitrage, campagne, budget d'initiative, matrice des adhérences | sorties sans `rang` |

Une route supprimée répond 404 (comportement du routeur), sans redirection.

## 9. Sécurité

- Cinq droits retirés de `permissions.ts`, plus aucun use case derrière. Le contrôle de `definirPriorite` et de `noterValeur` (y compris la taille) reste dans le use case (`peutModifierPriorisation`) ; le front ne fait que masquer.
- La `limiteStricte(10, 60_000)` de `redigerPriorisation` disparaît avec la route ; aucune autre limite n'est touchée.
- `taille` validée par zod à la route (`NoteTaille`), puis par le use case.
- Moins d'appels à l'assistant : deux usages en moins, aucun nouveau flux de données.

## 10. Tests

**Supprimés** : `front/tests/socle/arbitrage-ecran.test.ts` ; parties classement/brouillon de `domaine/tests/priorisation.test.ts`, `application/tests/priorisation.test.ts`, `front/tests/socle/priorisation.test.ts`, `api/tests/priorisation.test.ts`.

**Adaptés**
- Domaine : `priorisation.test.ts` (garder « plafond » et « WSJF »), `budget-arbitrage.test.ts` (plus de `redistribuerRangP1`, ordre par priorité), `couples.test.ts`, `decisions.test.ts`, `historique.test.ts`, `cliches.test.ts`, test de `ordreMatrice`.
- Application : `priorisation.test.ts` (le bloc `definirPriorite et noterWsjf` reste ; le cas « une P1 qui porte un rang ne change de priorité que par une décision » devient « une P1 se rétrograde librement » ; les assertions `rang: null` tombent), `controle-acces.test.ts`, `niveaux-modele.test.ts`, `registre-decisions.test.ts`, `campagne-grille.test.ts`, `etalement-ajustement.test.ts:359` (plus de `priorite_par_decision`), `matrice-adherences.test.ts`, `valeur.test.ts` (taille : enregistrée, effacée par `null`, inchangée si absente, refusée hors échelle, refusée sans droit), `importer-collecte.test.ts`, `roadmap-vues.test.ts`, test de `lireFiche` (`modifiable` contient `priorite` pour l'architecte et le porteur, pas pour le lecteur ni sur une initiative finale).
- Adaptateurs : `fichiers/tests/migration.test.ts` (étape retirée), `depot-documents-figes.test.ts`, test des prompts de l'assistant ; un test de lecture : une initiative avec `rang:` est refusée.
- API : `api/tests/priorisation.test.ts` réduit ou renommé en `priorite.test.ts` ; sa partie « valeur (UX-E08) » (l.107) déplacée dans un test valeur, avec `taille` ; `decisions-instances.test.ts:54` (type `priorisation` → autre type) ; `seeds.test.ts` (plus de `DEC-011`, aucune initiative ne porte `rang`, le référentiel régénéré se relit).
- Front : `budget.test.ts`, `fiche-arbitrage.test.ts`, `decisions-instances.test.ts`, `utils.test.ts:106,126` (menu final, ordre RG-MEN-01), `gardes-socle.test.ts:41-42` (exception `TableauClassement` retirée), `cles-i18n.test.ts`, `pastilles.test.ts` (plus de rang), tests de `utils/valeur.ts` (corps avec `taille`) et de `pastilleModifiable` (branche `priorite`).

**Nouveaux**
- Front : « aucun lien interne vers une ancienne adresse » — recherche dans `pages/`, `components/`, `utils/`, `locales/` des chaînes `/priorisation`, `/planification`, `/scenarios`, `/capacite` (RG-MEN-02). À écrire en L4 pour les quatre, si L3 ne l'a pas déjà fait.
- Outillage : garde « plus de trace » — aucune occurrence de `priorise`, `rangAvant`, `classementEnVigueur`, `proposer_classement`, `rediger_priorisation`, `priorisation_sans_effet` dans `packages/*/src`, `front/` (hors tests) et `locales/`. `rang` seul est trop homonyme : le garde porte sur les identifiants listés, plus une vérification manuelle en revue.
- Flash : alerte P1 seulement avec Budget ; sans Budget, aucune alerte P1 (A4).

## 11. Découpage

Un seul agent à la fois sur `lot/UX-E12-L4` (règle du projet). **Rien ne démarre avant la fusion de L3** dans la branche de base du lot : L3 modifie `decisions.ts`, `ETAPES_MIGRATION`, `ports/assistant.ts`, `generer-seeds.ts`, `commandes/priorisation.ts`, `requetes/priorisation.ts` (`DepsPortefeuilles`), et côté front `utils/menu.ts`, `utils/actions.ts`, `utils/listes.ts`, `fiche.json`, `choix.json`, `code.json`, `instances.json`, `utils.test.ts`, `gardes-socle.test.ts`. Rebaser sur L3 avant chaque partie.

### Back (dev-back) — après fusion du back de L3

1. **Domaine et application** : retrait du rang, du classement, de `priorise`, du type `priorisation`, de `priorisation_sans_effet`, de `priorite_par_decision` ; use cases et droits supprimés ; port `Assistant` réduit, prompts supprimés ; `ordreMatrice` et `ordonner` par priorité ; `Fiche.modifiable` avec `priorite`. Tests domaine et application verts.
2. **API, fichiers, seeds** : routes et sorties sans priorisation ni `rang` ; étape de migration retirée ; `generer-seeds` sans `rang` ni `DEC-011` ; seeds et `CLI-2026-01` régénérés ; métamodèle régénéré ; `seeds.test.ts`, tests API verts.
3. **Taille dans `noterValeur`** : use case, route, tests (application et API).

### Front (dev-front) — après fusion du front de L3 et du back de L4

4. **Pages et menu** : suppression de `pages/priorisation.vue` et de `TableauClassement.vue` ; menu final ; `utils/priorisation.ts`, `PastillePriorite` et locales réduits ; types sans `rang` ; `priorisation` retiré des types de décision ; test « aucun lien vers une ancienne adresse ».
5. **Fiche, Valeur, Flash** : priorité modifiable dans le bandeau (`pastilleModifiable`, branche `priorite`) ; taille saisissable dans l'onglet Valeur (brouillon, aperçu, corps) ; lien de l'alerte P1 du Flash.
6. **Documentation** : conventions (`ia.md`, `typage.md`, `stockage.md`, `front-nuxt.md`), `seeds/README.md`, corrections de l'EPIC ; recherche finale « plus de trace ».

## 12. À valider

| # | Question | Réponse par défaut |
|---|---|---|
| A1 | Renommer `domaine/src/priorisation.ts`, `front/utils/priorisation.ts` et l'espace i18n `priorisation` (ils ne portent plus que priorité, plafond, WSJF) ? | **Non** : noms gardés, contenu réduit. Un renommage déplacerait des dizaines d'imports sans valeur pour l'utilisateur. |
| A2 | `noterWsjf` : F07 dit qu'il « reste pour l'import et l'assistant », mais aucun import ni assistant ne l'appelle ; son seul appelant est la page supprimée. Le garder ? | **Oui, on le garde** (route et droit), conformément à F07 ; noter en une ligne qu'il n'a plus d'appelant dans le front. Alternative : le supprimer, `noterValeur` couvrant tout. |
| A3 | Étape de migration `priorisation` (`migration.ts:403-450`) : la retirer ? | **Oui** : aucune migration (décision du porteur, RG-MEN-04). Un référentiel local avec `rang:` est refusé à la lecture et doit être régénéré. |
| A4 | **Décidé par le porteur (7 déc. 2026) : sans Budget, pas d'alerte P1 (« on va le voir » sur la Roadmap).** Question initiale — lien de l'alerte P1 du Flash sans Budget : F07 (RG-RPR-06) demande la liste des initiatives filtrée P1, mais la liste n'a pas de filtre de priorité et ne lit pas ses filtres dans l'URL. | **`/roadmap`** sans Budget (déjà rangée par priorité, P1 en tête), `/arbitrage` avec Budget. Écart à F07 à noter. Alternative : ajouter la priorité aux colonnes et au filtre de la liste, lue dans l'URL (plus de travail, front et `COLONNES_LISTE`). |
| A5 | Comment le front sait-il que la priorité est modifiable dans l'en-tête ? | **`Fiche.modifiable` contient `'priorite'`** (serveur, `peutModifierPriorisation`), et `pastilleModifiable` gagne une branche `priorite` → `definirPriorite`. Modifiable avec et sans Budget (Q13). |
| A6 | **Décidé et validé par le porteur (7 déc. 2026, maquette `valeur/captures/taille-wsjf.png`), avec un ajout : un astérisque sur « WSJF » renvoyant à sa traduction (« Weighted Shortest Job First : priorité au travail le plus court, pondérée par le coût du retard »), texte i18n, sur l'écran et dans la maquette.** La saisie de la taille dans l'onglet Valeur n'a pas de maquette (la maquette `valeur` la montre en lecture). Faut-il une maquette avant l'écran ? | **Mise à jour légère de `docs/maquettes/valeur/index.html`** (boutons 1, 2, 3, 5, 8 sous les axes, à la place du texte « inchangée »), validée avant le commit 5. R5 fixe le fond. |
| A7 | Code mort de l'ancienne grille F05 dans `budget-arbitrage.ts` (`ordonner`, `GrilleArbitrage`, `alertesGrille`… utilisés seulement par leurs tests) ? | **Hors périmètre** : L4 n'y retire que `rang` ; noté en une ligne pour un nettoyage ultérieur. |
| A8 | Corriger l'EPIC (« P1 à P4 » → « P1 à P3 », référence `budget-arbitrage.ts:181-182` qui désigne `rangPriorite`) ? | **Oui**, au commit 6. |
| A9 | Libellé `budget.json:524` (« priorisée à placer ») : garder ou reformuler ? | **Reformuler** en « P1 à placer » pour qu'aucun texte n'évoque la priorisation. |

## 13. Contrat figé (7 décembre 2026, commit « Fixe le contrat »)

Posé avant le reste du back pour que le front travaille en parallèle. Chemins relatifs à `cadre-archi-entreprise/packages/`. **Le front s'y tient** ; toute demande de changement passe par le porteur.

**Posé par le commit de contrat**

| Élément | Chemin | Signature |
|---|---|---|
| `noterValeur` accepte `taille` | `api/src/routes-valeur.ts` | corps `{ id, valeurMetier?, urgence?, reductionRisque?, effetLevier?, taille?: 1 \| 2 \| 3 \| 5 \| 8 \| null, nature?, valeurAttendue? }` (`taille` : absente = inchangée, `null` = effacée, autre valeur = 400) |
| idem, use case | `application/src/commandes/valeur.ts` | `EntreeNoterValeur.taille?: number \| null` ; hors échelle : `valeur_invalide` (chemin `taille`) ; mêmes droits que les axes |
| `Fiche.modifiable` annonce la priorité | `application/src/requetes/fiche.ts` | `modifiable: readonly string[]` contient `'priorite'` pour une initiative quand `peutModifierPriorisation(i, u, 'definirPriorite')` ; avec ou sans Budget ; commande à appeler : `definirPriorite { id, priorite: 'p1' \| 'p2' \| 'p3' }` (inchangée) |
| `rang` retiré de la fiche d'arbitrage | `api/src/sorties-budget.ts`, `application/src/requetes/fiche-arbitrage.ts` | `SortieFicheArbitrage.arbitrage` sans `rang` |
| `rang` retiré des montants de l'exercice | `api/src/sorties-budget.ts`, `application/src/requetes/budget-initiative.ts` | `SortieMontantsExercice.lignes[]` sans `rang` ; `LigneMontantsExercice` sans `rang` |
| `rang` retiré de la matrice des adhérences | `api/src/sorties.ts`, `application/src/requetes/matrice-adherences.ts` | `SortieMatriceAdherences.initiatives[]` et `InitiativeMatrice` sans `rang` (ordre : priorité puis ID, après l'implémentation) |

**Déjà vrai, inchangé** : `GET /objets/:id/valeur/apercu` accepte `taille` ; `definirPriorite` ; `Wsjf.taille` et `ECHELLE_TAILLE` ; `PRIORITES` ; les sorties du Flash (aucune sortie ne change : la règle A4 « sans Budget, aucune alerte P1 » est une règle d'implémentation de `lireFlash`, le front n'affiche que les alertes reçues et ne fabrique aucune alerte P1).

**Fixtures front** : aucune ne contient le `rang` de priorité (les « rang » des fixtures de la carte TIME et du métro sont des homonymes). Aucune fixture n'est à régénérer pour le contrat.

**Encore annoncé par le § 2 et pas encore fait (implémentation du back, commit suivant)** : retrait de `rang` du schéma `Initiative` et du cliché, suppression des routes de priorisation et de `GET /priorisation`, des usages `proposer_classement` et `rediger_priorisation`, de la décision `priorisation` (`TypeDecision`, locales), du lien `priorise`, seeds et métamodèle régénérés. Jusqu'à ce commit, `GET /priorisation` et `rang` dans `Initiative` (`GET /objets/:id`) existent encore : **le front ne doit plus les lire**.

