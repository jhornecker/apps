# LLD — Addendum : onglets Planning et Budget de la fiche initiative, lot par lot (UX-E40)

**Version 1, 18 décembre 2026 ; questions Q1 à Q4 tranchées le jour même.** Addendum à `wizards-porteur-serveur.md` (v2, branche `claude/project-thread-akinqu`). **Base** : `lot/mobile-pwa`, plus ce que porte la branche de développement des wizards `claude/project-thread-tbtg0b` (W1 à W7, non versée), dont cet addendum tient compte.

**Fait foi** : la spec du porteur du 18 décembre 2026 « onglets Planning et Budget de la fiche initiative, lot par lot » (RG-LOT-01 à 04, RG-BUD-01 à 04, RG-CHG-01), puis la maquette validée `docs/maquettes/wizard-opportunite/planning-budget.html` (écran 6 du parcours ; copie dans les fichiers du projet, `wizards-porteur/maquettes/`). Origine : tests utilisateurs N4, H2, C7 et revue de `/fiches/INI-020?onglet=planning-budget`.

**Les wizards restent** (porteur, 18 déc. 15h03 : « la spec ne remplace pas les wizards, c'est en plus ; le wizard est une facilité, ça n'empêche pas la saisie dans les onglets »). Les onglets Planning et Budget et les wizards (création, porte A, porte B, « Je dépasse ») **écrivent les mêmes données par les mêmes commandes**. Un wizard est un raccourci, jamais un second modèle.

**Hors périmètre** : RG-TJM-01 (photo de TJM sur un exercice ouvert), en attente d'une autre proposition du porteur (point 3 de la spec). L'addendum ne change ni la pose ni le retrait de `tjmFige` ; il se contente d'afficher l'origine « photo de l'exercice » quand une photo existe.

Pas d'ADR projet. Données fictives seulement.

## 0. En bref

- **Toujours au moins un lot.** Le « lot implicite » disparaît du modèle : chaque initiative naît avec `L1 · Réalisation`, et la migration en crée un pour chaque initiative qui n'en a pas.
- **La période de l'initiative est l'étendue de ses lots actifs** (premier début, dernière fin). Plus de « durée = somme des lots », plus de reste à découper, plus de calendrier saisi à part. Une initiative dont les lots sont datés est datée et apparaît sur la frise.
- **Le build est le cumul des lots.** Chaque sous-enveloppe de build appartient à un lot (`SousEnveloppe.lot`). Un lot porte donc capex, opex, interne et externe ; le build n'est jamais saisi à part.
- **Borne de durée** (8 trimestres par défaut, **réglable au Paramétrage**) pour un lot comme pour l'étendue de l'initiative, vérifiée **à l'écriture** par les commandes. Le schéma de lecture reste à 40 : les données et fixtures existantes se lisent toujours (§ 6.3).
- **Répartition par trimestre** = somme des lots, chacun à parts égales sur ses trimestres ; modulable ; total exact à l'euro.
- **Une ligne d'état** Demandé → Retenu → Consommé → Atterrissage, servie ; « Retenu » vaut `null` (affiché « — ») hors campagne.
- **Charge par lot et par équipe** = budget interne du lot ÷ TJ résolu (équipe du lot, puis portefeuille, puis global), à 52,5 j par ETP et par trimestre ; origine du TJ servie ; alerte de charge cumulée de l'équipe, jamais un blocage.
- **Deux onglets** `?onglet=planning` et `?onglet=budget` ; `planning-budget` redirige vers `budget`.
- Trois lots de développement : **A** domaine, migration et seeds ; **B** lectures ; **C** front.

## 1. Ce que l'addendum change dans la LLD des wizards (v2)

| LLD wizards v2 | Devient |
| --- | --- |
| § 2.2 `LotInitiative.budget` = montant simple, nullable (codé sur `tbtg0b`) | Retiré. Le budget d'un lot = ses sous-enveloppes (`SousEnveloppe.lot`, § 3.3). Le champ n'a jamais été versé : aucune donnée à convertir hors fixtures de `tbtg0b` |
| § 2.2 build = Σ lots si tous budgétés, sinon build saisi (`origine: 'saisi'`, `lotsSansBudget`) | Build = Σ sous-enveloppes, toutes rattachées à un lot. `buildDeInitiative` ne garde que `origine: 'lots'` ; `lotsSansBudget` reste comme signal (un lot à 0 €) |
| § 2.2 `alignerBuildSurLots` | Inutile : il n'y a plus de build à aligner. Retiré |
| § 2.3 charge : `chargeJh` > budget du lot > part non couverte > 1 ETP ; sans lot, lot implicite | Avec l'extension Budget : budget interne du lot ÷ TJ (RG-CHG-01), `chargeJh` ignoré. Sans Budget : `chargeJh`, sinon 1 ETP (inchangé). Plus de lot implicite |
| § 4.2 `enregistrerLots` avec `avecLots: false` et `build` sans lot (C2) | `avecLots` et `build` retirés : « sans lots » = le seul lot par défaut, dont on saisit le budget. Le wizard de la porte B garde son étape « un seul budget » en écrivant le budget de L1 |
| § 4.2 calendrier saisi dans `enregistrerLots` | Retiré : le calendrier se déduit des lots (§ 3.2) |
| § 4.3, § 4.5 `chiffrerInitiative` porte A : build, démarrage, durée | Écrit le budget et les dates **du lot par défaut** (une initiative à la porte A n'a en pratique que L1) |
| § 2.4 `proposerPrevisions` | Gardée, simplifiée : plus de cas « lots sans budget, reste du build » (§ 3.5) |
| C3 (11h01) : sous-enveloppes = build, run à part | **Remplacé (Q1 tranchée le 18 déc. 15h36, « la 1re année uniquement »)** : le demandé = build + la **première année** de run (§ 3.5). Le run reste un champ de l'initiative, hors des lots ; les années suivantes ne sont jamais demandées |

Tout le reste de la LLD des wizards est inchangé (jours productifs uniques, aperçu de charge, attendus, directions, cadrage, « Je dépasse »).

## 2. Inventaire

### 2.1 Lot implicite (à retirer)

Le domaine traite « initiative sans lot » comme un cas particulier à sept endroits ; tous passent au cas général « une liste de lots non vide ».

| Où | Ce qui est fait aujourd'hui |
| --- | --- |
| `domaine/src/lots.ts` | `dureeDesLots` (somme des durées), `tailleApresChangementDeLots`, `resteADecouper`, `statutLotImplicite`, `statutInitialLot` (le premier lot « transforme » le lot implicite) |
| `domaine/src/lots-dates.ts` l. 31, 123 | `placementsDeInitiative` et la période : sans lot, une clé d'initiative et la durée de l'initiative |
| `domaine/src/equipes.ts` l. 151, 178 | `chargeDesEquipes` : un lot implicite à 1 ETP ou à la charge budgétaire (`tbtg0b` : `budget` de l'initiative) |
| `domaine/src/graphe-dependances.ts` l. 55-132 | genre de nœud `implicite`, cible d'une dépendance vers une initiative sans lot |
| `domaine/src/consolidation.ts` l. 51-104 | `implicite: boolean`, lot `id: null` |
| `domaine/src/calendrier-initiative.ts` | `calendrierDe` : début = `demarrage ?? dateSouhaitee`, durée saisie ; `lotsFinissentLe` signale des lots qui débordent sans jamais corriger (bug INI-022) |
| `application/src/requetes/lire-lots.ts` l. 130 | `reste: resteADecouper(...)` servi à l'écran |
| `application/src/commandes/lots.ts` l. 59 ; `commandes/budget-initiative.ts` l. 234 | `tailleApresChangementDeLots` appelé par `modifierLotsSousVerrou` et au rechiffrage |

Sur `tbtg0b`, `calendrierApresChangementDeLots` (`lots-dates.ts`) avance déjà le démarrage quand un lot démarre avant l'initiative, mais **en plus** de `tailleApresChangementDeLots` : la durée reste « au moins la somme des lots ». Il devient la seule règle (§ 3.2).

### 2.2 Calendrier, durée, budget, charge

| # | Constat | Où | Remplacé par |
| --- | --- | --- | --- |
| I1 | Ajouter des lots relève la durée à leur somme sans déplacer le démarrage ; INI-022 affiche « T3 2027, 10 trimestres » pour des lots de T4 2026 à T1 2029, reste « à dater » | `tailleApresChangementDeLots`, `calendrierDe` | `etendueDesLots` (§ 3.2) |
| I2 | Lot daté avant le démarrage accepté sans avertissement ; alerte `lot_avant_demarrage` déclarée (`front/app/utils/lots.ts`, `ALERTE_AVANT_DEMARRAGE`) mais affichée nulle part | front, `lots.ts` l. 168-182 | aperçu servi avant l'envoi (§ 4.3), puis avance dans la même écriture |
| I3 | `DureeTrimestres` va jusqu'à 40 ; `DUREE_MAX = 40` | `temps.ts` l. 33, `calendrier-initiative.ts` l. 12 | borne réglable (défaut 8) à l'écriture (§ 3.4) |
| I4 | Lots sans budget ; répartition par trimestre linéaire sur la durée | `budget-montants.ts`, `budget-lissage.ts` | sous-enveloppes par lot, répartition par lot (§ 3.3, 3.5) |
| I5 | « Consommé et atterrissage » annonce « le prévu est le budget retenu » et affiche le demandé, initiative non retenue | `ConsommeAtterrissage.vue`, `requetes/atterrissage.ts` | `etatBudget` (§ 3.6) |
| I6 | Charge interne = part de l'année ÷ TJ, au portefeuille, formule écrite nulle part | `budget-initiative.ts` l. 127, `ChargesInitiative.vue` | `chargeDesLots` (§ 3.7) |
| I7 | Trois constantes de jours (50, 60, 55) | `equipes.ts`, `PreparationPorte.vue`, `capacite.ts` | **déjà fait sur `tbtg0b`** : `joursProductifsTrimestre(exercice)`, défaut 210/an (`JOURS_PRODUCTIFS_ETP_AN_DEFAUT`). Rien à refaire, seulement à reprendre |
| I8 | `OrigineTjm` = `equipe | portefeuille | global` ; rien ne dit qu'une photo d'exercice est utilisée | `tjm.ts`, `tjm-exercice.ts` | champ `fige` servi à côté de l'origine (§ 3.7) |
| I9 | Un onglet `planning-budget` ; `planning` et `budget` redirigent vers lui | `utils/fiches/onglets.ts` l. 19-25, `OngletPlanningBudget.vue` et `planning-budget/*` | deux onglets (§ 5) |
| I10 | « Demander un budget » laisse croire que rien n'a été demandé | `DemandesBudget.vue` | « Je dépasse / je réduis » (wizard F17) |

**Déjà réel et gardé** : `definirCalendrier` (unique point d'écriture du calendrier), `ajouterLot`, `modifierLot`, `changerStatutLot`, `enregistrerLots` (`tbtg0b`), `modulerTrimestres`, `definirSousEnveloppes`, `definirRunInitiative`, relevés du consommé et atterrissage (UX-E36), demandes budgétaires (UX-E39), résolution du TJM (UX-E34), `chargeDesEquipes(…, joursTrimestre)` (`tbtg0b`).

## 3. Modèle cible

### 3.1 Lot par défaut (RG-LOT-01)

- `Initiative.lots` : **au moins un élément** à l'écriture (`z.array(LotInitiative).min(1)` dans le schéma d'écriture ; la lecture reste tolérante pour un fichier pas encore migré, § 6).
- `LotInitiative.parDefaut: boolean` (défaut faux, omis du fichier tant que faux) : vrai sur le lot créé avec l'initiative. Il sert à deux choses : la pastille « par défaut » de la maquette, et la règle de découpage ci-dessous. Un seul lot `parDefaut` par initiative (`deux_lots_par_defaut` sinon).
- Création (`creerInitiative`, wizard compris) : `L1`, titre `lot.titre_par_defaut` (« Réalisation », texte du fichier de langue écrit en clair dans le fichier), statut `statutInitialLot`, `parDefaut: true`, période = le calendrier saisi à la création (début et durée, 1 à 8), équipe = celle de l'initiative, sous-enveloppes saisies rattachées à `L1`. `compteurLots` passe à 1.
- **Découpage** (maquette : « le lot par défaut garde le reste du budget et de la période ») : quand on ajoute un lot avec un budget, **le même montant est retiré du lot par défaut**, nature et source comprises, dans la même écriture ; jamais sous 0 : au-delà, le build augmente et l'aperçu le dit avant l'envoi. Les dates du lot par défaut ne bougent pas d'elles-mêmes (Q4 tranchée le 18 déc. 15h40 : il cède le budget, pas ses trimestres). Le lot par défaut se renomme, s'abandonne ou se supprime comme les autres, à condition qu'il reste au moins un lot actif (`dernier_lot`).
- Les liens `depend_de` et `touche` de l'initiative restent sur l'initiative (une dépendance vers une initiative vise toujours son dernier lot, RG-DEP-02 : avec L1 systématique, le genre de nœud `implicite` disparaît et la règle « dernier lot » s'applique à toutes).

### 3.2 Période = étendue des lots (RG-LOT-02, 03)

Fonction pure `etendueDesLots(i): { debut, fin, duree } | null` (`lots-dates.ts`) : sur les placements des lots **non abandonnés** (`placementsDeInitiative`, « à la suite » compris), début = plus petit début, fin = plus grande fin, durée = fin − début + 1. `null` si aucun lot n'est placé.

- **Ancrage** : un lot sans démarrage propre se place « à la suite » du précédent, et le premier lot à partir de `Initiative.demarrage ?? dateSouhaitee`. Ces deux champs restent stockés **comme ancre** du premier lot non daté, plus comme période.
- **Écriture** : toute commande qui change les lots (`ajouterLot`, `modifierLot`, `changerStatutLot`, `supprimerLot`, `enregistrerLots`) appelle, dans `modifierLotsSousVerrou`, `calendrierDepuisLots` qui réécrit `demarrage` (si l'initiative était datée ou si tous ses lots ont un démarrage propre) et `dureeTrimestres` = durée de l'étendue, par la même fonction pure que `definirCalendrier` utilise. **Une seule écriture**, une ligne d'historique qui nomme le changement de démarrage (« démarrage avancé de T3 2027 à T1 2027 »).
- Retraits : `dureeDesLots`, `tailleApresChangementDeLots`, `resteADecouper`, `calendrierApresChangementDeLots` (absorbé), `lotsFinissentLe` (n'a plus de sens : la fin est celle des lots). Critère : une recherche de ces noms ne trouve rien hors des LLD.
- **Calendrier non saisissable** : `definirCalendrier` refuse une saisie directe (`calendrier_deduit_des_lots`) sauf pour le cas « initiative non datée, un seul lot sans démarrage propre » où dater l'initiative = dater L1 (la commande écrit alors le démarrage et la durée de L1). Les wizards (création, porte A) passent par là.
- **Datée** : une initiative dont au moins un lot actif a un démarrage propre est datée (`demarrage` non nul) ; elle n'est plus « à dater » et apparaît sur la frise de la Roadmap.
- **Avertissement avant l'envoi** (RG-LOT-03) : servi par l'aperçu § 4.3 : `{ code: 'lot_avant_demarrage', demarrageAvant, demarrageApres, etendueApres: { debut, fin, duree } }`. Le front l'affiche tel quel, avec le geste « Ajouter le lot et avancer le démarrage ». L'alerte `lot_avant_demarrage` des lots déjà enregistrés ne peut plus se produire (le démarrage a été avancé) : elle est retirée de `ALERTES_LOT` et de `front/app/utils/lots.ts`.

### 3.3 Budget du lot, build de l'initiative (RG-BUD-01)

- `SousEnveloppe.lot: LotIniId` (requis à l'écriture, toléré absent à la lecture avant migration). Une sous-enveloppe = un montant, une nature (capex, opex), une source (interne, externe), un libellé, **un lot**. Les rallonges accordées (`rallonge`) portent aussi le lot qu'elles abondent (« Je dépasse » choisit les lots concernés ; à défaut, le lot par défaut, sinon le dernier lot actif).
- **Budget du lot** (fonction pure `budgetDuLot(i, lot)`) : `{ capex, opex, total, externe, interne }`, somme de ses sous-enveloppes. Pas de champ stocké sur le lot.
- **Build** = Σ des budgets des lots non abandonnés (`buildDeInitiative`, `origine: 'lots'` seulement) ; **accompagnement** = taux × externe du build (15 % par défaut, RG-BUD-02 inchangé), affiché « dont accompagnement ». `coutTotalDemande` ne change pas de formule : Σ sous-enveloppes + accompagnement, toutes étant rattachées à des lots.
- Un lot **abandonné** : ses sous-enveloppes restent (historique, consommé déjà relevé) mais sortent du build. Lot supprimé (permis seulement à `a_planifier`) : ses sous-enveloppes passent au lot par défaut, sinon au dernier lot actif, dans la même écriture.
- `definirSousEnveloppes` (« Modifier les montants ») reçoit des lignes avec leur lot ; refus `lot_inconnu`, `lot_abandonne`. Il remplace toutes les lignes de build d'un coup (pas de ligne sans lot).
- Un seul lot : la lecture sert `unSeulLot: true` ; l'écran montre « L1 · Réalisation, capex 140 · opex 10, 150 k€ » sans tableau.
- Sans l'extension Budget : les sous-enveloppes ne sont ni lues ni rendues (règle de masquage actuelle).

### 3.4 Borne de durée, 8 trimestres par défaut (RG-LOT-04)

- **Borne réglable au Paramétrage** (porteur, 18 déc. 15h41 : « le nombre de trimestres pourrait être configurable ») : `parametrage/planning.yaml`, clé `duree_max_trimestres` (entier de 1 à 40, **8 par défaut** ; absent = 8 ; invalide = dernière valeur valide servie, `erreur` neutre, fichier jamais écrasé, règles de `parametrage/`). Lu par `GET /settings/planning` (tous les rôles), écrit par `definirDureeMaxTrimestres` (**admin**), `PUT /settings/planning`, champ dans l'écran Paramétrage. Fonction pure `dureeMaxDeSaisie(parametrage)` ; la valeur est servie aux formulaires (lot, création, wizards) pour leurs bornes.
- Toutes les **entrées de commande** (lots, calendrier, création, wizards, chat, MCP, import) vérifient la durée contre cette borne. Le schéma stocké `DureeTrimestres` reste à 40, plafond absolu : un fichier existant se relit. Baisser la borne ne touche aucune donnée : les initiatives au-delà prennent l'alerte ci-dessous.
- Refus lisibles : `duree_lot_max` (un lot au-delà de la borne) et `duree_initiative_max` (l'étendue des lots après l'écriture au-delà de la borne, avec `{ debut, fin, duree, max }` dans l'erreur). Textes dans le fichier de langue.
- Données existantes au-delà de la borne : aucun refus en lecture ; la lecture sert l'alerte `duree_hors_borne` (fiche, Roadmap) jusqu'à ce que quelqu'un redécoupe (Q3 tranchée le 18 déc. 15h40 : rien n'est coupé à la migration).

### 3.5 Run et répartition (RG-BUD-02, 03)

- **Run** porté par l'initiative (point 2 de la spec, tranché) : `RunInitiative` inchangé. Le début `livraison` devient explicitement **le trimestre qui suit la fin de l'étendue des lots** (`debutRun(i)`, servi).
- **Première année de run dans la demande** (Q1, 18 déc. 15h36) : `runDemande(i) = max(0, run.annuel)` (un run négatif, décommissionnement, ne réduit pas la demande ; il reste affiché à côté). `coutTotalDemande = Σ sous-enveloppes + accompagnement + runDemande`, une seule fonction lue partout (campagnes, atterrissage, coût × valeur, demandes UX-E39) ; nature OPEX pour la ventilation CAPEX/OPEX. Placement : la première année de run occupe les 4 trimestres qui suivent la fin des lots (`debutRun`), à parts égales ; la part qui tombe dans l'exercice compte dans la part de l'année, le reste dans le report. Les années suivantes restent du run existant des exercices suivants (passage d'exercice inchangé). Ce n'est pas une sous-enveloppe et ce n'est rattaché à aucun lot. Conséquence : le demandé de chaque initiative avec run augmente ; les seeds, `jeu.json` et les tests de montants qui attendaient le build seul sont à revoir dans le lot A.
- **Répartition proposée** (`proposerPrevisions`, `tbtg0b`) : chaque lot actif verse son budget (alloué au prorata si l'initiative est arbitrée, `facteurAlloue`) à parts égales sur ses trimestres ; la répartition de l'initiative est la somme ; arrondi à l'euro, reste sur le dernier trimestre de chaque lot, **total exact**. Servi par trimestre : `{ trimestre, lots: LotIniId[], prevu, consomme, ecart }`, plus le total par année civile.
- **Modulation** (« Moduler la répartition ») : la modulation saisie (`modulerTrimestres`, UX-E36) reste au niveau de l'initiative et l'emporte sur la proposition ; elle est **invalidée** (servie `modulationPerimee: true`, jamais effacée sans clic) quand l'étendue des lots change. Trimestre relevé non modulable (inchangé).

### 3.6 Ligne d'état du budget (RG-BUD-04)

Lecture `etatBudget(i)`, montants en euros, servis :

| Case | Valeur | Sous-texte servi |
| --- | --- | --- |
| Demandé | `coutTotalDemande` (build + 1re année de run) | état de la demande ; détail « build 150 + run 15 » servi |
| Retenu | `coutTotalAlloue` **si** l'initiative est retenue dans une campagne de l'exercice, sinon `null` | `null` → « pas encore dans une campagne » ; jamais le demandé à la place |
| Consommé | Σ relevés (UX-E36) | « aucun relevé » à 0 |
| Atterrissage | atterrissage UX-E36 (consommé + reste à faire) ; hors campagne, base = demandé, et le sous-texte le dit (« = demandé ») | écart à la base |

### 3.7 Charge par lot et par équipe (RG-CHG-01)

Fonction pure `chargeDesLots(i, ctx): ChargeLot[]`, avec l'extension Budget :

- budget interne du lot = Σ sous-enveloppes `interne` du lot + accompagnement de son externe (même règle que la charge interne actuelle), au prorata de l'alloué si l'initiative est arbitrée ;
- TJ = `resoudreTjm({ equipe: lot.equipe ?? initiative.equipe, portefeuille })` sur les niveaux de l'exercice de référence (`tjmDeLExercice`) → `{ valeur, origine: 'equipe' | 'portefeuille' | 'global', portefeuille: code | null, fige: boolean }` ; `fige` vrai si la photo de l'exercice est utilisée (libellé « photo de l'exercice ») ;
- jours = budget interne ÷ TJ ; par trimestre = jours ÷ durée du lot ; ETP = jours par trimestre ÷ `joursProductifsTrimestre(exercice)` (52,5 j par défaut) ;
- servi par lot : `{ lot, equipe, tj, jours, etp, trimestres, budgetInterne }` et la formule en clé de langue avec ses paramètres (aucun texte composé au serveur).

`chargeDesEquipes` lit la même fonction pour chaque lot (une seule charge, Roadmap capacitaire comprise) ; l'alerte de charge cumulée (`surcharge_equipe`, taux > 100 % sur un trimestre, tous projets, valeur agrégée sans nommer les autres initiatives) est servie sous le tableau. Jamais bloquante. Sans l'extension Budget : `chargeJh` du lot, sinon 1 ETP (inchangé).

## 4. Lectures et commandes

### 4.1 Lecture de la fiche : deux sorties

`GET /initiatives/:id` (fiche) ajoute, à côté de l'existant :

```ts
type EnteteInitiative = {                         // 4 tuiles
  build: { montant: number; lots: number }        // lots = 1 → « lot de réalisation »
  partAnnee: { exercice: ExerciceId; montant: number; report: number; anneeReport: number | null } | null
  run: { annuel: number; debut: Trimestre | null } | null
  periode: { debut: Trimestre; fin: Trimestre; duree: number } | null   // déduite des lots
}
type OngletPlanning = {
  calendrier: { debut: Trimestre | null; fin: Trimestre | null; duree: number | null; deduitDesLots: true }
  lots: { id: LotIniId; titre: string; parDefaut: boolean; statut: StatutLot; debut: Trimestre | null; fin: Trimestre | null; duree: number; equipe: EquipeServie | null; dependDe: CibleServie[]; budget: number | null }[]
  build: number | null
  frise: FriseInitiative                          // lecture existante de la Roadmap, limitée aux projets liés
  alertes: AlerteLot[]                            // duree_hors_borne, etc.
  gestes: { ajouterLot: boolean; ajouterDependance: boolean }
}
type OngletBudget = {
  etat: EtatBudget                                // § 3.6
  buildParLot: { lot: LotIniId; titre: string; capex: number; opex: number; total: number; externe: number }[]
  build: { capex: number; opex: number; total: number; externe: number; accompagnement: number; tauxAccompagnementPct: number }
  unSeulLot: boolean
  run: { annuel: number; debut: Trimestre | null; premiereAnnee: number } | null   // premiereAnnee = part dans la demande (Q1)
  repartition: { trimestres: RepartitionTrimestre[]; parAnnee: { annee: number; montant: number }[]; modulee: boolean; modulationPerimee: boolean }
  charge: { lots: ChargeLot[]; joursProductifsTrimestre: number; alertes: AlerteChargeEquipe[] } | null
  gestes: { jeDepasse: boolean; modifierMontants: boolean; moduler: boolean; saisirReleve: boolean }
}
```

Montants masqués sans le droit (règle actuelle) ; `OngletBudget` est `null` sans l'extension Budget.

### 4.2 Commandes

Aucune commande nouvelle d'écriture : `ajouterLot`, `modifierLot` (avec `budget` → **sous-enveloppes du lot**, `sousEnveloppes?: SousEnveloppeSaisie[]` à la place du montant simple de `tbtg0b`), `supprimerLot`, `changerStatutLot`, `enregistrerLots` (sans `avecLots`, `calendrier`, `build`), `definirSousEnveloppes` (lignes avec lot), `definirCalendrier` (§ 3.2), `modulerTrimestres`, `definirRunInitiative`. Toutes passent par `modifierLotsSousVerrou` ou `modifierInitiative` : garde, empreinte, une écriture, historique.

### 4.3 Aperçu d'un lot (avant l'envoi)

`POST /initiatives/:id/work-packages/preview` — même corps qu'`ajouterLot` / `modifierLot`, n'écrit rien. Rend `{ etendueAvant, etendueApres, avertissements: ('lot_avant_demarrage' | 'duree_initiative_max' | 'build_augmente')[] avec paramètres, lotParDefautApres: { budget } | null }`. Le formulaire du lot l'appelle à chaque changement de début, durée ou budget (anti-rebond 300 ms). Même droit que la lecture de l'initiative.

## 5. Front

- `ONGLETS_URL` : `planning` et `budget` redeviennent de vrais onglets de l'initiative ; `planning-budget` est ajouté à `ONGLETS_ANCIENS_INITIATIVE` vers `budget`. Libellés « Planning » et « Budget » (sans l'extension Budget, seul « Planning »). Les liens existants (`EtapeArbitrer.vue`, `RecueilPorte.vue`, `SyntheseFiche.vue`, `menu-profil.ts`) pointent vers le bon onglet.
- `OngletPlanningBudget.vue` est découpé en `OngletPlanning.vue` et `OngletBudget.vue`, **transposés à l'identique de `planning-budget.html`** (ordre, libellés, colonnes) ; `ConsommeAtterrissage.vue` devient la ligne d'état ; `DemandesBudget.vue` cède la tête de l'onglet à « Le budget change ? » + « Je dépasse / je réduis » (ouvre le wizard F17) ; `BarreCalendrier.vue` passe en lecture seule avec la pastille « déduit des lots ».
- En-tête de la fiche : les quatre tuiles servies (§ 4.1).
- Formulaire de lot : avertissements de l'aperçu § 4.3, boutons « Ajouter le lot et avancer le démarrage » / « Annuler ».
- Les wizards (porte B, « Je dépasse ») ouvrent `?onglet=planning` ou `?onglet=budget`.
- Le front ne calcule rien ; aucun texte en dur ; montants en k€ par `Intl`.

## 6. Conversion des données et seeds

### 6.1 Étape de migration `etapeLotParDefaut`

Ajoutée en fin de `ETAPES_MIGRATION` (`adaptateurs/fichiers/src/migration.ts`), idempotente, jouable à blanc (rapport sans écriture, comme les étapes existantes).

- **Initiative sans lot** : reçoit `L1 · Réalisation`, `parDefaut: true`, statut `statutLotImplicite(statut)` (l'état d'exécution connu), démarrage = `demarrage` (nul si non datée), durée = `dureeTrimestres` (nulle → 1), équipe = `equipe` de l'initiative (point 1 de la spec, tranché : période, durée et build repris). Toutes ses sous-enveloppes et rallonges reçoivent `lot: L1`. `compteurLots` = 1.
- **Initiative avec lots** (Q2 tranchée le 18 déc. 15h37) : chaque sous-enveloppe sans lot est répartie **au prorata des durées des lots actifs** (même nature, même source, même libellé ; euros entiers, plus fort reste, reste sur le dernier lot), listée dans le rapport à blanc. Cette répartition n'est qu'un **point de départ, modulable à la main** (porteur, 15h37 : « modulaire manuellement ») : la fiche sert l'alerte `budget_lots_reparti` (« budget réparti par Cadre au prorata des durées, à vérifier ») jusqu'à la première écriture des montants par lot (« Modifier les montants », `definirSousEnveloppes`), qui l'efface. Marque stockée : `budgetReparti: true` sur l'initiative, omise tant que fausse, retirée par cette écriture. Une rallonge garde son montant entier et va au dernier lot actif. Pas de lot `parDefaut` créé.
- **Période** : `dureeTrimestres` et `demarrage` réécrits d'après l'étendue des lots (§ 3.2). Le rapport liste les initiatives dont le calendrier change (cas INI-022) et celles dont l'étendue dépasse la borne (§ 3.4, rien n'est coupé).
- Idempotence : une initiative qui a au moins un lot et dont toutes les sous-enveloppes ont un lot n'est pas touchée.
- `tbtg0b` : les `budget` posés sur des lots (montant simple, fixtures et `jeu.json` de la maquette seulement) deviennent une sous-enveloppe `capex, interne` du lot ; la clé est retirée.

### 6.2 Seeds et jeu de la maquette

- `seeds/referentiel/initiatives` : 7 initiatives sur 10 n'ont pas de lot (INI-002, 005 à 010) ; elles sont régénérées avec leur L1 (sortie de la migration, relue). Jeux de démo (`seeds/jeux-demo/assurance-lumenor`, `hopital-helianthe`) : idem ; INI-011 de Lumenor (10 trimestres) est redécoupé en deux lots ≤ 8, budget réparti.
- `packages/maquette/src/jeu.json` et scénarios : lots par défaut, budgets par lot d'INI-020 (cas 1 : trois lots 40 / 70 / 40, dont 20 d'externe sur L2 ; cas 2 : L1 seul à 150 k€ ; cas 3 : lot ajouté en T1 2027) et une équipe « Gestion et paie » chargée à 112 % au T3 2027 (alerte de la maquette). Les objets de test de la nuit restent retirés (LLD wizards § 6).

### 6.3 Tests existants et borne de 8

Le fil de développement a mesuré **241 tests cassés** quand `DureeTrimestres` est borné à 8 dans le schéma partagé (fixtures et cas à 10, 12, 20, 40 trimestres). D'où le choix § 3.4 : borne sur les **entrées** de commande, schéma stocké inchangé. Restent à adapter seulement les tests qui **écrivent** une durée > 8 par une commande (à recenser au lot A par `vitest` ciblé sur `application` et `api`), plus ceux qui supposent le lot implicite ou la somme des durées (`lots.test.ts`, `lots-dates.test.ts`, `consolidation.test.ts`, `graphe-dependances.test.ts`, `equipes.test.ts`, `calendrier-initiative.test.ts`, tests de `modifierLotsSousVerrou`).

## 7. Découpage du développement (Sonnet, un serveur à la fois, après les réponses aux questions)

| Lot | Contenu | Tests ciblés |
| --- | --- | --- |
| **A — Domaine, migration, seeds** | `parDefaut`, lot par défaut à la création, `etendueDesLots` et `calendrierDepuisLots` (retrait de `tailleApresChangementDeLots`, `resteADecouper`, `dureeDesLots`, `calendrierApresChangementDeLots`, `lotsFinissentLe`), fin du lot implicite dans `lots-dates.ts`, `equipes.ts`, `graphe-dependances.ts`, `consolidation.ts` ; `SousEnveloppe.lot`, `budgetDuLot`, `buildDeInitiative` réduit, retrait de `LotInitiative.budget` (`tbtg0b`) ; découpage depuis le lot par défaut ; borne de durée sur les entrées et `parametrage/planning.yaml` (défaut 8, admin) ; `proposerPrevisions` par lot ; `chargeDesLots` et origine du TJ avec `fige` ; `etatBudget` ; commandes de lots, `definirCalendrier`, `definirSousEnveloppes`, `creerInitiative` ; `etapeLotParDefaut` ; seeds et `jeu.json` régénérés ; `typage.md` et `stockage.md` (lot par défaut, budget par lot, période déduite, borne de durée réglable) | étendue : lot avant le début, chevauchement, « à la suite », abandonné ; build = cumul ; découpage ; répartition 40/35/35/40 ; charge 67 j/h · 1,3 ETP (40 k€ à 600 €, 1 trimestre) ; borne 8 : 9 refusé ; borne réglée à 10 : 10 accepté ; fichier invalide = dernière valeur ; migration à blanc, idempotente, sans lot → L1 |
| **B — Lectures** | en-tête 4 tuiles, `OngletPlanning`, `OngletBudget`, aperçu de lot § 4.3, `chargeDesEquipes` branché sur `chargeDesLots`, `chemins.ts`, catalogue d'API, `commandes-assistant.ts` ; concordance maquette (`packages/maquette/tests/`) | lecture des deux onglets ; montants masqués ; Retenu `null` hors campagne ; même période en Planning et Réalisation ; même taux en Roadmap et fiche |
| **C — Front** | deux onglets transposés de `planning-budget.html`, redirection `planning-budget` → `budget`, tuiles, formulaire de lot avec avertissement, « Je dépasse » en tête, un seul lot sans tableau, origine du TJ | tests de composants ; captures 390 et 1280 comparées à la maquette avant annonce ; rejeu Haiku N4, H2, C7 |

A d'abord (le reste en dépend). B après A versé. C peut démarrer sur B en lecture simulée si les fichiers sont disjoints (`components/fiches/` contre `packages/application`). Suite complète seulement à la remontée vers `develop-cadre`.

## 8. Droits

Inchangés : lire = qui lit l'initiative ; écrire lots, montants, répartition = architecte, admin, porteur de la sienne, initiative non finale, exercice modifiable, empreinte obligatoire. L'aperçu § 4.3 n'écrit rien. L'alerte de charge cumulée n'expose que des totaux par équipe.

## 9. Questions au porteur (une à la fois)

- **Q1 — Run dans la demande : tranchée le 18 déc. 15h36** (« la 1re année uniquement ») : demandé = build + première année de run (§ 3.5), C3 remplacé.
- **Q2 — tranchée le 18 déc. 15h37** : au prorata des durées des lots comme point de départ, puis modulable à la main, avec une alerte « à vérifier » jusqu'à la première saisie (§ 6.1).
- **Q3 — tranchée le 18 déc. 15h40** : lisibles avec l'alerte « à redécouper », refus seulement pour une nouvelle saisie au-delà de 8.
- **Q4 — tranchée le 18 déc. 15h40** : le lot par défaut cède seulement le budget ; ses dates se changent à la main, l'étendue suit.
- RG-TJM-01 : en attente de la proposition du porteur, hors de cet addendum.
