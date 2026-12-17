# LLD — Demandes budgétaires au comité d'investissement (UX-E39)

Go du porteur le 17 décembre 2026 : concevoir le serveur des **demandes budgétaires** que le comité d'investissement arbitre. Aujourd'hui la maquette
les **simule** (`front/app/utils/simule-demandes-budgetaires.ts`, composant `components/seance/SeanceInvestissement.vue`, branche `lot/mobile-pwa`,
merge 5ac8d0f9). Aucune évolution n'existait : elle est créée ici, `backlog/ux/UX-E39-demandes-budgetaires/`.

Références figées (PNG validés le 17 décembre, copiés en JPEG légers) :

| Séance du comité | Fenêtre « Inscrire une demande budgétaire » |
|---|---|
| ![Séance](images/demandes-budgetaires/invest-01-seance.jpg) | ![Inscrire](images/demandes-budgetaires/invest-02-inscrire.jpg) |

Règles déjà posées par le porteur (fil « Redessiner les 3 formats de séance d'instance », 17 décembre) :

- chaque comité n'accepte **que ses sujets** : le comité d'investissement prend les demandes budgétaires **et** les portes A et B ;
- un seul bouton « Inscrire un sujet » (demande budgétaire, ou porte A ou B) ;
- chaque demande a une nature (CAPEX, OPEX), un montant, un exercice ; la séance rend : **accordée, accordée partiellement, reportée, refusée** ;
- une rallonge (UX-E36) est une demande comme les autres (ligne DB-023 de la fenêtre d'inscription).

Principe : **on réutilise, on ne duplique pas**. Une demande budgétaire est une **décision** (registre, séance, geste de décision, trace), comme la
rallonge l'est déjà ; ses montants sont ceux du **budget** (exercice, campagnes, natures CAPEX/OPEX) ; ce qu'elle écrit passe par les commandes
du budget qui existent. Le serveur calcule tout (montant proposé, total, enveloppe restante, gestes) ; le front affiche.

## 1. Inventaire (branche `lot/mobile-pwa`, 846a4653)

| Sujet | Aujourd'hui | Où | Écart avec les PNG |
|---|---|---|---|
| Liste du comité | Six demandes en dur (`DB-014`…`DB-023`), trois inscrites au départ, inscription et retrait **locaux à la page** | `utils/simule-demandes-budgetaires.ts`, `SeanceInvestissement.vue` | Tout est simulé : rien n'est lu ni écrit côté serveur |
| Rallonge | Vraie décision `arbitrage` au comité d'investissement, bloc `rallonge` (`DemandeRallonge` : initiative, montant, capex, opex, justification, situation figée), options O1 « Accorder » (effet `rallonge`) et O2 « Refuser » ; accordée, elle ajoute des sous-enveloppes « Rallonge DEC-NNN » et relève le coût alloué (`releverEnveloppe`) | `domaine/src/objets/decision.ts`, `application/src/commandes/rallonge.ts` | Pas d'exercice dans la demande ; pas d'« accordée partiellement » ; pas de « reportée » |
| Volet budget des portes | Porte A (budget d'études) et B : volet « Validation budgétaire » calculé (`voletBudget`), décisions du volet `valide`, `valide_en_partie`, `reporte`, `refuse` | `domaine/src/revues-volet.ts` | Rien : les portes restent des portes (catégories `porte_a`, `porte_b`) |
| Inscription à une séance | `inscrireDecision` (architecte) : point ajouté en dernier, refus si la séance ne convient pas (`seanceConvient` : même type d'instance) | `commandes/inscrire-decision.ts` | Rien n'empêche d'inscrire un arbitrage ordinaire au comité d'investissement |
| Retrait d'un point | `desinscrireAdr` seulement (ADR) | `commandes/decisions.ts` | Le bouton « Retirer » de la séance n'a pas de commande générique |
| Rendre la décision | `rendreDecision` (architecte, décideur ; animateur au nom du décideur en séance) : option retenue ou `aucune`, issue `accepte` ou `refuse` | `commandes/rendre-decision.ts` | Ni montant accordé, ni « reportée » |
| Report | Issue `reporte` sur l'inscription : seulement pour un ADR (`deciderAdr`) | `commandes/decisions.ts` | Pas pour une demande |
| Catégorie d'un point | `design_authority`, `porte_a`, `porte_b`, `autres` (calculée) | `domaine/src/geste-decision.ts` (`categoriePoint`) | Pas de catégorie « demande budgétaire » |
| Budget de l'initiative | Sous-enveloppes CAPEX/OPEX (demandé), `coutTotalAlloue`, `statutBudget` (`entrant_roadmap`, `qualifiee`, `engagee`, `non_retenue`), `campagneRetenue`, `etalement` (build plafonné sur un exercice) ; build de l'exercice par nature (`compositionExercice`) | `domaine/src/budget.ts`, `budget-montants.ts` | Rien à ajouter : une demande accordée relève ou baisse le budget avec ces champs (sous-enveloppes, coût alloué ; § 2.4) |
| Enveloppe restante d'un portefeuille | Disponible par portefeuille et par nature, calculé | `budget-ventilation.ts`, `requetes/synthese-portefeuilles.ts` | Le PNG l'affiche sous la liste : à servir dans la lecture de la séance |
| Instance par défaut | `arbitrage` → `comite_portefeuille` (type retiré de l'usage le 17 décembre) ; la rallonge force `comite_investissement` | `domaine/src/decisions.ts` | La demande force aussi `comite_investissement` |

## 2. Modèle cible

### 2.1 La demande est une décision `arbitrage` qui porte un bloc `demandeBudgetaire`

Pas de nouveau type d'objet ni de type de décision : `TypeDecision` et tous les `Record<TypeDecision, …>` restent tels quels. Le bloc `rallonge`
devient un cas du bloc général (§ 4, conversion).

```ts
// domaine/src/objets/decision.ts
MotifDemande = z.enum(['exercice', 'rallonge'])          // budget d'un exercice ; rallonge d'un dépassement (UX-E36)

DemandeBudgetaire = z.strictObject({
  motif: MotifDemande,
  /** Hausse ou baisse du budget de l'initiative (Q1). */
  sens: z.enum(['hausse', 'baisse']),
  initiative: IniId,
  exercice: ExerciceId,                                   // EXE-2027 ; rallonge : l'exercice ouvert au moment de la demande
  montant: MontantEuros, capex: MontantEuros, opex: MontantEuros,   // capex + opex = montant (refine)
  justification: z.string().trim().min(1).max(2000),
  /** Situation figée à la demande, pour la séance : budget de l'initiative (coût alloué) par nature ; rallonge : plus atterrissage et écart. */
  situation: SituationDemande,                            // union discriminée sur motif
  demandeLe: DateIso, demandePar: Personne,
  /** Posé par le code au rendu ; nul avant. */
  accorde: z.strictObject({ montant, capex, opex }).nullable().default(null),
})
Decision.demandeBudgetaire: DemandeBudgetaire.nullable().default(null)   // clé budget (CLES_BUDGET_DECISION), omise du fichier tant que nulle
```

Règles du schéma (`superRefine` de la décision) : un bloc `demandeBudgetaire` exige `typeDecision: 'arbitrage'` et
`typeInstance: 'comite_investissement'` ; `accorde` ≤ demandé, nature par nature.

**Nature affichée** : `capex` seul, `opex` seul, ou les deux (« CAPEX + OPEX »), calculée par le serveur (`natureDemande`), jamais stockée (Q2 tranchée : les deux natures dans une demande).

**Identifiant** : une demande est une décision, donc `DEC-NNN` (registre unique, fiche, historique). Le `DB-NNN` du PNG n'est pas repris (Q3 tranchée).

**Montant demandé** : un écart au budget actuel de l'initiative (hausse ou baisse), saisi par le demandeur, par nature. Le serveur rend le budget
actuel par nature pour aider la saisie (`apercuDemande`) ; il ne propose aucun montant (Q1 : la demande change le budget, rien d'autre).

### 2.2 Options calculées par le code

À la création, trois options, posées par le code (`origine: calcul`), modifiables tant que la décision n'est pas rendue (comme aujourd'hui) :

| Option | Effet | Issue affichée |
|---|---|---|
| O1 Accorder | `accorder` (montant, capex = la demande) | Accordée |
| O2 Accorder partiellement | `accorder_partiel` (montant fixé **au rendu**) | Accordée partiellement |
| O3 Refuser | `libre` (rallonge : « moduler les trimestres restants », comme O2 d'aujourd'hui) | Refusée |

`CodeEffetOption` gagne `accorder` et `accorder_partiel`. L'ancien code `rallonge` est lu comme `accorder` (lecture tolérante, § 4).

« **Reportée** » n'est pas une option : c'est une issue de séance (§ 2.5).

### 2.3 Ce que la séance rend

`rendreDecision` gagne une entrée facultative `accorde: { capex, opex }`, **exigée** si l'option retenue a l'effet `accorder_partiel` et
**refusée** sinon (`accorde_non_attendu`). Contrôles : montant accordé > 0 et strictement inférieur au demandé, chaque nature ≤ demandée
(`accorde_hors_demande`). Le code pose `demandeBudgetaire.accorde`, puis applique l'effet (§ 2.4) dans la même écriture que la décision, avec le
retour arrière déjà en place pour les effets du geste de décision. La ligne « relève le budget » apparaît dans `application` comme aujourd'hui
(`releve_budget`), et reste décochable (elle devient alors une tâche).

### 2.4 Ce qu'une demande accordée écrit sur l'initiative (Q1 tranchée le 17 décembre)

Règle du porteur : **l'accord change automatiquement le budget de l'initiative, et rien d'autre.** Il l'augmente du montant accordé, ou le baisse.
Aucune retenue, aucun statut budget, aucun arbitrage n'est touché : retenir reste le travail de l'Arbitrage.

| Sens | Accordée | Accordée partiellement | Refusée |
|---|---|---|---|
| `hausse` | Budget relevé du montant demandé : sous-enveloppes « Demande DEC-NNN » par nature et coût alloué relevé (`releverEnveloppe`, la règle de la rallonge, Q1 de UX-E36) | Idem, du montant accordé | Rien |
| `baisse` | Coût alloué baissé du montant demandé, par la règle d'ajustement existante (`appliquerAjustement`, RG-AJU-01) ; le coût demandé et les sous-enveloppes ne bougent pas | Idem, du montant accordé | Rien |

Même règle pour les deux motifs : une rallonge est une demande en hausse. Sans exercice budgétaire ouvert, le coût alloué est relevé ou baissé
directement (comme la rallonge aujourd'hui). Une baisse qui mènerait le coût alloué sous zéro est refusée à la demande et au rendu
(`baisse_hors_budget`). Aucune nouvelle règle de calcul : on appelle `releverEnveloppe` et `appliquerAjustement`, qui existent et sont testées.

### 2.5 Reportée, retirée de la séance, retirée par le demandeur

- **Reportée** (nouvelle commande `reporterPoint`, séance tenue, architecte ou animateur) : l'inscription prend l'issue `reporte`, la décision
  reste `soumise`, une trace `issue: reporte` est ajoutée avec le motif ; la demande revient dans « à inscrire » (Q4 tranchée).
- **Retirer de la séance** (bouton « Retirer » du PNG) : `desinscrireDecision`, généralisation de `desinscrireAdr` (même règle : séance ni tenue
  ni close, point sans issue). `desinscrireAdr` devient un appel de la commande générique.
- **Retirer la demande** (demandeur) : `retirerDemande`, généralisation de `retirerRallonge` (décision non rendue → `depreciee`, motif « Demande
  retirée »).

### 2.6 Sujets admis par comité, catégorie du point

- `CategoriePoint` gagne `demande_budgetaire` (décision qui porte le bloc) ; les portes restent `porte_a`, `porte_b`.
- Règle `sujetsAdmis(typeInstance)` (domaine, pure) : `comite_investissement` = demandes budgétaires et portes A et B ; `revue_architecture` =
  avis d'architecture et ADR ; `comite_mep` : aucune décision (ses versions passent par UX-E16/E37). `inscrireDecision` refuse le reste
  (`sujet_non_admis`, 422). Le comité DSI garde le comportement d'aujourd'hui.

### 2.7 Lectures servies

| Requête | Route | Rend |
|---|---|---|
| `lireDemandesSeance(seance)` | `GET /instances/:id/demandes-budgetaires` | Lignes (décision, initiative et titre, nature, montant, exercice, statut, issue, accordé), total, **enveloppe restante par portefeuille concerné** (disponible de l'exercice, par nature), portes A/B inscrites (renvoi vers leur bloc), gestes `inscrire`, `retirer`, `rendre`, `reporter` |
| `lireDemandesAInscrire(seance)` | `GET /instances/:id/demandes-budgetaires/a-inscrire` | Demandes `soumises`, sans inscription ouverte, visibles de l'utilisateur, avec « soumise le » ; portes A/B inscriptibles |
| `lireDemandesInitiative(id)` | `GET /objets/:id/demandes-budgetaires` | Demandes de l'initiative (toutes), montant proposé pour l'exercice ouvert, geste `demander` |
| `apercuDemande(id, exercice)` | `GET /objets/:id/demandes-budgetaires/apercu?exercice=` | Budget actuel par nature, demandes en cours, refus éventuel |

Montants en euros entiers ; le front formate en k€. Le total et l'enveloppe restante sont **calculés par le serveur**.

### 2.8 Commandes

| Commande | Rôles | Refus principaux |
|---|---|---|
| `demanderBudget` (`id`, `exercice`, `sens`, `capex`, `opex`, `justification`, `empreinte`) | porteur de **son** initiative, architecte, décideur | `extension_inactive` (Budget), `etat_incompatible` (initiative close ou abandonnée), `exercice_clos`, `demande_deja_en_cours` (même initiative, même exercice, même motif, non rendue), `montant_nul`, `baisse_hors_budget`, `conflit_modification` |
| `demanderRallonge` (existe) | inchangé | devient un appel de la même fabrique, motif `rallonge` |
| `retirerDemande` (ex-`retirerRallonge`) | idem demandeur | `etat_incompatible` si rendue |
| `inscrireDecision` (existe) | architecte | + `sujet_non_admis` |
| `desinscrireDecision` (généralise `desinscrireAdr`) | architecte | `lien_decision_prise`, séance tenue ou close |
| `reporterPoint` (`revue`, `decision`, `motif`) | architecte, animateur de la séance | séance non tenue, point déjà réglé |
| `rendreDecision` (existe) | inchangé | + `accorde_non_attendu`, `accorde_hors_demande`, `baisse_hors_budget` |

## 3. Droits côté serveur

- Contrôle **dans chaque use case** (`autoriser` + garde fine), comme la rallonge : un porteur ne demande que pour **son** initiative
  (`roleArchitecteOuPorteurDeLaSienne`) ; un lecteur ne demande jamais (`SAUF_LECTEUR`). Q5 tranchée.
- **Lecture** : une demande n'apparaît que si l'utilisateur voit son initiative et que l'extension Budget est active (`objetVisible`, même règle que
  les décisions budgétaires) ; les montants sont des clés budget, masquées sans l'extension. Les listes « à inscrire » et de séance filtrent ligne
  par ligne ; un objet invisible n'est ni compté dans le total ni nommé.
- **Rendre** : rôle décideur ou architecte, ou animateur au nom du décideur en séance (règle UX-E29 inchangée). Le montant accordé est revalidé par
  le serveur, jamais lu du front.
- Tout refus est journalisé (utilisateur, use case, objet), sans montant.
- Le modèle (assistant, MCP) n'écrit jamais une demande ni un accord : il passe par ces commandes, avec les droits de l'utilisateur et sa
  confirmation, comme toute saisie.

## 4. Conversion des données

- Étape de migration **`demandes_budgetaires`** (fin d'`ETAPES_MIGRATION`), idempotente, à blanc possible : une décision qui porte `rallonge`
  reçoit `demande_budgetaire` avec `motif: rallonge`, l'exercice ouvert le jour de la demande (sinon `a_saisir`, `exercice`), la situation
  recopiée, `accorde` = le montant de l'option O1 si la décision est acceptée avec O1, sinon nul ; la clé `rallonge` est retirée ; l'effet
  `rallonge` des options devient `accorder`. Journal par codes et ID seulement.
- **Lecture tolérante** (`format.ts`) : une version archivée ou un référentiel non migré se lit au modèle courant (même transformation en mémoire).
- Sous-enveloppes « Rallonge DEC-NNN » : inchangées (le champ `rallonge` de la sous-enveloppe garde son nom).
- Jeux fictifs : le jeu de la maquette (`jeu.json`) et les seeds de démo reçoivent 5 demandes `exercice` et 1 rallonge (reprises des lignes
  simulées : INI-004 CAPEX 420 k€ et OPEX 80 k€, INI-006 250 k€, INI-001 310 k€ et 60 k€, rallonge INI-006 45 k€), dont 3 inscrites au comité
  du 19/01/2027. Données fictives seulement.
- Le fichier `utils/simule-demandes-budgetaires.ts` est supprimé à l'étape D5.

## 5. Découpage en étapes (Sonnet, un serveur à la fois, tests ciblés)

| Étape | Contenu | Tests ciblés |
|---|---|---|
| D1 Domaine | `DemandeBudgetaire`, `MotifDemande`, sens, effets `accorder` et `accorder_partiel`, `natureDemande`, `sujetsAdmis`, catégorie `demande_budgetaire`, contrôles de l'accordé | `packages/domaine/tests/demandes-budgetaires.test.ts` |
| D2 Conversion | Étape `demandes_budgetaires`, lecture tolérante, jeu de la maquette et seeds | tests de migration et de format (fichiers) |
| D3 Commandes | `demanderBudget` (et `demanderRallonge` dessus), `retirerDemande`, `desinscrireDecision`, `reporterPoint`, `inscrireDecision` (sujets), `rendreDecision` (accordé, effets § 2.4), permissions | un test par commande, adaptateurs en mémoire ; rallonge existante rejouée |
| D4 Lectures et routes | Les quatre lectures, routes, clients d'API front, test de concordance maquette | tests des requêtes, des routes, concordance |
| D5 Front et relecture | `SeanceInvestissement` sur le serveur (simulé retiré), « Inscrire un sujet », panneau « Rendre » avec montant accordé, « Demander un budget » sur la fiche (onglet Budget) et depuis l'exercice ; relecture Opus (droits, calculs serveur, accessibilité) ; captures JPEG | tests des composants touchés, captures |

Suite complète seulement à la remontée vers `develop-cadre`, par lots.

## 6. Questions au porteur (une à la fois)

1. **Q1 Effet d'une demande accordée.** TRANCHÉE (17 déc., porteur) : l'accord augmente ou baisse automatiquement le budget de l'initiative,
   c'est tout. Ni retenue, ni statut, ni arbitrage (§ 2.4).
2. **Q2 Une nature par demande ?** TRANCHÉE (17 déc., porteur) : les deux dans une demande, une part CAPEX et une part OPEX (l'une peut
   valoir zéro), affichée « CAPEX », « OPEX » ou « CAPEX + OPEX ». Écart assumé avec les lignes du PNG.
3. **Q3 Identifiant.** TRANCHÉE (17 déc., porteur) : `DEC-NNN` (une demande est une décision du registre), au lieu de `DB-NNN` du PNG.
4. **Q4 Reportée.** TRANCHÉE (17 déc., porteur) : la demande revient dans « à inscrire », sans séance choisie d'office.
5. **Q5 Qui demande.** TRANCHÉE (17 déc., porteur) : le porteur pour son initiative, l'architecte et le décideur (comme la rallonge) ; le lecteur jamais.

**LLD close le 17 décembre 2026** (cinq questions tranchées). Développement D1 à D5 sur feu vert du coordinateur.

## 7. Hors périmètre

- Le volet budget des portes A et B (UX-E21, UX-E35) ne change pas : une porte reste un sujet à part entière du comité.
- Le comité de portefeuille, encore instance par défaut de `arbitrage` dans le code, est à retirer dans un autre lot (décision du 17 décembre).
- Aucune notification nouvelle.
