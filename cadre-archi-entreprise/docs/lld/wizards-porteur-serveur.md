# LLD — Serveur des wizards du porteur (UX-E40, volet serveur)

**Base** : branche `lot/mobile-pwa` (7080ead1, wizards versés le 18 décembre à d5d10ffa) · **Maquettes de référence** (« elles font foi ») : dossier projet `wizards-porteur/maquettes/` (`index.html` création, `porte-a.html`, `porte-b.html`) · **Date** : 18 décembre 2026.

Pas d'ADR projet : les choix sont notés ici et dans `backlog/ux/UX-E40-wizards-porteur/EPIC.md` (section « Volet serveur »). Données : tous les noms et montants sont fictifs.

**Suite de** `docs/lld/parcours-portes-serveur.md` (UX-E35, déjà développé : `inscrireDecision`, `replanifierPoint`, dossier de porte, « Proposer », dépôt du dossier présenté, réouverture), `docs/lld/demandes-budgetaires.md` (UX-E39, développé) et `docs/lld/consomme-decisions-serveur.md` (UX-E36 : `modulerTrimestres`, atterrissage). Rien de ces LLD n'est refait ici : on ne décrit que ce qui manque derrière les trois wizards.

Références (captures des maquettes HTML, JPEG légers) :

| Création, étape 1 | Création, étape 3 |
|---|---|
| ![Création 1](images/wizards-porteur-serveur/creation-1-quoi.jpg) | ![Création 3](images/wizards-porteur-serveur/creation-3-combien.jpg) |

| Porte A, chiffrage | Porte A, complexité | Porte A, architecture simple |
|---|---|---|
| ![A chiffrage](images/wizards-porteur-serveur/porte-a-2-chiffrage.jpg) | ![A complexité](images/wizards-porteur-serveur/porte-a-3-complexite.jpg) | ![A archi](images/wizards-porteur-serveur/porte-a-4-archi.jpg) |

| Porte B, chiffrage | Porte B, charge transverse | Porte B, lots |
|---|---|---|
| ![B chiffrage](images/wizards-porteur-serveur/porte-b-1-chiffrage.jpg) | ![B charge](images/wizards-porteur-serveur/porte-b-2-charge.jpg) | ![B lots](images/wizards-porteur-serveur/porte-b-3-lots.jpg) |

| Porte B, note de cadrage | Porte B, avis | Porte B, inscription |
|---|---|---|
| ![B cadrage](images/wizards-porteur-serveur/porte-b-4-cadrage.jpg) | ![B avis](images/wizards-porteur-serveur/porte-b-8-avis.jpg) | ![B inscription](images/wizards-porteur-serveur/porte-b-9-inscription.jpg) |

## 0. En bref

- **Le front ne calcule plus rien.** Tout ce que les wizards affichent « Cadre propose », « Cadre en déduit », « calculée », « Inscriptions jusqu'au » vient d'une lecture servie. Le front affiche et envoie.
- **Une lecture de préparation par porte** (`GET /initiatives/:id/gate-preparation?porte=a|b`) sert, pour chaque étape, les **défauts proposés** et les **calculs** (chiffrage, charge transverse, lots et charge d'équipe, complexité, applications proposées, séances avec date limite). Elle n'écrit rien. Les étapes et leur état restent ceux de la lecture des revues (`attendus`), déjà servie : on ne la double pas.
- **Une lecture d'aperçu de création** (`POST /initiatives/creation-preview`) sert le titre voisin, les applications proposées et la place sur coût × valeur, à partir d'un brouillon jamais enregistré.
- **Des commandes atomiques** remplacent les enchaînements du front : un chiffrage = **une** écriture sous **une** empreinte (`chiffrerInitiative`) ; les lots proposés = une écriture (`ajouterLots`) ; la création = une écriture (`creerInitiative` étendue). Plus de relecture de l'empreinte entre deux commandes, plus d'initiative à moitié créée.
- **Ce que le front range aujourd'hui en commentaire** (charge transverse, architecture simple, note de cadrage) devient une **donnée** de l'initiative, que l'attendu de la porte sait lire.
- **Cohérence budget ↔ charge des équipes** (signalé par le porteur le 18 décembre) : aujourd'hui deux calculs séparés qui ne se parlent pas (§ 2.7). La charge des équipes suit le budget, et l'écart est un signal servi, jamais bloquant.
- **Le code écrit, l'assistant propose** : « Remplir avec l'assistant » ne remplit que l'écran ; rien n'est écrit sans « Enregistrer et continuer ».
- **Conversion** : aucun champ existant ne change de forme ; champs nouveaux vides par défaut ; paramètres nouveaux avec défauts. Rien à convertir (§ 6).
- **Découpage** : 8 étapes (§ 7). Sept questions au porteur (§ 8), posées une à la fois.

## 1. Inventaire de ce que les wizards simulent

Fichiers : `front/app/components/preparation/CreerOpportunite.vue` (création), `PreparationPorte.vue` (portes A et B), `utils/preparation-porte.ts`.

| # | Simulé (front) | Où | Ce qui manque au serveur | Remplacé par |
| --- | --- | --- | --- | --- |
| S1 | **Titre voisin** : une initiative qui partage un mot de 5 lettres avec le titre (`voisine`) | `CreerOpportunite.vue` | Le rapprochement des doublons (UX-E24) ne juge que des initiatives **existantes** | `apercuCreation.voisines` (§ 4.10) |
| S2 | **Applications proposées par Cadre** : nom qui partage un mot avec titre ou description ; porte A : « Cadre propose aussi le Dossier administratif, qui échange avec le portail » absent | `CreerOpportunite.vue` (`applisProposees`), `PreparationPorte.vue` (étape archi) | Une proposition calculée (mots et synonymes, échanges des graphes C1) | `apercuCreation.applications`, `preparation.archi.proposees` (§ 4.10, 4.1) |
| S3 | **Place sur coût × valeur** : milieu de fourchette fixe (`MILIEU_K`), quadrant au seuil fixe 300 k€ | `CreerOpportunite.vue` (`quadrant`) | La règle du serveur existe (`quadrantCoutValeur`, médiane basse de la campagne) mais n'est servie que pour les initiatives existantes | `apercuCreation.placement` (§ 4.10) |
| S4 | **Création en 2 + n commandes** (`creerInitiative`, puis `gererLien` par enjeu et par application, `noterValeur`, `repondreQualification` par réponse) : une panne au milieu laisse une initiative à moitié créée | `CreerOpportunite.vue` (`creer`) | Une création en une écriture | `creerInitiative` étendue (§ 4.11) |
| S5 | **Macro-chiffrage porte A** : fourchette de la taille en dur dans les fichiers de langue ; « Cadre en déduit 137,5 k€ par trimestre, ≈ 390 j/h » absent | `PreparationPorte.vue` (étape chiffrage A) | Barème des tailles (k€) par client ; build par trimestre et j/h servis | `preparation.chiffrage` (§ 2.1, 4.1) |
| S6 | **Chiffrage porte B en 4 commandes** (`definirSousEnveloppes`, `definirRunInitiative`, `definirDemarrage` **sans empreinte**, `modulerTrimestres`), l'empreinte relue par `lireAtterrissage` avant chacune (8c661084) ; ligne unique recalée au build côté front | `PreparationPorte.vue` (`enregistrer`, cas `chiffrage`) | Une commande atomique contrôlée par une seule empreinte ; répartition par trimestre d'un chiffrage initial (pas une modulation après relevé) | `chiffrerInitiative` (§ 4.2) |
| S7 | **Écart à la porte A** (« +35 k€, +13 % ») et « la durée passe de 2 à 3 » calculés au front | idem (`ecartA`, `dureeGrille`) | Référence porte A servie (instantané de la revue A tranchée, sinon chiffrage courant) | `preparation.chiffrage.reference`, `ecart` (§ 4.1) |
| S8 | **Charge transverse** : 15 % en dur, conversion `build × % ÷ TJM du portefeuille` (le serveur convertit au **TJ transverse**), enregistrée **en commentaire** | `PreparationPorte.vue` (`jhConverti`, cas `charge`) | Total proposé = somme des fonctions transverses de l'exercice ; saisie d'un seul total (ou de jours) répartie sur les fonctions | `preparation.chargeTransverse` + `definirChargeTransverse` (§ 2.3, 4.3) |
| S9 | **Lots proposés** (« Pilote » + « Déploiement » à la suite, première équipe du portefeuille) | `PreparationPorte.vue` (`preparerEtape`, cas `lots`) | Proposition servie | `preparation.lots.proposes` (§ 4.1) |
| S10 | **Taux de charge des lots** : 60 j/personne/trimestre, TJM du portefeuille, part interne, **le projet seul** (les autres projets de l'équipe ignorés) | `PreparationPorte.vue` (`chargeLots`) | La charge des équipes existe (`chargeDesEquipes`) mais pour la Roadmap, sans budget ; aucun aperçu sur des lots non enregistrés | `previsualiserChargeLots` (§ 4.4) |
| S11 | **Enregistrement des lots** : un `ajouterLot` par lot, en boucle ; le porteur signale (18 déc.) que l'enregistrement ne marche pas (corrigé côté front dans un autre fil) | `PreparationPorte.vue` (cas `lots`) | Ajout de plusieurs lots en une écriture, contrôlés ensemble | `ajouterLots` (§ 4.5) |
| S12 | **Cohérence budget ↔ charge des équipes** : jamais vérifiée (porteur, 18 déc.) | — | Voir § 2.7 | `coherenceCharge` (§ 4.6) |
| S13 | **Complexité porte A** : score des trois réponses au front (`complexiteDeduite`), réponses non gardées, puis `validerComplexite` ; `proposerComplexite` appelle l'assistant à chaque ouverture | `PreparationPorte.vue` | Règle déterministe paramétrée, réponses gardées | `repondreComplexite` (§ 2.4, 4.7) |
| S14 | **Architecture simple** : applications ajoutées par `gererLien`, « ce qui est nouveau » **ignoré**, les trois lignes **en commentaire**, schéma non déposé | `PreparationPorte.vue` (cas `archi`) | Une description d'architecture simple sur l'initiative | `decrireArchitectureSimple` (§ 2.5, 4.8) |
| S15 | **Note de cadrage** : périmètre et hors périmètre **en commentaire** ; l'attendu `cadrage` ne se coche qu'avec un lien de document | `PreparationPorte.vue` (cas `cadrage`) | Une note de cadrage saisie dans Cadre, lue par l'attendu | `redigerNoteCadrage` (§ 2.6, 4.9) |
| S16 | **« Remplir avec l'assistant »** : bouton inerte (« Simulé ») | idem | Proposition du périmètre, des enjeux visés et du hors périmètre depuis le document déposé et la qualification | `proposerNoteCadrage` (§ 4.9) |
| S17 | **« Inscriptions jusqu'au… »** : 7 jours avant la séance, au front, avec « (date limite simulée) » | `PreparationPorte.vue` (`sousLigneSeance`) | Date limite d'inscription servie par séance | `SeancePossibleVue.limiteInscription` (§ 2.2, 4.12) |
| S18 | **« Demander l'inscription »** (porte B sans avis rendu) : le libellé change, mais la commande est la même que « Inscrire » (`modifierRevue`) | `PreparationPorte.vue` (`libelleSuivant`, `inscrire`) | Rien, ou une demande validée par la gouvernance (Q5) | § 4.13 |
| S19 | **Rappel valeur et complexité** à l'inscription B : état lu au front sur `notesDeDepart` | `PreparationPorte.vue` (`groupesB`) | État servi | `preparation.rappels` (§ 4.1) |

**Déjà réel, rien à écrire** : étapes et état des attendus (`GET /initiatives/:id/reviews`, `attendus`), création de la revue (`preparerRevue`), inscription d'une porte (`modifierRevue` avec la séance), demande d'avis de la Design Authority (`demanderAvisArchitectureRevue`, `avisPrealable.seancesPossibles`), documents de gouvernance par lien (`definirDocumentGouvernance`), valeur (`noterValeur`), origine (`modifierObjet`), enjeux visés (`gererLien` `sert`), dossier de porte généré (`preparerDossierRevue`), TJM résolu (`GET /daily-rates`), quadrant coût × valeur (`domaine/budget-cout-valeur.ts`), score de doublon (`domaine/rapprochement.ts`), proposition de qualification citée (`proposerQualification`).

## 2. Modèle cible

### 2.1 Barème des tailles (paramètre, par client) — Q6

`parametrage/budget.yaml` gagne `tailles` (k€), défauts de la maquette :

```yaml
tailles:            # bornes en euros ; la taille T-shirt est le libellé de l'échelle WSJF (XS=1, S=2, M=3, L=5, XL=8)
  XS: { min: 0,         max: 50000,   propose: 30000 }
  S:  { min: 50000,     max: 150000,  propose: 100000 }
  M:  { min: 150000,    max: 400000,  propose: 275000 }
  L:  { min: 400000,    max: 1000000, propose: 700000 }
  XL: { min: 1000000,   max: null,    propose: 1300000 }
```

`propose` : le montant que Cadre propose (milieu de la fourchette, ou au-dessus pour XL). Il n'est **jamais écrit** sans un clic : il sert au défaut du chiffrage de la porte A et à la place sur coût × valeur à la création. Validation : bornes croissantes, `propose` dans la fourchette. Fichier client sans la clé : défauts.

### 2.2 Date limite d'inscription d'une séance (paramètre + champ facultatif)

- `parametrage/instances.yaml` (ou la section existante des types d'instance) gagne `delaiInscriptionJours` par type d'instance : défaut **7** (comité d'investissement, Design Authority, comité MEP, comités DSI et portefeuille).
- `Instance.limiteInscription: DateIso | null` (défaut nul, omis du fichier quand nul) : surcharge pour une séance (saisie par l'architecte à la planification).
- **Calculée** : `limiteInscription(seance) = seance.limiteInscription ?? seance.date − delai` ; `inscriptionsCloses = aujourdhui > limite`. Fonction pure du domaine `limiteInscriptionSeance`.
- Effet d'une inscription après la date : Q4.

### 2.3 Charge transverse d'une initiative (rien de nouveau dans le modèle) — Q7

Le modèle existe : fonctions transverses de l'exercice (`transverses: { code, pourcentage }`), surcharge par initiative `transversesPct: Record<code, %>`, conversion au **TJ transverse** (`chargeTransverse`, RG-BUD-14). Le wizard montre **un seul** pourcentage (« 15 % ») et un nombre de jours. Règle nouvelle, fonction pure `repartirTotalTransverse(total, fonctions)` :

- total proposé = somme des pourcentages des fonctions actives de l'exercice (surcharges comprises) ;
- un total saisi T est réparti au prorata des pourcentages de l'exercice (somme exacte, arrondi au dixième, reste sur la plus grosse fonction) ; un exercice sans fonction transverse refuse (`aucune_fonction_transverse`) ;
- des jours saisis J sont convertis en total : `T = J × TJ transverse ÷ base` (base = coût total accompagnement compris, comme RG-BUD-14), puis répartis ;
- l'attendu `charge_transverse` reste « fourni dès que le coût est saisi » (inchangé) : la charge a toujours une valeur, celle de l'exercice.

### 2.4 Complexité calculée sur trois réponses — Q2

- `Initiative.complexiteReponses: { applications: 'une' | 'deux_trois' | 'plus', donneesSensibles: 'oui' | 'non' | 'nsp', technologieNouvelle: 'oui' | 'non' | 'nsp', par, le } | null` (défaut nul, omis).
- `parametrage/validation.yaml` gagne `complexite.bareme` : points par réponse (défauts de la maquette : `plus` 2, `deux_trois` 1, `une` 0 ; `oui` 2, `nsp` 1, `non` 0) et seuils vers les codes paramétrés (`complexites`) : défaut `simple` ≤ 1, `moyenne` ≤ 3, `complexe` au-delà. Un code de seuil absent de `complexites` est refusé à la lecture du paramétrage.
- Règle `avisArchitectureRequis` (servie, pas stockée) : données sensibles `oui` **et** plus d'une application → « un avis d'architecture sera demandé avant la porte B » (texte de la maquette). Simple signal : le prérequis de la porte B est déjà l'avis d'architecture.
- **Pré-réponse servie** (jamais écrite) : `applications` déduite du nombre de liens `touche` de l'initiative (0 ou 1 → `une`, 2-3 → `deux_trois`, plus → `plus`) ; les deux autres sans pré-réponse (« je ne sais pas » n'est pas présumé).
- `proposerComplexite` (assistant) reste pour la fiche ; le wizard ne l'appelle plus.

### 2.5 Architecture simple (porte A)

`Initiative.architectureSimple: { nouveautes: ('marche' | 'developpement' | 'materiel')[] (0-3, sans doublon), insertion: string (1-600), schema: NomPieceJointe | null, par, le } | null` (défaut nul, omis).

- Applications touchées : **liens `touche` existants** (rien de dupliqué), ajoutés dans la même écriture que la description.
- Schéma : une pièce jointe déjà déposée sur l'initiative (image ou pptx, bornes du lecteur de documents), désignée par son nom.
- Attendu `archi_simple` : aujourd'hui `fourni` sur avis favorable, `partiel` avec réserves. **Ajout** : `partiel` dès qu'une description existe (le porteur a fait sa part ; l'architecte n'a pas encore rendu). La règle de « fourni » ne change pas.
- « Demander l'aide d'un architecte » : commande existante `demanderAvisArchitectureRevue` ; la description est jointe à la demande (champ `contexte` de la décision d'avis, repris de `insertion`).

### 2.6 Note de cadrage saisie dans Cadre (porte B) — Q3

`Initiative.noteCadrage: { perimetre: string (1-2000), horsPerimetre: string (0-1000), par, le, origine: 'personne' | 'assistant' } | null` (défaut nul, omis).

- Enjeux visés : **liens `sert` existants** vers des enjeux opérationnels (rien de dupliqué), écrits dans la même commande.
- Attendu `cadrage` : aujourd'hui `fourni` si un document de cadrage est lié. **Proposé** : `fourni` aussi quand la note a un périmètre **et** au moins un enjeu visé ; `partiel` si l'un des deux manque (Q3).
- Le dossier de porte B (`preparerDossierRevue`) reprend la note (périmètre, enjeux visés, hors périmètre) dans sa diapositive de cadrage.

### 2.7 Cohérence entre le budget de l'initiative et la charge de ses équipes — Q1

**Constat (code de `lot/mobile-pwa`)** : deux calculs qui ne se parlent pas.

| Calcul | Où | Ce qu'il compte |
| --- | --- | --- |
| Charge interne du budget | `domaine/budget-montants.ts` `chargeInterne` (RG-BUD-13), servi par `GET /budget/initiatives/:id` (`chargeInterne`, `chargeExercice`) | build × part interne ÷ TJ, par trimestre du phasage |
| Charge des équipes (Roadmap) | `domaine/equipes.ts` `chargeDesEquipes`, appelé par `requetes/roadmap-vues.ts` | **1 ETP par lot actif** (ou `chargeJh` du lot avec l'extension Capacité), **sans le budget** : `chargeBudgetEtp` existe dans le domaine mais n'est pas branché (« le lien avec le Budget est prévu plus tard », `roadmap-vues.ts` l. 136) |

Conséquences : un projet de 300 k€ et un projet de 30 k€ sur un lot d'un trimestre chargent leur équipe pareil ; un lot posé hors du calendrier du budget charge une équipe sans un euro ; un build sans lot ni équipe ne charge personne ; le wizard affiche un troisième calcul (S10).

**Modèle cible** : une seule source, le budget.

- La charge d'une initiative au trimestre (ETP) = sa charge interne budgétaire du trimestre ÷ jours productifs du trimestre (`chargeInterne(...).etp`, déjà calculé). Elle est versée aux équipes **par ses lots actifs** du trimestre, au prorata de leurs jours estimés, sinon à parts égales : c'est exactement `chargeDesEquipes` avec `chargeBudgetEtp` (déjà écrit, déjà testé). Sans Budget, ou initiative sans chiffrage : comportement actuel (1 ETP par lot).
- **Signal de cohérence** (fonction pure `coherenceCharge(initiative, montants, lots)`, servie, jamais bloquante), par trimestre du phasage :
  - `charge_sans_lot` : le budget porte de la charge interne sur un trimestre où aucun lot n'est actif (la charge tombe sur le lot implicite ou nulle part) ;
  - `lot_sans_budget` : un lot actif sur un trimestre sans build (le lot ne charge personne, ou charge en dehors du budget) ;
  - `charge_sans_equipe` : charge versée à un lot sans équipe (ni la sienne, ni celle de l'initiative) ;
  - `estimation_ecart` (extension Capacité seulement) : la somme des `chargeJh` des lots s'écarte de plus de **20 %** de la charge interne du budget sur toute la durée.
  - Chaque signal porte les trimestres et les lots concernés, et un geste proposé (« Caler les lots sur le calendrier du budget », « Affecter une équipe », « Revoir le chiffrage »), qui renvoie aux commandes existantes.
- Où il apparaît : étape « Lots » du wizard de porte B (aperçu, § 4.4), lecture budget de l'initiative (Planning et budget), cellule de la Roadmap capacitaire (infobulle). Une seule fonction, trois lectures.

## 3. Droits vérifiés par le serveur

| Geste | Qui | Contrôle en plus |
| --- | --- | --- |
| Lire la préparation d'une porte | qui peut lire l'initiative | Montants masqués sans le droit de les voir (comme la lecture des revues) ; séances proposées filtrées comme aujourd'hui. |
| Aperçu de création | `creerInitiative` (architecte, porteur) | N'écrit rien. Voisines : **seules les initiatives que l'appelant peut lire** sont comparées et rendues (même filtre que `listerObjets`) ; applications : idem. Texte borné (titre 200, description 2000). |
| `creerInitiative` étendue | architecte, porteur | Porteur posé = la personne de l'annuaire de l'appelant (correctif C12 gardé) ; enjeux et applications existants et visibles ; tout ou rien. |
| `chiffrerInitiative`, `definirChargeTransverse` | architecte, porteur de la sienne (`SIENNES`, comme les commandes du budget) | Empreinte **obligatoire** ; exercice modifiable ; initiative non finale. |
| `ajouterLots`, aperçu de charge | architecte, porteur de la sienne | Empreinte obligatoire pour l'écriture ; équipes actives connues ; aperçu sans écriture, charge des autres projets **agrégée** par équipe (aucun nom d'initiative hors périmètre). |
| `repondreComplexite`, `decrireArchitectureSimple`, `redigerNoteCadrage` | architecte, porteur de la sienne | Empreinte ; initiative non finale ; revue de la porte non tranchée (sinon `revue_tranchee`). |
| `proposerNoteCadrage` | idem | N'écrit rien ; l'assistant ne reçoit que la fiche, la qualification et le texte du document que l'appelant peut lire ; texte du document = donnée non fiable, délimitée par l'adaptateur ; extraits cités vérifiés par le code. |

## 4. Lectures et commandes

Conventions : chemins REST en anglais (`docs/api/chemins.md`), geste métier en dernier segment, noms de commandes et champs en français. Chaque commande est ajoutée à `chemins.ts`, au catalogue d'API (OpenAPI depuis zod) et à `commandes-assistant.ts`.

### 4.1 `lirePreparationPorte` (nouvelle lecture)

`GET /initiatives/:id/gate-preparation?porte=a|b` — n'écrit rien. Ne refait pas la lecture des revues : elle sert ce que les étapes **proposent et calculent**.

```ts
type PreparationPorteVue = {
  porte: 'a' | 'b'; revue: RevueIniId | null; empreinte: string            // empreinte de l'initiative, à renvoyer avec chaque commande
  chiffrage: {
    taille: TailleMacro | null; fourchette: { min: number; max: number | null } | null
    propose: { build: number; run: number | null } | null                   // porte A : milieu du barème si aucun coût saisi ; jamais écrit
    reference: { build: number; run: number | null; demarrage: Trimestre | null; duree: number | null } | null  // porte B : chiffrage de la porte A (instantané), sinon courant
    courant: { build: number; run: number | null; demarrage: Trimestre | null; duree: number | null; sousEnveloppes: SousEnveloppe[]; repartition: { trimestre: Trimestre; montant: number }[] }
    deduit: { parTrimestre: number; jh: number; tj: number; tjOrigine: OrigineTjm }   // « Cadre en déduit »
  }
  chargeTransverse: { propose: number; courant: number; jh: number; tjTransverse: number; fonctions: { code: string; pourcentage: number }[]; exercice: ExerciceId | null }
  lots: { existants: LotVue[]; proposes: LotPropose[]; equipesProposees: { code: string; libelle: string; personnes: number; groupe: GroupeChoixEquipe }[] }
  complexite: { preReponses: Partial<ReponsesComplexite>; reponses: ReponsesComplexite | null; calculee: CodeParametre | null; avisArchitectureRequis: boolean }
  architecture: { touchees: AppId[]; proposees: ApplicationProposee[]; description: ArchitectureSimple | null }
  cadrage: { note: NoteCadrage | null; enjeuxVises: EnjeuId[]; documentDepose: { nom: string } | null; assistant: boolean }
  seances: { porte: SeancePossibleVue[]; avis: SeancePossibleVue[] }    // avec limite d'inscription (§ 4.12)
  rappels: { valeur: StatutAttendu; complexite: StatutAttendu }          // inscription B (S19)
  coherence: SignalCoherence[]                                            // § 2.7
}
```

- `lots.proposes` (règle de la maquette, fonction pure `proposerLots`) : sans lot existant, deux lots à la suite sur la durée du budget (« Pilote » 1 trimestre au démarrage, « Déploiement » sur le reste, au moins 1 trimestre), confiés à la première équipe active du portefeuille (`choixEquipes`, groupe `portefeuille`) ; avec des lots existants : aucun.
- Une section dont l'extension est inactive (Budget, Capacité, Architecture) est rendue `null`.

### 4.2 `chiffrerInitiative` (nouvelle, atomique)

`PATCH /budget/initiatives/:id/estimate`

```ts
{ id, empreinte /* obligatoire */, exercice?, build?: number /* porte A : une ligne */, sousEnveloppes?: SousEnveloppe[] /* porte B, exclusif de build */,
  run?: RunInitiative | null, demarrage?: Trimestre | null, dureeTrimestres?: DureeTrimestres, repartition?: { trimestre, montant }[] }
```

- **Une** garde (`modifierInitiative`, empreinte comparée une fois), **une** écriture, **une** ligne d'historique « Chiffrage ». Les transformations réutilisées dans l'ordre : sous-enveloppes (avec `alloueApresRechiffrage`, RG-AJU-09), run, calendrier (`calendrierApres`, avec l'étalement et les exercices clos), répartition.
- `build` (porte A) : si l'initiative a **une** sous-enveloppe, son montant devient `build` (nature et source gardées) ; sans sous-enveloppe, une ligne `capex, interne`, sans libellé ; plusieurs sous-enveloppes : refus `build_ambigu` (le wizard de porte A les montre et renvoie à la fiche). Plus de recalage au front.
- `repartition` (porte B, « case par case ») : trimestres contigus, somme = build (sinon `repartition_somme`, avec la somme attendue), le premier trimestre non nul fixe `demarrage`, le nombre de trimestres fixe la durée (« la durée passe de 2 à 3 »). Elle est écrite dans `modulation` (le champ du phasage de UX-E36) : c'est un phasage prévu, avant tout relevé ; une répartition sur un trimestre déjà relevé est refusée (`trimestre_releve`), comme `modulerTrimestres`.
- `definirSousEnveloppes`, `definirRunInitiative`, `definirDemarrage`, `modulerTrimestres` restent pour la fiche. `definirDemarrage` appelée **sans** empreinte par le wizard aujourd'hui : le wizard n'appelle plus que `chiffrerInitiative`.

### 4.3 `definirChargeTransverse` (nouvelle)

`PATCH /budget/initiatives/:id/cross-functional-load` — `{ id, empreinte, exercice?, pourcentage?: 0..100 | jours?: 0..100000 }` (exactement un des deux). Répartit par `repartirTotalTransverse` (§ 2.3) et écrit `transversesPct` (même champ que `definirTransversesInitiative`, qui reste pour la saisie par fonction). Rend la répartition et les j/h.

### 4.4 `previsualiserChargeLots` (nouvelle lecture, n'écrit rien)

`POST /initiatives/:id/work-packages/load-preview` — `{ lots: { titre, demarrage?, dureeTrimestres, equipe? }[] (1-20) }` (lots à créer ; les lots existants sont repris d'office).

- Calcule `chargeDesEquipes` sur **toutes** les initiatives visibles de la fenêtre, l'initiative remplacée par sa version avec les lots proposés, **avec** `chargeBudgetEtp` (§ 2.7, après Q1).
- Rend, par équipe concernée et par trimestre : `chargeProjet`, `chargeAutres` (agrégée), `capacite` (personnes), `taux` (`tauxDeCharge`), `niveau` (`niveauDeCharge`) ; `surcharge` (au moins un trimestre rouge) ; `coherence` (§ 2.7) sur la version proposée.
- Remplace les 60 j/personne et le TJM du portefeuille du front par les jours productifs de l'exercice et le TJ du serveur.

### 4.5 `ajouterLots` (nouvelle, atomique)

`POST /initiatives/:initiative/work-packages/batch` — `{ initiative, empreinte, lots: { titre, demarrage?: Trimestre | 'a_la_suite', dureeTrimestres, equipe? }[] (1-20) }`.

- `a_la_suite` : le lot démarre au trimestre qui suit la fin du lot précédent de la liste (règle de la maquette, aujourd'hui `debutLot` au front).
- Mêmes règles par lot que `ajouterLot` (identifiants `INI-xxx-Ln` à la suite, statut `planifie`, durée de l'initiative au moins la somme des lots, `tailleApresChangementDeLots`) ; **tout ou rien** ; une ligne d'historique.
- `ajouterLot` reste pour la fiche.

### 4.6 Cohérence budget ↔ charge (lecture)

- `coherence: SignalCoherence[]` ajouté à `lirePreparationPorte` (§ 4.1), à `previsualiserChargeLots` (§ 4.4) et à la lecture budget de l'initiative (`GET /budget/initiatives/:id`).
- `SignalCoherence = { code: 'charge_sans_lot' | 'lot_sans_budget' | 'charge_sans_equipe' | 'estimation_ecart', trimestres: Trimestre[], lots: LotId[], ecartPct?: number, geste: 'caler_lots' | 'affecter_equipe' | 'revoir_chiffrage' }`.
- Roadmap capacitaire : `chargeBudgetEtp` branché dans `roadmap-vues.ts` (Q1). Le commentaire « prévu plus tard » est retiré.

### 4.7 `repondreComplexite` (nouvelle)

`POST /initiatives/:id/answer-complexity` — `{ id, empreinte, reponses: ReponsesComplexite }`. Écrit `complexiteReponses`, calcule le code par le barème (§ 2.4) et l'écrit **dans `complexite`** (validée : le clic du porteur sur « Enregistrer et continuer » est la validation, comme `validerComplexite`), avec `complexiteValidePar` = l'appelant. Rend `{ complexite, avisArchitectureRequis }`. Code calculé absent de `complexites` (paramétrage incohérent) : refus `complexite_hors_liste`, rien n'est écrit.

### 4.8 `decrireArchitectureSimple` (nouvelle)

`PATCH /initiatives/:id/simple-architecture` — `{ id, empreinte, nouveautes, insertion, schema?: nom de pièce jointe | null, applications?: { ajouter: AppId[]; retirer: AppId[] } }`. Une écriture : description (§ 2.5) et liens `touche` (nature `modifie` par défaut, comme le front). Application inconnue ou invisible : `application_inconnue`.

### 4.9 Note de cadrage : `redigerNoteCadrage` et `proposerNoteCadrage`

- `PATCH /initiatives/:id/scoping-note` — `{ id, empreinte, perimetre, horsPerimetre, enjeux: { ajouter: EnjeuId[]; retirer: EnjeuId[] }, origine?: 'personne' | 'assistant' }`. Une écriture : note (§ 2.6) et liens `sert` (enjeux opérationnels actifs seulement, `enjeu_inconnu` sinon). `origine: 'assistant'` quand la personne garde la proposition (trace de saisie UX-E32 : « Saisi par la personne », origine assistant en infobulle).
- `POST /initiatives/:id/scoping-note/propose` — `{ id, document?: nom de pièce jointe }` (défaut : la dernière pièce jointe lisible de l'initiative). **N'écrit rien**. Usage d'assistant nouveau `note_cadrage`. Entrée : fiche (titre, description, catégorie, sponsor), réponses de qualification validées (dont `perimetre`, `enjeu`), arbre des enjeux opérationnels actifs (codes, titres), passages du document (lecteur existant, bornes existantes). Sortie validée par schéma, jamais réparée : `{ perimetre: { texte, extrait }, horsPerimetre: { texte, extrait } | null, enjeux: { id, extrait }[] (0-3) }`. Le code vérifie chaque extrait dans la source (comme `proposerQualification`, extrait introuvable = proposition écartée) et chaque enjeu dans l'arbre. Dégradé (assistant inactif ou en échec, aucun document) : `{ degrade: true }` et le message « saisissez la note à la main ».

### 4.10 `apercuCreation` (nouvelle lecture, n'écrit rien)

`POST /initiatives/creation-preview` (POST car brouillon dans le corps, rien n'est créé) — `{ titre (1-200), description? (2000), portefeuille?, sponsor?, applications?: AppId[], enjeux?: EnjeuId[], taille?: 1|2|3|5|8, notes?: { axe: 1..5 } }`.

- `voisines` : les initiatives visibles, non finales, comparées au brouillon par le **même score** que les doublons (`POIDS_DOUBLONS`, `SEUIL_DOUBLON` : applications, enjeu, portefeuille, sponsor, mots du titre). Les 3 premières au-dessus du seuil, avec `proximite` et `raisons` ; en dessous du seuil mais avec un mot significatif commun au titre : rendue en `peu` si aucune autre (la maquette prévient dès le titre). Rien n'est enregistré dans les paires.
- `applications` (S2) : au plus 3 applications visibles non choisies, par ordre de score : mots significatifs communs entre titre + description et nom + description de l'application, synonymes du référentiel (`synonymes.ts`) compris ; puis, quand des applications sont choisies, celles qui **échangent** avec elles dans leur graphe C1 (`echanges` d'un élément `systeme_externe` rattaché à une application). Chaque proposition dit sa raison (`mots` ou `echange_avec`, avec l'application). La même fonction sert `preparation.architecture.proposees` (porte A).
- `placement` (S3) : coût = `tailles[taille].propose` (§ 2.1), valeur = moyenne des notes ; quadrant par `quadrantCoutValeur` contre la médiane basse des coûts de la campagne de l'exercice par défaut (portefeuille du brouillon, sinon toute la campagne) ; rend aussi le nuage des points du portefeuille (coût, valeur, sans titre ni identifiant). Sans taille ou sans note : `placement: null` et la raison (`taille_manquante`, `valeur_manquante`).

### 4.11 `creerInitiative` étendue (création en une écriture)

Entrée existante (`titre`, `categorie`, `sponsor`, `portefeuille`, `dateSouhaitee`, `dureeTrimestres`, `corps`) plus, facultatifs : `enjeux: EnjeuId[] (0-3)`, `applications: AppId[] (0-20)`, `valeur: { notes, taille, valeurAttendue }`, `qualification: { question, reponse }[]` (réponses validées, source `saisie`), `origine: { idee: IdeId } | null` (entrée « Incorporer » à venir, champ réservé, non lu en V1).
- Tout est validé **avant** l'écriture ; une seule écriture, une ligne d'historique « Créée par le wizard » ; tout ou rien. Mêmes règles que `gererLien`, `noterValeur` et `repondreQualification` (fonctions de transformation réutilisées, pas réécrites).
- Les appels simples (formulaire « Modifier », chat, import) ne changent pas.

### 4.12 Séances : date limite d'inscription (S17)

`SeancePossibleVue` gagne `limiteInscription: DateIso` et `inscriptionsCloses: boolean` (§ 2.2), servis partout où elle est rendue (lecture des revues, `avisPrealable.seancesPossibles`, geste de décision, séance). Le libellé « (date limite simulée) » disparaît. Effet sur l'inscription : Q4.

### 4.13 « Demander l'inscription » (S18) — Q5

Aujourd'hui la porte B sans avis rendu s'inscrit comme les autres (`modifierRevue`), et la position de l'avis (avant ou après la séance, RG-REV-19) est déjà servie. Proposé : **pas de circuit de demande** ; le bouton dit « Inscrire au comité » et l'inscription montre « Avis de la Design Authority attendu le 21/01 ». Variante si le porteur veut la demande : une décision `porte` inscrite à l'état `soumise` sans `inscrit_a`, listée « à inscrire » pour la gouvernance (catégorie `porte_b` de la fenêtre « Inscrire un sujet », UX-E39), qui l'inscrit par `inscrireDecision`.

## 5. L'assistant propose, le code écrit

Un usage nouveau, `note_cadrage` (§ 4.9). Rien n'est écrit sans le clic « Enregistrer et continuer » ; les extraits sont vérifiés par le code ; le texte du document est une donnée non fiable. Les autres propositions des wizards (voisines, applications, lots, complexité, chiffrage) sont **calculées par le code**, sans assistant : reproductibles et testables.

## 6. Conversion des données

- Aucun champ existant ne change de forme. Champs nouveaux vides par défaut, omis du fichier quand vides : `Initiative.complexiteReponses`, `Initiative.architectureSimple`, `Initiative.noteCadrage`, `Instance.limiteInscription`. Paramètres nouveaux avec défauts : `budget.tailles`, `validation.complexite.bareme`, `delaiInscriptionJours` par type d'instance. **Rien à convertir.**
- Commentaires déjà écrits par les wizards (« Charge transverse : … », « Architecture simple : … », « Note de cadrage … ») : laissés tels quels (historique), pas repris en champ : le jeu de démonstration ne les contient pas.
- `jeu.json` et scénarios de la maquette : INI-024 (créée par le scénario du wizard) reçoit une note de cadrage et des réponses de complexité pour la capture ; une séance avec `limiteInscription` passée sert à montrer « inscriptions closes ». Un document de cadrage fictif (`maquette/fixtures/note-cadrage-fictive.docx`, généré par le code de test) sert à jouer « Remplir avec l'assistant ». Seeds Lumenor et Hélianthe : rien.
- Branchement de `chargeBudgetEtp` (Q1) : les taux de charge de la Roadmap capacitaire **changent** pour les initiatives chiffrées. Pas de donnée à convertir, mais les tests de la Roadmap et les captures de référence de cet écran sont à refaire.

## 7. Découpage en étapes

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| W1 Domaine | barème des tailles, `repartirTotalTransverse`, barème de complexité, `limiteInscriptionSeance`, `proposerLots`, `coherenceCharge`, `proposerApplications`, attendus `archi_simple` (partiel sur description) et `cadrage` (note, après Q3) | domaine : chaque règle, bornes, arrondis, paramétrage refusé |
| W2 Chiffrage | `chiffrerInitiative` (porte A et B, répartition), `definirChargeTransverse`, chemins | application : une écriture, empreinte périmée refusée, `build_ambigu`, `repartition_somme`, exercice clos, RG-AJU-09 conservée |
| W3 Lots et charge | `ajouterLots`, `previsualiserChargeLots`, `coherence` servie, `chargeBudgetEtp` branché dans la Roadmap (après Q1) | application : tout ou rien, `a_la_suite` ; requête : charge des autres agrégée, surcharge, signaux ; Roadmap : taux avec budget |
| W4 Porte A | `lirePreparationPorte` (A et B), `repondreComplexite`, `decrireArchitectureSimple` | requête : défauts proposés, montants masqués ; application : complexité calculée et validée, liens `touche` |
| W5 Cadrage | `redigerNoteCadrage`, `proposerNoteCadrage` (usage `note_cadrage`) | adaptateur factice : sortie invalide, extrait introuvable, indisponible ; application : liens `sert`, origine |
| W6 Création | `apercuCreation`, `creerInitiative` étendue | requête : voisines filtrées par visibilité, applications proposées, placement ; application : tout ou rien |
| W7 Séances | `limiteInscription` (paramètre, champ, lectures), effet après Q4 ; « Demander l'inscription » après Q5 | domaine + requête : limite calculée, surcharge par séance |
| W8 Front et relecture | wizards branchés sur les lectures et commandes, mentions « Simulé » retirées, calculs du front supprimés (`voisine`, `applisProposees`, `quadrant`, `MILIEU_K`, `jhConverti`, `chargeLots`, `JOURS_TRIMESTRE`, `complexiteDeduite`, `sousLigneSeance`, `debutLot`), captures comparées aux maquettes HTML ; relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | tests front des fichiers touchés, concordance maquette ↔ serveur |

Un seul travail serveur à la fois, étapes dans l'ordre, en Sonnet, sur feu vert du coordinateur ; branche poussée après chaque étape. W3 attend Q1, W5 attend Q3, W7 attend Q4 et Q5.

## 8. Questions ouvertes pour le porteur (une à la fois)

- **Q1 — Charge des équipes : suit-elle le budget ?** Proposé : oui, la charge d'une équipe vient du budget de l'initiative (part interne ÷ TJ), versée par les lots actifs ; l'écart entre budget et lots est un signal servi, jamais bloquant (§ 2.7). Alternative : garder 1 ETP par lot et seulement signaler l'écart.
- **Q2 — Complexité : la règle des trois réponses.** Proposé : barème au Paramétrage, défauts de la maquette (simple ≤ 1 point, moyenne ≤ 3, complexe au-delà ; « données de santé » libellé « données sensibles » hors hôpital) ; le clic du porteur vaut validation (§ 2.4).
- **Q3 — Une note de cadrage saisie dans Cadre suffit-elle pour l'attendu « Note de cadrage » ?** Proposé : oui, avec un périmètre et au moins un enjeu visé ; le document reste possible (§ 2.6).
- **Q4 — Inscription après la date limite.** Proposé : permise, marquée « hors délai » pour la gouvernance ; délai par défaut 7 jours par type d'instance, modifiable par séance (§ 2.2). Alternative : refusée après la date.
- **Q5 — Porte B sans avis de la Design Authority : inscrire ou demander ?** Proposé : inscrire directement, l'avis pouvant arriver avant la séance (§ 4.13). Alternative (maquette) : demande validée par la gouvernance.
- **Q6 — Chiffrage de la porte A prérempli depuis la taille ?** Proposé : oui, Cadre propose le milieu de la fourchette (barème par client au Paramétrage), à confirmer par le porteur, jamais écrit sans clic (§ 2.1).
- **Q7 — Charge transverse : un seul pourcentage ?** Proposé : un total (ou des jours) saisi dans le wizard, réparti par Cadre entre les fonctions transverses au prorata de l'exercice ; le détail par fonction reste dans Planning et budget (§ 2.3).
