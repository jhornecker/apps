# LLD — Serveur et front des wizards du porteur (UX-E40, F08 à F17)

**Version 2, 18 décembre 2026** (remplace la version du matin, commit 270724d5). **Base** : `lot/mobile-pwa` (e34b772d). **Fait foi** : la spec du porteur du 18 décembre (`backlog/ux/UX-E40-wizards-porteur/spec-2026-12-18.md`, règles RG-PB-01 à 08), puis les maquettes `docs/maquettes/wizard-opportunite/` (`index.html` création, `porte-a.html`, `porte-b.html`, `fiche.html`, `je-depasse.html`), qui illustrent sans tout recalculer. Revue d'origine : `backlog/ux/UX-E40-wizards-porteur/revue-opportunite-porte-b-2026-12-18.md`.

Pas d'ADR projet : décisions dans `backlog/ux/UX-E40-wizards-porteur/EPIC.md`, `docs/conventions/typage.md` et `docs/conventions/stockage.md`. Données fictives seulement.

**Suite de** `parcours-portes-serveur.md` (UX-E35), `revue-engagement.md` (UX-E21), `consomme-decisions-serveur.md` (UX-E36), `demandes-budgetaires.md` (UX-E39), `tjm-parametrage.md` (UX-E34). Rien de ces LLD n'est refait.

**Arbitrages du porteur en cycle court** (consigne du 18 décembre, 10h57 : toute contradiction avec ce qui a déjà été revu lui est posée, une à la fois) :

| # | Contradiction | Arbitrage |
| --- | --- | --- |
| C1 | Ordre de la création : spec § 3.1 (Quoi, Pourquoi, Combien et quand, Qualification) contre l'ordre revu le matin | **Tranché 10h57** : on garde Quoi, Que fait-on ? (l'ancienne Qualification), Pourquoi, Combien et quand, Récapitulatif |
| C2 | Charge sans lot saisie en jours (spec § 3.5 étape 1) contre UX-E20-F07 (charge de l'initiative calculée depuis le budget, plus saisie) | **Tranché 10h59 et 11h01** : pas de saisie en jours ; sans lot, la « charge » de l'étape 1 est le **budget en k€** (le build), dont Cadre déduit les jours (UX-E20) |
| C3 | Sous-enveloppes = build + une année de run (RG-PB-05 bis) contre le modèle actuel (sous-enveloppes = build seul, run à part, UX-E04-F21 et UX-E20 « le budget est le seul coût de build ») | **Tranché 11h01 : garder le run à part** (sous-enveloppes = build, run affiché à côté) |
| C4 | Note de cadrage avec « Objectif mesurable » (spec, `porte-b.html`) contre « Enjeux visés » décidé à 7h17 | **Tranché 11h04 : Enjeux visés** |
| C5 | Complexité « calculée sur trois réponses » (`porte-a.html`) contre Q5 « proposée par Cadre puis validée » (spec § 6) | **Tranché 11h05 : proposée puis validée** |

Les sections touchées par une contradiction ouverte décrivent l'option recommandée et le disent ; elles seront reprises après l'arbitrage.

## 0. En bref

- **Le serveur calcule, le front affiche.** Plus aucune constante métier dans les wizards : `JOURS_TRIMESTRE = 60`, `DIRECTIONS_SIMULEES`, les durées 1 à 4, la complexité déduite au front, la date limite à 7 jours, le prorata du build par durée des lots, la charge `build ÷ TJM` : tout part.
- **Un seul paramètre de jours productifs** : `joursProductifsEtpAn` de l'exercice (défaut **210**, au lieu de 200), lu par `joursProductifsTrimestre` (52,5 j). `JOURS_PRODUCTIFS_TRIMESTRE = 50` (domaine), `JOURS_TRIMESTRE = 60` (wizard) et `ParametresCaf.joursProductifsTrimestre` (55, sans lecteur) disparaissent.
- **Une seule charge des équipes** : `chargeDesEquipes`, toutes initiatives comprises, celle de la Roadmap capacitaire ; le wizard la lit par un **aperçu** qui compte les lots pas encore enregistrés. Même chiffre dans le wizard et dans la Roadmap.
- **Budget du lot** (`LotInitiative.budget`, montant simple, nullable, omis tant que nul). **Build = Σ budgets des lots** quand tous les lots en ont un (RG-PB-04, O4) ; sinon build saisi et « n lots sans budget ».
- **Prévisions par trimestre proposées** depuis les lots (budget et trimestres), sinon à parts égales ; total = build ; phasage par lot servi sous chaque trimestre ; écart quand le porteur s'en éloigne (RG-PB-05).
- **Porte A facultative, porte B complète** (RG-PB-02) : sans porte A franchie, ses attendus s'ajoutent à la lecture de préparation de la porte B, et le wizard parle d'« estimation initiale ».
- **Une seule source pour la qualification** : « n sur 10 », servi, le même sur la tuile, le bandeau, « À compléter » et le wizard.
- **Création atomique** (`creerInitiative` étendue) et **aperçu de création** (titre voisin, applications proposées, place sur coût × valeur).
- **Directions au Paramétrage** (admin), proposées au champ sponsor.
- **« Je dépasse »** : lecture des conséquences et du routage, puis une commande d'envoi ; seuils au Paramétrage (O2 tranchée 11h08 : 10 % et même exercice). Dernière étape, après validation du parcours proposé.

## 1. Inventaire : ce qui est simulé ou faux aujourd'hui

Fichiers : `front/app/components/preparation/CreerOpportunite.vue`, `PreparationPorte.vue`, `BandeauProchaineEtape.vue`, `utils/preparation-porte.ts` ; domaine `equipes.ts`, `lots.ts`, `capacite.ts`, `objets/exercice.ts`.

| # | Constat (spec § 3, revue du 18/12) | Où | Remplacé par |
| --- | --- | --- | --- |
| S1 | Étapes cochées ✓ dès la visite | `CreerOpportunite.vue`, `PreparationPorte.vue` | état d'étape servi (§ 4.1, 4.8) : ✓ seulement si complète |
| S2 | « 4 sur 10 répondues » sans saisie ; quatre chiffres de qualification différents (tuile, bandeau, « à compléter », wizard) | front + `completude.ts` | `etatQualification` (§ 2.6), une source |
| S3 | Durée 1 à 4 trimestres à la création | `CreerOpportunite.vue` l. 587 | bornes servies 1 à 8 (RG-PB-08) |
| S4 | T4 2026 proposé alors qu'il se termine | front | `trimestresProposes` servi (§ 4.8) : trimestres à venir seulement |
| S5 | Directions en dur (`DIRECTIONS_SIMULEES`) | `CreerOpportunite.vue` l. 70 | `parametrage/directions.yaml` (§ 2.7) |
| S6 | Titre voisin et applications proposées simulés | `CreerOpportunite.vue` | `apercuCreation` (§ 4.8) |
| S7 | Création en 2 + n commandes, non atomique | `CreerOpportunite.vue` | `creerInitiative` étendue (§ 4.9) |
| S8 | Titre du panneau de reprise « Nouvelle opportunité » | front | `titreReprise` servi avec l'ID (§ 4.8) |
| S9 | Quatre entrées vers la même préparation sur la Synthèse ; statut « Brouillon » quand la frise dit « Idée » | Synthèse | `prochaineEtape` servie (§ 4.10), une entrée |
| S10 | Complexité déduite de trois réponses au front | `PreparationPorte.vue` | retiré : proposée puis validée (C5, § 2.8) |
| S11 | Date limite d'inscription simulée (7 j) | `PreparationPorte.vue` (`sousLigneSeance`) | `limiteInscription` servie (§ 2.9) |
| S12 | **Charge des équipes calculée par l'écran** : 60 j/pers/trim, ce projet seul, build ÷ TJM ; INI-022 : 89 % au lieu de ≈ 107 % | `PreparationPorte.vue` l. 213-246 | `previsualiserChargeEquipes` (§ 4.4) |
| S13 | Lots sans budget, build réparti au prorata des durées | `PreparationPorte.vue` | `LotInitiative.budget` (§ 2.2) |
| S14 | Calendrier saisi deux fois (planning, puis chiffrage) | `PreparationPorte.vue` | une saisie, étape 1 (§ 4.3) |
| S15 | « Chiffrage : À faire » à l'inscription alors qu'il est rempli (non enregistré, rien ne le dit) | `PreparationPorte.vue` | enregistrement à chaque « Enregistrer et continuer » ; brouillon non enregistré signalé (§ 5) |
| S16 | Charge transverse notée sur la fiche (15 % en dur) | `PreparationPorte.vue` | `definirChargeTransverse` (§ 4.6), si Q7 la garde |
| S17 | Note de cadrage en commentaire ; « Remplir avec l'assistant » inerte | `PreparationPorte.vue` | `redigerNoteCadrage`, `proposerNoteCadrage` (§ 4.7) |
| S18 | Formulaire de conformité déposé dans l'onglet Échanges (on sort du wizard) | `PreparationPorte.vue` | dépôt dans l'étape (§ 4.7 bis) |
| S19 | « Porte A : 450 k€ » pour une porte non passée | `PreparationPorte.vue` | `chiffrage.reference.genre` servi (`porte_a` ou `estimation_initiale`) |
| S20 | Numérotation « 6 sur 6 » pour 7 étapes | front | étapes servies, numérotées par le front sur la liste complète |
| S21 | Trois paramètres de jours productifs (50, 60, exercice) et un quatrième sans lecteur (55) | `equipes.ts`, `PreparationPorte.vue`, `capacite.ts` | `joursProductifsTrimestre(exercice)` seul (§ 2.1) |
| S22 | Charge budgétaire non branchée dans la Roadmap (`roadmap-vues.ts` l. 136) | application | § 2.3 |

**Déjà réel** : attendus et revues (`GET /initiatives/:id/reviews`), `preparerRevue`, `modifierRevue` (inscription), `demanderAvisArchitectureRevue` et `avisPrealable.seancesPossibles`, `definirDocumentGouvernance` (lien), `noterValeur`, `gererLien`, `proposerComplexite` / `validerComplexite`, `ajouterLot` / `modifierLot`, `definirSousEnveloppes`, `definirRunInitiative`, `definirDemarrage`, `modulerTrimestres`, `definirTransversesInitiative`, TJM résolu, `quadrantCoutValeur`, score de doublons, `proposerQualification`.

## 2. Modèle cible

### 2.1 Jours productifs : un seul paramètre (RG-PB-06 bis)

- `Exercice.joursProductifsEtpAn` : défaut **210** (au lieu de 200). Un exercice déjà écrit garde sa valeur (clé présente dans le fichier) ; les seeds sont régénérés à 210.
- Tout calcul de charge en jours ou en ETP lit `joursProductifsTrimestre(exercice)`. Exercice de référence d'un calcul hors Budget (Roadmap sans exercice, wizard d'une initiative hors campagne) : l'exercice par défaut (`exerciceParDefaut`) ; aucun exercice : la valeur par défaut du **schéma de l'exercice** (une seule définition).
- Retraits : `JOURS_PRODUCTIFS_TRIMESTRE` (`equipes.ts`), `JOURS_TRIMESTRE` (wizard), `ParametresCaf.joursProductifsTrimestre` (lu nulle part ; lecture tolérante : la clé est ignorée dans un fichier client et disparaît à la prochaine écriture du paramétrage). Critère : une recherche des trois noms ne trouve rien hors de l'historique des LLD.
- `chargeDesEquipes` reçoit `joursTrimestre` en paramètre.

### 2.2 Budget du lot et build de l'initiative (RG-PB-03, 04 ; O3, O4)

- `LotInitiative.budget: MontantEuros | null` (défaut nul, **omis du fichier tant qu'il est nul**, aucune migration). Montant simple : ni nature ni source (O3). Clé de l'extension Budget pour le masquage (`CLES_BUDGET_LOT`, nouvelle liste à côté de `CLES_BUDGET_INITIATIVE`) : sans Budget, la clé n'est ni lue ni rendue.
- **Build de l'initiative** (fonction pure `buildDeInitiative(i)`, servie, jamais stockée à part) :
  - lots actifs (ni abandonnés) **tous** budgétés → `Σ lot.budget` (`origine: 'lots'`) ;
  - sinon → le build saisi (`origine: 'saisi'`), avec `lotsSansBudget: n` quand il y a des lots (O4).
- Le build saisi reste ce qu'il est aujourd'hui (Σ des sous-enveloppes de build, voir C3). Quand le build vient des lots, une écriture qui change un lot (ajout, retrait, budget) **met à jour la base de build** dans la même écriture (`alignerBuildSurLots`, § 4.2) : c'est ce build qui part au comité (dossier, écart à l'estimation, volet budget de la porte B). Un lot abandonné ne compte plus.
- Erreurs : `budget_lot_negatif` (zod), `build_depuis_lots` quand une commande tente de saisir le build alors qu'il vient des lots (le wizard l'affiche en lecture seule avec un renvoi aux lots).

### 2.3 Charge des équipes : un seul calcul (RG-PB-06)

Charge d'un lot actif au trimestre, en jours, par ordre de priorité (fonction pure `joursDuLot`) :

1. `chargeJh` du lot saisi (extension Capacité) → `chargeJh ÷ durée` ;
2. `budget` du lot → charge interne de son budget : `budget ÷ durée × ratio interne ÷ TJ` (`chargeInterne`, RG-BUD-13 ; ratio interne = part interne des sous-enveloppes de l'initiative, TJ résolu équipe > portefeuille > global) ;
3. sinon, la part non couverte de la charge budgétaire de l'initiative au trimestre (`chargeBudgetEtp`, déjà écrit), répartie entre les lots actifs sans budget ni jours ;
4. sinon (sans Budget, ou initiative non chiffrée) → 1 ETP pendant sa durée (comportement actuel).

Initiative **sans lot** (lot implicite, RG-PB-03) : la charge interne de son build par trimestre (C2 : aucune saisie en jours), sinon 1 ETP. Aucun champ nouveau sur l'initiative.

- ETP = jours ÷ `joursProductifsTrimestre`. Capacité d'une équipe = `personnes` (ETP), soit `personnes × 52,5` jours. Taux = `tauxDeCharge` (pourcentage entier arrondi, inchangé), niveaux inchangés (rouge au-delà de 100 %). Surcharge : alerte, jamais blocage, signalée au comité (dossier de porte B).
- **Branchement** : `roadmap-vues.ts` passe le budget des lots, les jours productifs et `chargeBudgetEtp` à `chargeDesEquipes` (le commentaire « prévu plus tard » part). Les taux de la Roadmap capacitaire changent pour les initiatives chiffrées : tests et captures de cet écran à refaire.
- Exemple (critère § 7) : équipe de 4 personnes = 210 j/trimestre ; 160 j ailleurs + 65 j ici = 225 j → **107 %** (`Math.round(107,14)`) ; la spec écrit 108 % (`porte-b.html` aussi) : l'arrondi du serveur donne 107, le critère est à lire 107 %.
- **Signal de cohérence** (`coherenceCharge`, servi, jamais bloquant) : `lot_sans_budget` (O4 : « n lots sans budget »), `charge_sans_equipe` (lot sans équipe ni équipe d'initiative), `lot_hors_calendrier` (lot actif hors de la période de l'initiative). Chacun porte les trimestres, les lots et un geste (`caler_lots`, `affecter_equipe`, `revoir_chiffrage`).

### 2.4 Prévisions par trimestre (RG-PB-05)

Fonction pure `proposerPrevisions(initiative, placements)` :

- avec des lots budgétés : chaque lot verse `budget ÷ durée` sur chacun de ses trimestres (placements servis par `placementsDeInitiative`, « à la suite » compris) ; lots sans budget (O4) : le reste du build (`build − Σ budgets`) à parts égales sur la durée de l'initiative ;
- sans lot : build à parts égales sur la durée ;
- arrondi à l'euro, reste sur le dernier trimestre : **total = build** exactement.

Servi : `{ trimestre, propose, phasage: { lot, titre, montant }[] }[]`, la modulation saisie (`modulation`, champ de UX-E36) et `ecart` par trimestre quand elle s'éloigne de la proposition. Exemple (critère) : lots 90 k€ (T3 2027, 1 trimestre) et 220 k€ (à la suite, 2 trimestres) → T3 90, T4 110, T1 2028 110 ; total 310.

Écriture : la proposition **n'est jamais écrite** sans clic ; « Enregistrer et continuer » écrit la modulation par `chiffrerInitiative` (§ 4.5), total = build (`repartition_somme` sinon).

### 2.5 Contrôle des sous-enveloppes (RG-PB-05 bis) — C3

Tranché 11h01 (porteur : « garder le run à part ») : les sous-enveloppes couvrent **le build seul** ; le run reste dans `RunInitiative`. Le serveur sert un contrôle `controleSousEnveloppes: { total, build, ecart, coherent }` (`coherent` si `total = build`), jamais bloquant, et le run annuel s'affiche à côté, hors total (« Total 310 k€ = build 310 : cohérent · run annuel 25 k€ »). Aucun changement au coût demandé (`coutTotalDemande`), à la campagne, à l'atterrissage ni au CAPEX/OPEX. Quand le build vient des lots et qu'il change, l'écart apparaît jusqu'à ce que le porteur ajuste ses sous-enveloppes (C2 : une sous-enveloppe unique est alignée d'office).

### 2.6 Qualification : une seule source (S2)

Fonction pure `etatQualification(i)` (domaine, `completude.ts`) : `{ repondues, total: 10, manquantes: QuestionQualification[], deduites: QuestionQualification[] }`. Une réponse déduite d'un champ (`sponsor`, `nature`, par `reponsesDeduites`) **ne compte que si ce champ est renseigné** ; une application touchée ne compte que si un lien `touche` existe. Servie par la fiche (tuile, bandeau, « À compléter »), par la lecture de préparation, par l'aperçu de création (sur le brouillon). Le front n'additionne plus rien. Le bandeau « Sponsor manquant » lit la même source.

### 2.7 Directions au Paramétrage (RG-PB-08)

- `parametrage/directions.yaml` : `directions: [{ code, libelle, active }]` (code neutre, libellé 1 à 120, 60 au plus). Absent : liste vide ; invalide : la dernière liste valide reste servie, `erreur` neutre, fichier jamais écrasé (règles de `parametrage/`).
- Écrit par `definirDirections` (**admin**), `PUT /settings/directions`. Lu par `GET /settings/directions` (tous les rôles).
- `Initiative.sponsor` reste un **texte** (comparé aux directions du Flash par `cleTag`, inchangé) : le champ propose la liste active avec recherche libre ; une valeur hors liste est acceptée et signalée (`sponsor_hors_liste`, info), pour ne pas casser les initiatives existantes. Le Flash par direction compare des noms identiques dès que la liste est utilisée.

### 2.8 Complexité (porte A) — C5

Q5 de la spec : « proposée par Cadre puis validée » (`proposerComplexite`, assistant, une fois à l'ouverture de l'étape si aucune proposition récente, puis `validerComplexite` au clic). Aucune règle sur trois réponses, aucun barème (Q2). Tranché 11h05 (porteur) : Q5 gardée ; les trois réponses de `porte-a.html` ne sont pas transposées (l'étape montre la proposition, sa justification et le choix du porteur). Rien de nouveau à stocker.

### 2.9 Date limite d'inscription d'une séance

- `delaiInscriptionJours` par type d'instance (Paramétrage des instances), défaut **7** ; `Instance.limiteInscription: DateIso | null` (surcharge par séance, omise tant que nulle).
- `limiteInscriptionSeance(seance, delai) = seance.limiteInscription ?? date − delai` ; `inscriptionsCloses = aujourd'hui > limite`. Servis dans `SeancePossibleVue` partout (revues, avis, geste de décision, séance).
- Après la date : inscription **permise, marquée « hors délai »** pour la gouvernance (rien n'est bloquant dans le parcours, principe de la spec). À confirmer avec Q6 (O1).

### 2.10 Note de cadrage (porte B) — C4

Tranché 11h04 (porteur : « Enjeux visés ») : `Initiative.noteCadrage: { perimetre (1-2000), horsPerimetre (0-1000), origine: personne | assistant, par, le } | null` (omise tant que nulle), **sans objectif mesurable**. Les enjeux visés sont les liens directs `sert` vers des enjeux opérationnels (déjà en place dans le wizard, `gererLien`) : rien n'est stocké dans la note. Attendu `cadrage` : `fourni` si un document de cadrage est lié **ou** si la note a un périmètre et qu'au moins un enjeu est servi en direct ; `partiel` si l'un des deux manque. Un enjeu servi seulement via un gap n'est pas coché et ne compte pas.

### 2.11 Attendus de la porte A sur la porte B (RG-PB-02)

- Fonction pure `attendusDeLaPreparation(i, revue, parametrage)` : porte B **et** `porteNonPassee(i, 'a')` ou aucune revue A franchie → `PORTE_B.attendus` précédés des **attendus de la demande d'opportunité et de la porte A** absents de B : `qualification`, `valeur`, `objectifs`, `complexite`, `macro_chiffrage` (ordre de l'étape 0 de la spec), sans doublon.
- Deux attendus dérivés nouveaux, calculés, jamais déclarables : `qualification` (`fourni` à 10 sur 10, `partiel` dès une réponse, par `etatQualification`) et `objectifs` (`fourni` dès un enjeu servi, direct ou via un gap ; sinon `non_demarre`). Ajoutés à `ATTENDUS_DERIVES.b` ; libellés `validation.attendu.qualification|objectifs`.
- La frise montre la porte A « non passée » sans rouge (état servi `non_passee`). Le chiffrage de référence de la porte B est celui de la revue A franchie, sinon l'**estimation initiale** (taille de la création) : `reference.genre: 'porte_a' | 'estimation_initiale'`.
- Une « demande d'opportunité à compléter » n'est plus proposée quand une revue B est en préparation : ses manques sont dans la porte B (`prochaineEtape`, § 4.10).

## 3. Droits vérifiés par le serveur

| Geste | Qui | Contrôle |
| --- | --- | --- |
| Lire la préparation, l'aperçu de charge | qui lit l'initiative | Montants masqués sans le droit ; charge des autres initiatives **agrégée par équipe** (aucun titre ni ID hors périmètre). |
| Aperçu de création | architecte, admin, porteur | N'écrit rien ; voisines et applications filtrées par visibilité ; textes bornés. |
| `creerInitiative` étendue | architecte, admin, porteur | Porteur = la personne de l'annuaire de l'appelant ; tout ou rien. |
| `chiffrerInitiative`, `definirChargeTransverse`, `enregistrerLots` | architecte, admin, porteur de la sienne | Empreinte **obligatoire** ; initiative non finale ; exercice modifiable. |
| `redigerNoteCadrage`, `deposerDocumentGouvernance` | idem | Empreinte ; revue de la porte non tranchée (`revue_tranchee`). |
| `proposerNoteCadrage` | idem | N'écrit rien ; document = donnée non fiable, délimitée ; extraits vérifiés par le code. |
| `definirDirections` | admin | — |
| Lire « Je dépasse », `declarerDepassement` | porteur de la sienne, architecte, admin | Initiative en réalisation ; envoi = commandes existantes avec leurs propres gardes. |

(Rôles : `admin` = ancien architecte, depuis le 18 décembre ; tant que le serveur ne connaît pas le rôle `admin`, il vaut `architecte`.)

## 4. Lectures et commandes

Chemins REST en anglais, geste en dernier segment, code et champs en français ; chaque opération entre dans `chemins.ts`, le catalogue d'API (OpenAPI depuis zod) et `commandes-assistant.ts`.

### 4.1 `lirePreparationPorte` (nouvelle lecture)

`GET /initiatives/:id/gate-preparation?porte=a|b` — n'écrit rien.

```ts
type PreparationPorteVue = {
  porte: 'a' | 'b'; revue: RevueIniId | null; empreinte: string
  porteANonPassee: boolean                                   // RG-PB-02
  etapes: { code: string; statut: StatutAttendu; groupe: 'porte_a' | 'planifier' | 'chiffrer' | 'documenter' | 'architecture' | 'inscription'; complete: boolean }[]   // ordre de la spec § 3.5, attendus de A en tête
  qualification: EtatQualification                           // § 2.6
  calendrier: { demarrage: Trimestre | null; duree: number | null; trimestresProposes: Trimestre[]; dureeMax: 8 }
  lots: { avecLots: boolean; lots: LotPreparation[]; build: BuildServi; equipesProposees: ChoixEquipe[] }   // LotPreparation : id, titre, debut | 'a_la_suite', duree, equipe, budget, placement
  charge: ApercuChargeEquipes                                // § 4.4, sur les lots enregistrés
  chiffrage: { reference: { genre: 'porte_a' | 'estimation_initiale'; build: number | null; run: number | null; taille: TailleMacro | null } | null
               build: BuildServi; run: RunInitiative | null; ecartReference: { montant: number; part: number | null } | null
               previsions: PrevisionTrimestre[]; sousEnveloppes: SousEnveloppe[]; controleSousEnveloppes: ControleSousEnveloppes | null   // § 2.4, 2.5
               deduit: { parTrimestre: number; jh: number; personnes: number; tj: number; tjOrigine: OrigineTjm } }   // porte A : « Cadre en déduit »
  chargeTransverse: { propose: number; courant: number; jh: number; exercice: ExerciceId | null } | null      // null si Q7 la retire
  cadrage: { note: NoteCadrage | null; enjeuxVises: EnjId[]; documentDepose: { nom: string } | null; assistant: boolean }
  documents: { code: 'hld' | 'analyse_secu' | 'conformite'; fourni: boolean; lien: string | null; piece: string | null }[]; documentsFournis: number   // « n sur 3 fournis »
  complexite: { proposee: CodeParametre | null; motif: string | null; validee: CodeParametre | null }
  seances: { porte: SeancePossibleVue[]; avis: SeancePossibleVue[] }    // avec limiteInscription, inscriptionsCloses
  inscription: { geste: Geste; mode: 'directe' | 'demande' }            // Q6
  coherence: SignalCoherence[]
}
```

`BuildServi = { montant: number | null; origine: 'lots' | 'saisi'; lotsSansBudget: number }`. Une section dont l'extension est inactive est `null`.

### 4.2 `enregistrerLots` (nouvelle, atomique ; remplace la boucle d'`ajouterLot`)

`PUT /initiatives/:id/work-packages` — `{ id, empreinte, avecLots: boolean, demarrage, dureeTrimestres, equipe?: code | null, budget?: number | null /* sans lot : le build (C2) */, lots: { id?: LotIniId; titre; debut: Trimestre | 'a_la_suite'; dureeTrimestres; equipe: code | null; budget: number | null }[] (0-20) }`.

- **Étape 1 de la porte B en une écriture** : calendrier (seule saisie, `definirCalendrier`), lots ajoutés, modifiés, retirés (un lot existant absent de la liste passe `abandonne` s'il a démarré, sinon il est retiré), équipe et budget sans lot (C2 : le budget saisi à l'étape 1 est le build, une sous-enveloppe unique `capex, interne` s'il n'y en a pas, la seule sinon, `build_ambigu` s'il y en a plusieurs), puis `alignerBuildSurLots` (§ 2.2). Tout ou rien ; une ligne d'historique « Planning et lots ».
- Mêmes règles par lot que `ajouterLot` / `modifierLot` (identifiants `INI-xxx-Ln`, équipe active connue, `tailleApresChangementDeLots`).
- `avecLots: false` avec des lots existants non démarrés : ils sont retirés (confirmation au front, texte servi).
- Rend la préparation relue (même forme que § 4.1).

### 4.3 Calendrier : une saisie

Le chiffrage ne ressaisit plus démarrage ni durée : ils viennent de l'étape 1 (`enregistrerLots`) ou, à la porte A, de l'étape de macro-chiffrage (§ 4.5). `chiffrerInitiative` refuse un calendrier à la porte B (`calendrier_etape_planning`).

### 4.4 `previsualiserChargeEquipes` (nouvelle lecture, n'écrit rien)

`POST /initiatives/:id/work-packages/load-preview` — même corps que § 4.2, sans empreinte.

- Rejoue `chargeDesEquipes` sur **toutes** les initiatives visibles de la fenêtre (horizon de l'exercice par défaut), l'initiative remplacée par sa version proposée (§ 2.3) ; jours productifs de l'exercice ; TJ du serveur.
- Rend, par équipe concernée et par trimestre : `joursProjet`, `joursAutres` (agrégés), `capaciteJours` (`personnes × joursProductifsTrimestre`), `taux`, `niveau` ; `surcharge` ; `coherence` (§ 2.3) ; `build` proposé (§ 2.2).
- Le front l'appelle à chaque changement de l'étape 1 (dernière réponse gagnante, anti-rebond 300 ms).

### 4.5 `chiffrerInitiative` (nouvelle, atomique)

`PATCH /budget/initiatives/:id/estimate` — `{ id, empreinte, porte: 'a' | 'b', build?: number, run?: RunInitiative | null, demarrage?, dureeTrimestres? /* porte A seulement */, previsions?: { trimestre, montant }[], sousEnveloppes?: SousEnveloppe[] /* porte B */ }`.

- **Une** garde, **une** empreinte, **une** écriture, une ligne d'historique « Chiffrage ».
- Porte A : build (une ligne `capex, interne` sans sous-enveloppe, la seule sinon ; plusieurs : `build_ambigu`, renvoi à la fiche), run, calendrier (1 à 8 trimestres). Rend « Cadre en déduit » : montant par trimestre, j/h au TJM du portefeuille, personnes par trimestre (j/h ÷ 52,5 ÷ durée).
- Porte B : le build se saisit à l'étape 1 (lots ou budget sans lot, C2) ; `chiffrerInitiative` le refuse (`build_etape_planning`) ; prévisions = modulation, trimestres contigus dans la période, somme = build (`repartition_somme`), trimestre déjà relevé refusé (`trimestre_releve`) ; sous-enveloppes (contrôle `Σ = build`, § 2.5).
- Les commandes unitaires du budget restent pour la fiche ; le wizard n'appelle plus que celle-ci (plus de `definirDemarrage` sans empreinte).

### 4.6 `definirChargeTransverse` (nouvelle ; si Q7 la garde)

`PATCH /budget/initiatives/:id/cross-functional-load` — `{ id, empreinte, pourcentage? | jours? }`. Défaut proposé = paramètre de l'exercice (somme des fonctions transverses). Un total est réparti au prorata des fonctions de l'exercice (`repartirTotalTransverse`, arrondi au dixième, reste sur la plus grosse) ; des jours sont convertis au TJ transverse. Écrit `transversesPct`. Si Q7 retire la charge transverse : l'attendu est retiré de `PORTE_B.attendus` par défaut et l'étape disparaît d'elle-même (aucun code de wizard à toucher).

### 4.7 Note de cadrage

- `PATCH /initiatives/:id/scoping-note` — `redigerNoteCadrage { id, empreinte, perimetre, horsPerimetre, enjeux?: { ajouter, retirer }, origine? }` : note et liens `sert` en une écriture (C4).
- `POST /initiatives/:id/scoping-note/propose` — `proposerNoteCadrage { id, document? }`, **n'écrit rien**, usage d'assistant `note_cadrage` (niveau `simple`) ; entrée : fiche, qualification validée, enjeux opérationnels actifs, passages du document déposé ; sortie validée par schéma (chaque champ avec son extrait, vérifié littéralement par le code ; extrait introuvable = champ écarté) ; dégradé : `{ degrade: true }`. La proposition reste un **brouillon** à l'écran jusqu'à « Enregistrer et continuer ».

### 4.7 bis Documents de gouvernance : une étape (RG-PB-07)

`definirDocumentGouvernance` (lien https) est gardée ; ajout de `deposerDocumentGouvernance` (`POST /initiatives/:id/governance-documents/:code/upload`, corps base64, liste blanche et taille des pièces jointes) : la pièce est rangée dans `documents/<ID>/` et référencée par le document (`piece`). Les codes d'attendus restent distincts (`hld`, `analyse_secu`, `conformite`) ; la lecture rend « n sur 3 fournis ». Plus de renvoi à l'onglet Échanges.

### 4.8 `apercuCreation` (nouvelle lecture)

`POST /initiatives/creation-preview` — brouillon : `{ titre, description?, portefeuille?, sponsor?, nature?, applications?, enjeux?, taille?: 1|2|3|5|8, notes?, reponses?, demarrage?, duree? }`. Rend :

- `etapes` : `{ code: 'quoi' | 'que_fait_on' | 'pourquoi' | 'combien' | 'recapitulatif', complete: boolean, manque: string[] }` dans l'**ordre décidé (C1)** : Quoi, Que fait-on ?, Pourquoi, Combien et quand, Récapitulatif ;
- `qualification` (`etatQualification` du brouillon : une réponse tirée de l'étape Quoi n'est comptée que si le champ est rempli ; sinon `se_remplit_etape_1`) ;
- `voisines` (même score que les doublons, initiatives visibles, 3 au plus), `applications` proposées (mots et synonymes, puis échanges des graphes C1), `placement` sur coût × valeur ;
- `trimestresProposes` (à venir seulement : le trimestre courant n'est proposé que s'il lui reste plus de la moitié de ses jours), `dureeMax: 8`, `directions` (§ 2.7) ;
- `titreReprise` (reprise d'une initiative existante : « Compléter INI-022 · titre »), `etapeReprise` (première incomplète).

Placement : coût d'ordre de grandeur de la taille = `taillesJh[taille] × TJM interne du portefeuille` (barème en jours déjà au Paramétrage, `ParametresCaf.taillesJh`) ; aucun nouveau barème (Q2). Jamais dans le budget de l'exercice.

### 4.9 `creerInitiative` étendue (création en une écriture)

Entrée existante plus, facultatifs : `enjeux` (0-3), `applications` (0-20), `valeur: { notes, taille, valeurAttendue }`, `qualification: { question, reponse }[]`, `demarrage`, `dureeTrimestres` (1 à 8 par le wizard, 1 à 40 par le domaine). Validation complète avant écriture, **une** écriture, une ligne d'historique « Créée par le wizard », tout ou rien. La reprise (« Compléter la demande d'opportunité ») envoie les mêmes blocs à `completerOpportunite` (`PATCH /initiatives/:id/opportunity`), même règle atomique.

### 4.10 `prochaineEtape` (lecture ajoutée à la fiche)

Servie par la fiche initiative : `{ genre: 'completer_opportunite' | 'preparer' | 'reprendre' | 'inscrire' | 'aucune', porte: 'a' | 'b' | null, etape: string | null, comite: { seance, date } | null, jauge: ScoreRevue | null, lien: string }` (`lien` = `?preparer=a|b|prochaine&etape=<attendu>`). Règle : revue en préparation → `reprendre` (ou `inscrire` si tout est fourni) ; sinon étape servie (idée → A, avant-projet → B) ; demande d'opportunité incomplète **et** aucune revue B en préparation → `completer_opportunite`. Le front n'affiche qu'**une** entrée (le bandeau « Prochaine étape » sous la frise) ; le bouton d'en-tête, la ligne « Reprendre la préparation → » et la carte « À compléter → » disparaissent. Statut affiché = celui de la frise (même source).

### 4.11 « Je dépasse » (F17, après validation du § 3.6 de la spec ; O2 tranchée)

- `GET /initiatives/:id/overrun/preview?causes=cout,delai,charge,perimetre&...` — `apercuDepassement` : conséquences en cascade calculées (retard → prolongation de l'équipe → coût = jours × TJM du portefeuille ; surcharge sans renfort → décalage ; périmètre → coût et délai), **routes** (`ajustement` si coût ≤ seuil et dans l'exercice ; `demande_budgetaire` au-delà (UX-E39) ; `revue_intermediaire` si le glissement change d'exercice ou passe une échéance de gouvernance (RG-PB-01, qui l'emporte sur le « plus d'un trimestre » de la maquette) ; `demande_gouvernance` pour une surcharge sans équipe disponible ; `avis_architecte` pour une nouvelle application ou des données sensibles), regroupées en une demande ; « Et après » (qui est prévenu, qui décide, quand).
- `POST /initiatives/:id/overrun` — `declarerDepassement { id, empreinte, causes, saisies, confirmation }` : rien avant « Envoyer » ; écrit par les commandes existantes (`reviserResteAFaire`, `modifierLot`, demande budgétaire, `preparerRevue` intermédiaire, `demanderAvisArchitectureRevue`) dans l'ordre, avec retour arrière des écritures faites si l'une échoue.
- Seuil **réglable au Paramétrage** (porteur 11h08) : `parametrage/depassement.yaml` (`seuilAjustementPct`, entier 0 à 100, **10 par défaut** ; absent = 10 ; invalide = dernière valeur valide servie, `erreur` neutre). Lu par `GET /settings/overrun` (tous les rôles), écrit par `definirSeuilDepassement` (**admin**), `PUT /settings/overrun` ; champ dans l'écran Paramétrage. O2 tranchée 11h08 : jusqu'au seuil (10 % par défaut) du coût accordé et dans l'exercice en cours = ajustement direct ; au-delà, ou sur un autre exercice = demande budgétaire au comité ; retard selon RG-PB-01.

## 5. Front : règles communes aux wizards

- **Transposer `docs/maquettes/wizard-opportunite/*.html` à l'identique** (étapes, ordre, libellés, champs), sauf là où la spec ou un arbitrage C1-C5 dit autrement. Chaque étape est comparée à sa page HTML (captures côte à côte, JPEG légers) avant d'être annoncée.
- Toute valeur calculée vient d'une lecture servie ; une recherche de `JOURS_TRIMESTRE`, `DIRECTIONS_SIMULEES`, `complexiteDeduite`, `chargeLots`, `debutLot`, `sousLigneSeance`, `MILIEU_K`, `voisine`, `applisProposees` ne trouve rien.
- « Enregistrer et continuer » écrit l'étape ; « Quitter, je reprendrai plus tard » ne perd rien d'enregistré et dit ce qui ne l'est pas (« 2 champs non enregistrés ») ; reprise au premier attendu manquant ; une saisie faite dans la fiche est reconnue (relecture à l'ouverture).
- ✓ sur une étape seulement si le serveur la dit complète, sinon « · à compléter » ; numérotation sur toutes les étapes servies.
- Titre du panneau de reprise = `titreReprise`.

## 6. Conversion des données

- Aucun champ existant ne change de forme. Nouveaux champs vides par défaut et omis du fichier : `LotInitiative.budget`, `Initiative.noteCadrage`, `Instance.limiteInscription`, `DocumentGouvernance.piece`. Nouveaux fichiers de paramétrage avec défauts : `directions.yaml` (vide), `depassement.yaml`. **Rien à convertir.**
- Changement de défaut : `joursProductifsEtpAn` 200 → 210 (exercices existants inchangés ; seeds régénérés ; tests qui attendaient 50 j/trimestre à revoir : `budget-exercice.test.ts:109`, `budget-montants.test.ts:288`).
- `ParametresCaf.joursProductifsTrimestre` : ignoré à la lecture, plus écrit.
- Jeu de la maquette : budgets sur les lots d'INI-024 (90 et 220 k€), une équipe de 4 personnes chargée à 160 j sur T4 2027 par d'autres initiatives (critère de charge), une séance aux inscriptions closes, quelques directions. Objets de test de la nuit (INI-020 à INI-026, APP-015, REG-DON-03, CAP-39, DM-05, DEC-025, DEC-026, INS-18, INS-19) : retirés du jeu, sauf INI-024 reconstruit par le scénario du wizard.

## 7. Découpage du développement (Sonnet, un serveur à la fois, sur feu vert du coordinateur)

| Étape | Contenu | Critères (§ 7 de la spec) et tests ciblés |
| --- | --- | --- |
| **W1 Domaine** | jours productifs unique (§ 2.1), `LotInitiative.budget`, `buildDeInitiative`, `alignerBuildSurLots`, `joursDuLot` et `chargeDesEquipes(joursTrimestre)`, `proposerPrevisions`, `etatQualification`, attendus `qualification` / `objectifs` et `attendusDeLaPreparation`, `limiteInscriptionSeance`, `coherenceCharge`, directions | « aucune constante de jours productifs » ; 90 + 220 = 310, retrait d'un lot ; prévisions 90 / 110 / 110 ; 160 + 65 sur 210 → 107 % ; qualification identique partout |
| **W2 Lectures** | `lirePreparationPorte`, `previsualiserChargeEquipes`, `prochaineEtape`, `etatQualification` dans la fiche, `apercuCreation`, Roadmap branchée (§ 2.3) | même taux dans l'aperçu et dans la Roadmap ; charge des autres agrégée ; montants masqués |
| **W3 Commandes** | `enregistrerLots`, `chiffrerInitiative`, `creerInitiative` étendue et `completerOpportunite`, `definirDirections`, `deposerDocumentGouvernance` | tout ou rien ; empreinte périmée refusée ; `build_depuis_lots`, `repartition_somme` |
| **W4 Cadrage et transverse** | `redigerNoteCadrage`, `proposerNoteCadrage` ; `definirChargeTransverse` (après Q7) | adaptateur factice : sortie invalide, extrait introuvable, dégradé |
| **W5 Front création et fiche** | création transposée (ordre C1), reprise, bandeau unique de la Synthèse (`fiche.html`) | création sans quitter le wizard ; reprise au premier manque |
| **W6 Front portes A et B** | portes transposées, étapes servies, lots avec budget, encart de charge servi, prévisions avec phasage, documents en une étape | parcours Haiku porteur < 60 actions jusqu'à l'inscription A, puis B (scénario 4 sans porte A) |
| **W7 Relecture Opus** | sécurité, droits, règles serveur, accessibilité, tests de concordance maquette ↔ serveur pour chaque lecture et commande | `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` sur les paquets touchés |
| **W8 « Je dépasse »** | § 4.11, après validation du parcours (§ 3.6 de la spec) ; seuils tranchés (O2) | une demande regroupée, rien avant « Envoyer » |

Le front (W5, W6) peut démarrer dès W2 versée (lectures servies), en parallèle de W3 si les fichiers sont disjoints (`components/preparation/` contre `packages/application`). La page « Simulé » de chaque point disparaît au fil des étapes.

## 8. Questions ouvertes (une à la fois)

- **O1** : Q6 et Q7 **tranchées 11h07 (garder les deux)** ; validation définitive des choix de maquette Q1 à Q8, surtout **Q6** (inscription directe par le porteur si le geste est permis, sinon par la gouvernance ; recommandé : garder) et **Q7** (charge transverse : garder l'étape avec le défaut de l'exercice, ou retirer l'attendu ; recommandé : garder, elle suit le coût).
- **O2** : **tranchée 11h08** : seuil réglable au Paramétrage (10 % par défaut) du coût accordé et dans l'exercice pour un simple ajustement ; au-delà, comité ; retard selon RG-PB-01.
- Contradictions C1 à C5 : toutes tranchées.

## 9. Après arbitrage

- C2 (tranché) : sans lot, l'étape 1 saisit le build en k€ et l'encart de charge s'affiche tout de suite ; l'étape Chiffrage le montre en lecture seule avec un renvoi à l'étape 1, comme avec des lots.
- C3 (tranché) : contrôle `Σ sous-enveloppes = build`, run annuel affiché à côté (§ 2.5) ; pas de nature `run`.
- C4 (tranché) : enjeux visés, pas d'objectif mesurable (§ 2.10).
- C5 (tranché) : proposée puis validée, pas de trois réponses (§ 2.8).
