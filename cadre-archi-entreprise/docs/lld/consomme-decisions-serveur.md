# LLD — Serveur du consommé, de la décision unique, de la porte B et du rattachement (UX-E36)

**Base** : branche `lot/corrections-15dec` (e5410fc7, PR 241 vers `develop-cadre`, pas encore versée) · **Maquettes** : consommé et dépassements (`143f31f9` → `e2bb4cac`, PNG du dossier projet `consomme-depassement/`), fiche décision unique (`99b05cf7` → `112b979b`), porte B explicite (`5985ec96`, `d094106c`, `8a7d7fd8`) · **Date** : 15 décembre 2026.

Pas d'ADR projet : les choix sont notés ici et dans `backlog/ux/UX-E36-consomme-decisions-serveur/EPIC.md`. Données : tous les noms et montants sont fictifs.

**Suite de** `docs/lld/geste-decision-serveur.md` (UX-E29 : `rendreDecision`, effets structurés, lectures du geste) et `docs/lld/parcours-portes-serveur.md` (UX-E35 : dossier de porte, `rouvrirPorte`, `proposerScenariosDossier`). Rien de ces deux LLD n'est refait ici.

## 0. En bref

- **Quatre morceaux** encore simulés dans la maquette : (A) le consommé trimestriel et les dépassements ; (B) le formulaire de décision unique (ADR et arbitrage) ; (C) la liste de contrôle explicite de la porte B ; (D) le rattachement d'une décision existante à une revue de porte.
- **Règles du porteur reprises telles quelles** :
  - un dépassement sur un trimestre **s'ajoute** à l'atterrissage (100 sur 4 trimestres, 25 par trimestre, un trimestre à 40 : atterrissage 115) ; il n'est jamais absorbé tout seul par les trimestres restants ; la sous-consommation est symétrique ; toute redistribution est un geste de la personne ;
  - le consommé est saisi à la main en V1 (import GTA plus tard, même commande) ;
  - deux sorties d'un dépassement : **« Étaler sur les trimestres restants »** (ne touche que les trimestres sans relevé, à total constant), ou **une rallonge** demandée au comité, justifiée ;
  - le formulaire unique vaut pour l'ADR et l'arbitrage ; les portes A et B gardent leur parcours (arbitrer entre des scénarios) ; les critères sont libres et s'ajoutent aux lignes calculées par Cadre ; une option se retire, jamais sous deux options ; une décision se modifie tant qu'elle n'est pas rendue, plus du tout ensuite (seul « Rouvrir ») ;
  - porte B : documents de gouvernance cochés dès que leur lien existe, Design Authority cochée une fois l'avis rendu (rouge si sa séance tombe après le comité), macro chiffrage coché quand un montant et une durée sont saisis.
- **Constat** : le morceau C est **déjà presque entièrement réel** (commit `5985ec96`, `attendusDeriveRevue`) ; il manque le formulaire conformité. Les morceaux A, B (critères, deux options, figée, rouvrir) et D sont à écrire.
- **Le code calcule et écrit, l'assistant propose** : l'atterrissage, la proposition « Étaler », sont calculés par le serveur ; les critères tirés d'un PPTX ne sont écrits qu'après un clic.
- **Conversion** : aucun champ existant ne change de sens ; les champs nouveaux sont vides par défaut et omis du fichier tant qu'ils sont vides. Rien à convertir.
- **Découpage** : 7 étapes (§ 7). Cinq questions au porteur (§ 8), toutes tranchées le 15 décembre : **LLD close**.

## 1. Inventaire de ce que la maquette simule

| # | Simulé (front, maquette) | Fichier | Ce qui manque au serveur | Remplacé par |
| --- | --- | --- | --- | --- |
| A1 | Consommé réel par trimestre, gardé en mémoire du navigateur | `composables/useConsommeSimule.ts`, `planning-budget/ConsommeAtterrissage.vue` | Relevé stocké sur l'initiative, tracé (qui, quand) | `releverConsomme` (§ 4.1) |
| A2 | Calculs d'atterrissage, d'écart par trimestre, d'état clos / en cours / à venir | `utils/fiches/atterrissage.ts` | Fonctions pures du domaine, servies par la lecture | `atterrissage.ts` du domaine (§ 2.1), lecture § 4.6 |
| A3 | Prévu = build phasé, budget = somme du phasage (calculé côté front) | `OngletPlanningBudget.vue` (`trimestresConsomme`, `budgetConsomme`) | Budget de référence et prévu servis par le serveur | § 2.1 |
| A4 | Modulation des trimestres restants et « Étaler » | `FenetreModulation.vue` | Modulation stockée, proposition « Étaler » calculée | `modulerTrimestres` (§ 4.2), `etaler` (§ 2.2) |
| A5 | Rallonge DEC-0xx inventée (numéro pris après le plus grand du jeu), absente de la liste des décisions ; « Accorder » / « Refuser » de maquette | `FenetreRallonge.vue`, `ConsommeAtterrissage.vue` | Vraie décision proposée au comité, rendue par le décideur, qui relève le budget | `demanderRallonge` (§ 4.3), effet `rallonge` de `rendreDecision` (§ 4.4) |
| A6 | Pastille « Dépassement projeté +N k€ » de l'en-tête de fiche | non codée | Écart servi | `atterrissage.ecart` (§ 4.6) |
| B1 | Critères ajoutés (« + Ajouter un critère ») gardés dans le composant | `decision/OptionsCoteACote.vue` (`criteres`) | Critères stockés, une valeur par option | `definirCriteresDecision` (§ 4.7) |
| B2 | Lignes « Cadre » de l'ADR (règles, technologies, applications, réversibilité) : valeurs d'exemple par rang d'option | `OptionsCoteACote.vue` (`valeurAdr`), `geste_decision.json` (`valeur_adr`) | **Rien** (Q3 : pas de lignes Cadre pour un ADR) | lignes retirées du front (§ 2.5) |
| B3 | Suites d'un ADR : « ajoute la technologie retenue avec sa position » et « lie la décision à ses règles et applications » (seule la 1re ligne est réelle) | `decision/RendreDecision.vue` (`adr_simule`) | **Rien** (Q3) | lignes simulées retirées de l'écran (§ 4.8) |
| B4 | Initialiser un ADR ou un arbitrage depuis un PPTX ou un échange | `decision/InitialiserDecision.vue` | Proposition d'options et de critères (n'écrit rien) | `proposerScenariosDossier` élargi (§ 4.10) |
| B5 | « Au moins deux options » tenu par l'écran (✕ caché sous deux) | `OptionsCoteACote.vue` (`retirable`) | Règle serveur | § 2.6 |
| B6 | Décision figée seulement si acceptée ou rejetée | `domaine/options-decision.ts` (`decisionFigee`) | Figée aussi remplacée et dépréciée ; toutes les écritures vérifiées | § 2.6 |
| B7 | « Rouvrir » un ADR ou un arbitrage | — (seules les portes ont `rouvrirPorte`) | Nouvelle décision qui remplace l'ancienne | `rouvrirDecision` (§ 4.11) |
| C1 | Ligne « Formulaire conformité » du recueil de la porte B | `validation/RecueilPorte.vue` (`DOCUMENT_DE` sans `conformite`) | Attendu dérivé `conformite` | § 2.7 |
| C2 | Documents cochés dès que le lien existe, Design Authority cochée à l'avis rendu, rouge si sa séance est après le comité, macro chiffrage montant + durée | `RecueilPorte.vue` | **Rien** : déjà calculé par `attendusDeriveRevue` et `avisPrealable.position` | — |
| D1 | Portes du jeu sans revue (DEC-028, 031, 035, 037) : fiche générique ; aucune commande ne relie une décision existante à une revue | `maquette/src/scenario-initiatives.ts` (contournement par deux nouvelles portes) | Rattacher une porte non rendue à une revue ouverte | `rattacherDecisionRevue` (§ 4.12) |

## 2. Modèle cible

### 2.1 Consommé et atterrissage (morceau A)

**Budget de référence** de l'atterrissage = coût total alloué du build (`coutTotalAlloue`, accompagnement compris ; le run est hors du consommé en V1). **Prévu d'un trimestre** = la ligne du phasage courant (`phasage` ou `phasageRevu` après une revue du reste à faire), avec les rallonges posées sur leurs trimestres (§ 2.4). La somme des prévus vaut le budget de référence.

Champs nouveaux de l'initiative (clés Budget, ajoutées à `CLES_BUDGET_INITIATIVE`, omises du fichier tant que vides, masquées sans l'extension Budget) :

```ts
/** Relevé du consommé réel d'un trimestre (un relevé remplace le précédent du même trimestre). */
ReleveConsomme = { trimestre: Trimestre, euros: MontantEuros, jours: number | null, source: 'saisie' | 'import', le: DateIso, par: Personne }
consomme: ReleveConsomme[]            // 80 au plus, trié, un par trimestre
/** Prévu modulé d'un trimestre sans relevé (« Étaler » ou saisie à la main). */
modulation: { trimestre: Trimestre, montant: MontantEuros }[]   // 40 au plus
```

Fonctions pures du domaine (`domaine/src/atterrissage.ts`, reprises de `front/app/utils/fiches/atterrissage.ts`, qui sera supprimé) :

- `prevuEffectif(t) = modulation ?? prevu` ;
- `atterrissage = Σ consommé des trimestres relevés + Σ prévu effectif des trimestres sans relevé` ; `ecart = atterrissage − budget` (positif : dépassement projeté ; négatif : marge) ;
- `ecartTrimestre = consommé − prévu effectif` (nul sans relevé) ;
- état d'un trimestre : `clos` (relevé), `en_cours` (premier sans relevé), `a_venir` ;
- trimestres servis = trimestres du phasage dont le prévu est non nul, plus tout trimestre portant un relevé (un trimestre consommé après la fin prévue apparaît et s'ajoute).

Exemple de la règle : budget 100, 4 × 25 ; relevé 40 au T1 → atterrissage 40 + 25 + 25 + 25 = **115**, écart **+15**. Rien n'est réparti tout seul.

### 2.2 « Étaler sur les trimestres restants »

Calcul pur `etaler(trimestres, budget)` : l'écart courant est réparti **à parts égales** sur les trimestres sans relevé, en partant de leur prévu effectif (+15 sur 3 trimestres : 25 → 20 chacun). Arrondi à l'euro, le reste sur le dernier trimestre. Aucun trimestre sous 0 : ce qui ne peut pas être retiré est rendu comme `nonAbsorbe` (l'écran le dit, la rallonge reste possible). Marge (écart négatif) : même calcul, les trimestres restants montent. Trimestres relevés jamais touchés.

« Étaler » n'est qu'une **proposition** : le projet peut en changer **la durée et la répartition** (précision du porteur, 15 décembre 21h47). La proposition est **servie par la lecture** pour la durée prévue ; l'écran peut la redemander sur une autre durée (`etaler(trimestres, budget, { jusqua })`, `jusqua` = dernier trimestre voulu, plus tôt ou plus tard que la fin prévue). L'écrire reste un geste (`modulerTrimestres` avec les valeurs proposées, modifiables une à une avant l'envoi). Le serveur n'impose pas le total constant : une modulation à la main qui laisse un écart est acceptée et l'écart reste affiché (« Il reste 2 k€ »).

Durée : allonger = moduler des trimestres **après** la fin prévue (ils deviennent servis, 8 de plus au plus) ; raccourcir = mettre à 0 les derniers trimestres restants. La **fin projetée** (dernier trimestre servi non nul) est lue avec l'atterrissage ; les dates du calendrier de l'initiative ne bougent pas toutes seules (elles se modifient à leur seul endroit), l'écran signale l'écart « Fin projetée T3 2027, fin prévue T1 2027 ».

La modulation ne change **que l'atterrissage** de l'initiative, pas le phasage de l'exercice budgétaire (Q5 tranchée le 15 décembre).

### 2.3 Rallonge : une vraie décision

`demanderRallonge` crée une décision **`arbitrage`** proposée (`soumise`) au **comité d'investissement** (`typeInstance: 'comite_investissement'`), décideur à désigner, liée à l'initiative (`decide_pour`, non bloquant). Champ nouveau de la décision (clé Budget, ajouté à `CLES_BUDGET_DECISION`) :

```ts
DemandeRallonge = {
  initiative: IniId, montant: MontantEuros, capex: MontantEuros, opex: MontantEuros,   // capex + opex = montant
  justification: string (1..2000),
  /** Situation figée à la demande, pour la séance (le budget et l'atterrissage bougent ensuite). */
  budget: MontantEuros, atterrissage: MontantEuros, ecart: number,
  demandeLe: DateIso, demandePar: Personne,
}
rallonge: DemandeRallonge | null
```

Options **calculées par le code** à la création (origine `calcul`) : `O1` « Accorder la rallonge de N k€ » (effet `rallonge`), `O2` « Refuser : moduler les trimestres restants » (effet `libre`). Elles restent modifiables tant que la décision n'est pas rendue (montant de O1 compris, jamais au-dessus de la demande). Une seule rallonge ouverte par initiative (`rallonge_deja_demandee`). Le numéro est le prochain identifiant de décision du dépôt (plus d'invention côté front). La décision apparaît dans la liste des décisions et à l'ordre du jour du comité comme toute décision.

### 2.4 Rallonge accordée — Q1

`CodeEffetOption` gagne `rallonge` (`EffetOption.montant`, `capex`, `opex` ; initiative requise). Au rendu de `O1`, **tranché** (Q1, porteur : « on augmente l'enveloppe ») : la rallonge relève le budget retenu de l'initiative :

1. une sous-enveloppe « Rallonge DEC-NNN » est ajoutée **par nature** (CAPEX, OPEX ; source `interne`), marquée `rallonge: DecisionId` ; le coût demandé monte du montant ;
2. si un coût alloué est posé, il monte du même montant par la **règle d'ajustement** (RG-AJU-01, jamais en dehors) ;
3. **le trimestre en dépassement est figé** (porteur, 15 décembre) : la rallonge ne réécrit ni son consommé ni son prévu. Elle est rattachée aux trimestres relevés qui l'ont causée (`couvre`, rangé dans la sous-enveloppe), et **le prévu des trimestres restants ne bouge pas** : le phasage linéaire porte sur l'enveloppe hors rallonges, la rallonge n'est jamais ré-étalée. **Règle générale (porteur) : le montant engagé d'un trimestre reste figé, sauf si une personne le change à la main** (modulation, § 2.2) ; aucune écriture automatique, rallonge comprise, ne le déplace.

Sans le point 3, relever l'enveloppe de 100 à 115 ré-étalerait linéairement (28,75 par trimestre) et l'atterrissage passerait à 126,25 : le dépassement serait compté deux fois. Avec lui : T1 figé à 40 (consommé), restants à 25 ; atterrissage 40 + 75 = 115 = enveloppe 115, écart 0. Dans l'exercice, le trimestre clos se lit à son consommé.

`O2` (refus) n'écrit rien sur l'initiative ; la décision est rendue `acceptee` avec l'option `O2` (le comité a tranché). L'écran propose alors « Étaler ». Une rallonge non rendue se **retire** : la décision passe `depreciee`, motif « Demande retirée » (seul cas d'une décision soumise qui passe dépréciée, réservé aux rallonges).

**Correction du porteur (15 décembre, 22 h 52) : le module fonctionne sans exercice budgétaire.** Sans exercice ouvert, la rallonge accordée augmente directement l'enveloppe de l'initiative (`coutTotalAlloue`), sans ajustement ni refus. Avec un exercice (le plus récent ouvert), l'ajustement RG-AJU-01 s'applique comme prévu. Le relevé, la modulation et l'atterrissage ne dépendent d'aucun exercice : sans exercice, le budget est le coût de l'initiative, le phasage est linéaire dès le démarrage et le taux d'accompagnement est nul. La lecture `GET /budget/initiatives/:id/landing` (`lireAtterrissageInitiative`) sert l'atterrissage dans les deux cas.

**Écart connu (développement C3)** : le phasage hors rallonges n'est appliqué qu'à la lecture de l'atterrissage (`situationDe`). Les vues de l'exercice (grille, Roadmap) lisent toujours le phasage de l'enveloppe relevée (115 réparti linéairement) ; la sous-enveloppe de rallonge porte `couvre` (trimestres relevés en dépassement) pour une suite éventuelle.

### 2.5 ADR : pas de lignes « Cadre » — Q3 tranchée

**Tranché (15 décembre)** : un ADR n'a **que des critères libres** (§ 2.6), saisis ou repris d'un PPTX, plus la ligne existante « Ce qu'on accepte ». Cadre ne calcule aucune ligne pour ses options : pas de champ `effetAdr`, pas de lignes Technologies, Applications, Règles ni Réversibilité. Conséquences :

- les valeurs d'exemple de la maquette (`valeurAdr`, `valeur_adr`, `valeurs_adr_simulees`) et les quatre lignes « Cadre » de l'ADR sont **retirées** du front ;
- au rendu d'un ADR, Cadre n'applique que ce qu'il fait déjà (statut « Acceptée », date) ; les lignes simulées « ajoute la technologie retenue » et « lie la décision à ses règles et applications » sont retirées de l'écran (les liens `agit_sur`, `modifie`, `accepte` restent posés à la main, comme aujourd'hui).

### 2.6 Critères libres, deux options, décision figée (morceau B)

Champ nouveau de la décision (`adr` et `arbitrage` ; refusé sur les autres types) :

```ts
CritereDecision = {
  id: CritereId,                        // C1, C2… jamais réutilisé (compteurCriteres)
  libelle: string (1..80),
  origine: 'personne' | 'assistant' | 'document',
  valeurs: Record<OptionId, string (0..200)>,   // une valeur par option, vide = « À renseigner »
}
criteres: CritereDecision[]   // 12 au plus
compteurCriteres: number
```

Les critères s'affichent **sous** les lignes calculées d'un arbitrage ; un ADR n'a que ses critères (Q3). Retirer une option retire ses valeurs.

**Deux options au moins** (`adr`, `arbitrage`) : libre en brouillon ; « Proposer » (`soumettreDecision`) et `rendreDecision` refusent sous deux options (`options_insuffisantes`) ; une fois proposée, `definirOptionsDecision` refuse de descendre sous deux. Les portes gardent leur règle (au moins un scénario, UX-E35 Q1).

**Figée** : `decisionFigee` devient vrai pour `acceptee`, `rejetee`, `remplacee` et `depreciee`. Toute écriture sur la décision (options, critères, document, dossier, champs du formulaire : titre, contexte, décideur, portefeuille, instance) le vérifie et refuse `decision_figee`. Une décision rendue ne change plus que par « Rouvrir » (§ 4.11) ; ses tâches et sa trace continuent de vivre (inchangé).

### 2.7 Porte B explicite (morceau C)

Déjà réel (`revues-attendus.ts`, `revues-vue.ts`) : HLD, formulaire sécurité, note de cadrage cochés dès que le lien existe ; `avis_da` coché à l'avis rendu ; `avisPrealable.position = 'apres'` quand la séance de la Design Authority tombe après le comité (ligne en rouge) ; `macro_chiffrage` fourni quand un coût **et** une durée sont saisis, partiel si un seul.

À ajouter : l'attendu dérivé **`conformite`** (« Formulaire conformité »), fourni dès que `documentsGouvernance.conformite` existe, dans `ATTENDUS_DERIVES.b`, dans le paramétrage par défaut de la porte B et dans les seeds. Un client dont le paramétrage n'a pas le code ne le voit pas (aucune conversion). Le dossier de porte (UX-E35 § 2.2) le compte comme toute pièce attendue.

### 2.8 Rattachement d'une décision existante (morceau D) — Q4 tranchée

Rien de neuf dans le modèle : le lien `franchit { revue, issue: null }` est posé par une commande nouvelle sur une décision `porte` existante. Règles (Q4 tranchée le 15 décembre : portes non rendues seulement) :

- seulement une porte **non rendue** (`brouillon` ou `soumise`) sans lien `franchit` ;
- la revue appartient à l'initiative de la décision (lien `decide_pour` ou `franchit` vers elle ; à défaut, l'initiative de la revue est posée) et n'est pas tranchée ;
- aucune autre décision ouverte pour la revue (`decision_deja_proposee`, même règle que `proposerDecisionRevue`) ;
- une porte sans scénario reçoit `O1` = la demande lue sur la revue (RG-REV-33), comme à la proposition ;
- une porte **rendue** sans revue reste une décision d'historique, en fiche générique (Q4) ;
- pour ne plus créer d'orphelines : `creerDecision` avec `typeDecision: 'porte'` est refusé (`porte_sans_revue`) ; on passe par « Ouvrir un dossier de décision » de la revue (`proposerDecisionRevue`).

## 3. Droits vérifiés par le serveur

| Geste | Qui | Contrôle en plus |
| --- | --- | --- |
| Relever le consommé, moduler, demander ou retirer une rallonge | l'architecte (et le décideur pour la rallonge), ou le porteur / créateur de l'initiative à tout statut non final (`roleArchitecteOuPorteurDeLaSienne`) ; retirer une rallonge suit la même règle sur l'initiative de la décision | Initiative ni abandonnée ni close ; extension Budget active ; trimestre relevé ≤ trimestre courant |
| Rendre une rallonge | décideur ; l'animateur en séance (UX-E29 Q2) | Comme toute décision ; ajustement refusé = rendu refusé, rien d'écrit |
| Critères, options | qui peut définir les options (inchangé) | Décision non figée |
| Proposer options et critères depuis un PPTX ou un échange | idem | N'écrit rien ; le fichier est une donnée non fiable, délimitée par l'adaptateur |
| Rouvrir un ADR ou un arbitrage | architecte et décideur | Décision rendue `acceptee` ; motif obligatoire ; aucune réouverture déjà ouverte |
| Rattacher une porte à une revue | architecte ; un autre rôle seulement si la porte est déjà liée (`franchit` / `decide_pour`) à l'initiative de la revue | § 2.8 |
| Définir les critères | architecte seulement, ADR et arbitrage, 12 critères au plus | Décision non figée ; options d'une rallonge figées (`options_de_rallonge_figees`, `effet_rallonge_reserve`) ; une rallonge n'est pas réouvrable (`rallonge_non_reouvrable`) |

**Périmètre des lectures** (`perimetreBudgetDe`) : architecte et décideur voient tout ; un porteur voit les initiatives qu'il porte ou a créées et celles de ses portefeuilles déclarés ; un lecteur voit tout, ou seulement les sponsors de ses directions déclarées. `lireAtterrissageInitiative` répond `objet_introuvable` hors périmètre et `lireSuiviConsomme` filtre les initiatives. Sans l'extension Budget (`retirerBudget`), rien n'est servi.

## 4. Commandes et lectures

### 4.1 `releverConsomme` (nouvelle)

Entrée `{ initiative, trimestre, euros: number | null, jours?: number | null }`. `euros` nul retire le relevé (correction). Un relevé remplace celui du même trimestre ; la modulation de ce trimestre tombe (un trimestre relevé n'est plus modulable). Refus : `trimestre_futur` (après le trimestre courant), `trimestre_avant_debut`, montant négatif ou au-delà du plafond. Historique : relevé, auteur, date. L'import GTA (plus tard) passera par la même commande avec `source: 'import'`.

### 4.2 `modulerTrimestres` (nouvelle)

Entrée `{ initiative, trimestres: { trimestre, montant: number | null }[] }` ; `null` remet le prévu d'origine. Refus : `trimestre_releve`, trimestre passé ou au-delà de 8 trimestres après la fin prévue (`hors_duree`), montant négatif. Un trimestre après la fin prévue devient servi (durée allongée) ; un 0 sur les derniers la raccourcit. N'écrit que l'initiative (aucun effet sur l'exercice, Q5).

### 4.3 `demanderRallonge` / `retirerRallonge` (nouvelles)

`demanderRallonge { initiative, montant, capex, justification }` (`opex = montant − capex`) : refus `rallonge_deja_demandee`, `sans_depassement` (écart projeté ≤ 0), justification vide, montant ≤ 0. Crée la décision du § 2.3 en une écriture (décision + lien). `retirerRallonge { decision, motif? }` : soumise → `depreciee`.

### 4.4 `rendreDecision` : effet `rallonge`

`appliquerOption` reçoit l'effet `rallonge` : lignes d'application « Budget retenu 687 → 758 k€ », « Sous-enveloppe Rallonge DEC-NNN (CAPEX 71 k€) » ; clé automatique décochable `releve_budget` (décochée : la décision est rendue, une tâche « Relever le budget » est posée, comme les autres lignes décochées). Cellules de la comparaison : ligne `budget` (« +71 k€ · 758 k€ ») et `portefeuille` (reste ou dépassement du portefeuille, calcul existant).

### 4.5 Exercice budgétaire — Q2 tranchée

**Tranché (15 décembre)** : l'étape « Clôture et suivi » affiche, par portefeuille, la **somme des dépassements et marges projetés** de ses initiatives (atterrissage − budget), en signal seulement, sans toucher aux enveloppes ni à l'arbitrage. Lecture servie par `synthese-campagnes` (une ligne de plus).

### 4.6 Lecture `GET /budget/initiatives/:id/montants` : `complements.atterrissage`

```ts
{
  budget, consomme, atterrissage, ecart, releves, restants,
  trimestres: { trimestre, prevu, module, consomme, ecart, etat: 'clos' | 'en_cours' | 'a_venir' }[],
  dernierReleve: { trimestre, euros, le, par } | null,
  etaler: { proposition: Record<Trimestre, number>, nonAbsorbe: number } | null,   // null sans écart ; durée prévue (autre durée : ?etalerJusqua=T3-2027)
  finProjetee: Trimestre | null,                                                   // dernier trimestre servi non nul
  rallonge: { decision, statut, montant, capex, opex, justification, demandeLe, demandePar, budgetSiAccordee, ecartSiAccordee } | null,
  gestes: { relever, moduler, demanderRallonge, retirerRallonge },  // permis + raison, comme les autres gestes
  // Servis pour que le front n'additionne ni ne compare rien :
  jusquaPossibles: Trimestre[],        // choix « jusqu'à » d'Étaler : fin prévue + 8 trimestres au plus
  empreinte: string,                   // empreinte de l'initiative, reprise par les commandes (conflit si elle a bougé)
  enDepassement: boolean, totalPrevu: number, restantProjete: number,
  noms?: Record<string, { nom, direction }>   // auteurs du relevé et de la rallonge (annuaire)
}
```

La pastille « Dépassement projeté +N k€ » de l'en-tête lit `ecart`.

### 4.7 `definirCriteresDecision` (nouvelle)

Remplace la liste entière (comme `definirOptionsDecision`) : `{ id, criteres: { id?, libelle, valeurs }[] }`. Refus : `decision_figee`, type non admis, plus de 12, libellé vide ou en double (`critere_libelle_double`), valeur pour une option inconnue, valeur trop longue.

### 4.8 `rendreDecision` pour un ADR

Inchangé (Q3) : statut, date, trace. Aucune écriture sur les technologies ni les applications.

### 4.9 Lecture du geste (`GET /decisions/:id/geste`)

Sert `criteres` et `gestes: { definirCriteres, rouvrir, rattacher }`, chacun `{ permis, raison }` (`rattacher` porte aussi les `revues` proposées) : le front n'a aucun droit à recalculer (ADR et arbitrage). Pour un ADR, aucune ligne d'arbitrage (`calendrier`, `budget`…) ni ligne calculée ; seule « Ce qu'on accepte » reste.

### 4.10 `proposerScenariosDossier` élargi

Accepte une décision `adr` ou `arbitrage` (aujourd'hui : portes seulement). Sortie validée par schéma : options (titre, résumé) et **critères** (libellé, valeur par option, origine `document` ou `assistant`). N'écrit rien ; la personne retient par `definirOptionsDecision` puis `definirCriteresDecision`.

### 4.11 `rouvrirDecision` (nouvelle)

Pour `adr` et `arbitrage` rendus `acceptee` : crée une décision en brouillon (titre, décideur, instance, portefeuille, options, critères, effets repris ; option retenue vide), lien `remplace`, motif en trace. L'ancienne reste **en vigueur jusqu'au rendu de la nouvelle** (même règle que UX-E35 Q2), puis passe `remplacee`. Les écritures de l'ancienne ne sont pas défaites : la nouvelle écrit les siennes à son rendu. Les portes gardent `rouvrirPorte`.

### 4.12 `rattacherDecisionRevue` (nouvelle)

`{ decision, revue }` : règles du § 2.8. Lecture de la fiche décision : `gestes.rattacherRevue` et `revuesRattachables` (revues ouvertes de l'initiative sans décision ouverte), pour la fiche générique d'une porte sans revue.

## 5. L'assistant propose, le code écrit

Seul `proposerScenariosDossier` appelle l'assistant (§ 4.10). Le reste est du calcul pur : atterrissage, « Étaler », options de la rallonge. L'assistant ne reçoit que ce que l'appelant peut lire.

## 6. Conversion des données

Aucune. Champs nouveaux vides par défaut et omis du fichier : `consomme`, `modulation` (initiative) ; `rallonge`, `criteres`, `compteurCriteres` (décision) ; `rallonge` et `couvre` de sous-enveloppe. Seeds : attendu `conformite` ajouté à la porte B ; deux initiatives du jeu de la maquette reçoivent des relevés (dont INI-001 en dépassement) par un scénario qui joue les vraies commandes.

## 7. Découpage en étapes

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| C1 Domaine du consommé | `atterrissage.ts` (calcul, états, `etaler`), schémas `consomme` / `modulation`, rallonge sur ses trimestres dans le phasage | domaine : exemple 100 → 115, sous-consommation, arrondis, `nonAbsorbe`, phasage avec rallonge |
| C2 Relevés et modulation | `releverConsomme`, `modulerTrimestres`, lecture `atterrissage`, droits | application : relevé remplace, trimestre futur refusé, modulation d'un trimestre relevé refusée, budget masqué |
| C3 Rallonge | `demanderRallonge`, `retirerRallonge`, effet `rallonge` dans `rendreDecision`  | application : accordée (115, écart 0), refusée, retirée, ajustement refusé = rien d'écrit |
| B1 Décision unique | critères, deux options, `decisionFigee` élargie, `rouvrirDecision` | domaine + application : figée sur toutes les écritures, retrait sous deux refusé, réouverture |
| B2 Initialisation | `proposerScenariosDossier` élargi à l'ADR et à l'arbitrage (options et critères proposés) | adaptateur factice : sortie invalide, indisponible, critère retenu au clic |
| D1 Porte B et rattachement | attendu `conformite`, `rattacherDecisionRevue`, refus `porte_sans_revue`  | domaine + application : conformité, rattachement et refus |
| F Front et relecture | front branché (simulations et `useConsommeSimule` retirés), signal de l'exercice , scénario de maquette, captures ; relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | tests front des fichiers touchés, concordance avec les PNG |

Un seul travail serveur à la fois, étapes dans l'ordre ; branche poussée après chaque étape, sans PR (le coordinateur réunit).

## 8. Questions ouvertes pour le porteur

- **Q1 — Rallonge accordée : comment relève-t-elle le budget ?** **Tranchée (15 décembre, porteur : « on gère un budget, on augmente l'enveloppe »)** : la rallonge accordée augmente l'enveloppe de l'initiative (100 → 115) ; techniquement par une sous-enveloppe « Rallonge DEC-NNN » par nature et la règle d'ajustement ; le trimestre en dépassement est figé (jamais réécrit) et le prévu des trimestres restants ne bouge pas, donc l'atterrissage reste juste (115 pour 115) (§ 2.4).
- **Q2 — Afficher le dépassement projeté dans l'exercice budgétaire ?** **Tranchée (15 décembre)** : oui, en signal par portefeuille dans « Clôture et suivi », sans toucher aux enveloppes (§ 4.5).
- **Q3 — Lignes « Cadre » de l'ADR.** **Tranchée (15 décembre)** : aucune ligne calculée ; un ADR n'a que des critères libres (§ 2.5).
- **Q4 — Rattachement.** **Tranchée (15 décembre)** : seulement les portes non rendues ; une porte rendue sans revue reste en historique ; plus de création de porte sans revue (§ 2.8).
- **Q5 — « Étaler » change-t-il le phasage de l'exercice ?** **Tranchée (15 décembre)** : non, seulement l'atterrissage de l'initiative (§ 2.2). Précision 21h47 : « Étaler » est une proposition, le projet peut en modifier la durée et la répartition.

**Toutes les questions sont tranchées : LLD close, prête pour le développement (C1 à F), un serveur à la fois, sur feu vert du coordinateur.**
