# LLD — Revue d'engagement (portes A, B et revues intermédiaires)

> Epic : `backlog/ux/E21-revue-engagement/` (UX-E21 ; UX-E20 est pris par la fiche initiative refondue) · Rédigée le 13 décembre 2026 (Opus) à la demande du porteur · **Aucun code.**
> Sources : décisions du porteur du 13 décembre 2026 (fil « Évaluer l'usabilité de Cadre »), document « Cadre : problèmes d'usabilité et remédiations » (gouvernance G1 à G15, section 9 « Cases que Cadre peut cocher tout seul »), PNG figés `usabilite/avant-apres/01-frise-ou-on-en-est.png` et `onglet-5-gouvernance.png`.
> Travaux voisins lus, non modifiés : maquette de la fiche initiative refondue (UX-E20, frise et onglet Gouvernance) et synthèse budgétaire unique (PR 164).

## 0. En bref

Constat : le budget s'engage **par trimestre** (campagnes de période, « Planifiée Tn »), alors que la gouvernance ne valide **qu'une fois**, aux portes A et B de l'initiative. Rien ne permet de revalider un engagement en cours de projet.

Cible : **un seul objet, la revue d'engagement**, rangé dans l'initiative comme ses lots (`INI-001-E1`, `INI-001-E2`…). Il a trois types :

| Type | Ce que c'est | Combien |
| --- | --- | --- |
| `a` | Cadrage : l'actuelle porte A | une franchie au plus |
| `b` | Lancement de la réalisation : l'actuelle porte B | une franchie au plus |
| `intermediaire` | En cours de projet : redemander du budget, revalider un trimestre ou un lot, autre motif | autant que nécessaire |

Une revue peut être **liée à un lot, ou non**. Elle se passe **en séance** : sa date est celle de la séance choisie. Elle est tranchée, comme aujourd'hui, par une décision de type `porte` acceptée. Les attendus que Cadre peut constater se **cochent tout seuls**.

Ce qui ne change pas : le principe des deux portes A et B (codes fixes), la décision `porte` comme moyen de trancher, « rien ne bloque » (RG-GAT-04) avec la seule exception « on n'engage pas sans valeur » (RG-VPB-06), et **aucun calcul budgétaire** : la revue lit la synthèse budgétaire unique, elle n'en refait pas.

Décisions du porteur : § 6 (D1 à D16). Deux relectures de cohérence (fil « Évaluer l'usabilité de Cadre », fichier projet `usabilite/relecture-revue-engagement.md`, remarques A1 à E3 puis S1 à S11) sont intégrées. Reste ouverte : Q5 (lien au lot réservé à la revue intermédiaire), posée par le fil usabilité.

## 1. Inventaire de l'existant

### 1.1 Le modèle aujourd'hui

- `packages/domaine/src/validation.ts` (350 lignes) : cycle `validation` de l'initiative (`idee → avant_projet → en_realisation → livree`, plus `ajournee`, `abandonnee`) ; champ `portes: { a: PorteInitiative, b: PorteB }`. Une porte porte : `decision`, `issue` (`go`, `go_reserves`, `ajourne`, `no_go`), `franchieLe`, `prevue` (date **saisie à la main**, sans lien avec une séance), `instance`, `attendus[]` (déclarés). La porte B ajoute `avisArchi` et `avis`.
- Règles dans ce fichier : `validationApresPorte`, `appliquerIssuePorte`, `appliquerAvisAccepte`, `porteFranchie`, `porteBAtteinte`, `etatPorte` (`franchie`, `ajournee`, `refusee`, `prevue`, `a_preparer`), `scoreAttendus`, `attendusDerives` (automatiques **aujourd'hui** : `valeur`, `valeur_declaree`, `complexite`, `portefeuille_origine`, `lots`), `refusFranchissement` (RG-VPB-06), `alertesValidation` (`porte_b_sans_avis`, `chiffrage_non_ferme`, `lot_avant_porte_b`, `attendus_incomplets_proche`, `porte_non_tracee`, `complexite_a_valider`), `maturiteChiffrage` (indicative / macro / fermée).
- `packages/domaine/src/parametrage-validation.ts` (80 lignes) : par porte `libelle`, `attendus`, `issues`, `instance` (A : comité du portefeuille, B : comité DSI), `prerequis` (`avis_architecture` pour B), `trimestresFermes` (2). Les codes `a` et `b` sont fixes.
- `packages/domaine/src/liens.ts` : lien `franchit { porte, issue }` d'une décision `porte` vers l'initiative ; lien `avis_sur { avis }` d'une décision `avis_architecture`.
- `packages/domaine/src/decisions.ts` : alertes `porte_sans_effet`, `avis_sans_effet` ; `seanceConvient` et `agendaInstance` (séances d'une instance).
- `packages/domaine/src/objets/instance.ts` : une séance (`Instance`) a un type, une date, un portefeuille facultatif, un statut (`planifiee` … `close`).
- `packages/domaine/src/lots.ts` : lots embarqués dans l'initiative (`INI-009-L1`, `compteurLots` jamais décrémenté) ; alerte `lot_en_cours_avant_porte_b`.

### 1.2 Où les portes sont lues (40 fichiers source, 35 de test, 11 fichiers de seeds)

| Zone | Fichiers | Usage |
| --- | --- | --- |
| Domaine | `validation.ts`, `parametrage-validation.ts`, `liens.ts`, `decisions.ts`, `budget-montants.ts` (`statutBudgetCoherent` : `qualifiee` suppose A franchie, `engagee` suppose B atteinte), `lots.ts` | règles |
| Application | `commandes/validation.ts` (`planifierPorte`, `renseignerAttendu`, `proposerPorte`, `demanderAvisArchitecture`, `effetValidation`), `requetes/validation.ts` (`lireValidation` : `PorteVue`, parcours, météo), `requetes/lire-lots.ts`, `commandes/dossier-porte.ts`, `commandes/deck-porte-b.ts`, `dossier/faits-porte-b.ts`, `dossier/assembler-faits-porte-b.ts`, `securite/permissions.ts` | gestes et lectures |
| API | `routes-dependances-validation.ts`, `sorties.ts` | routes `planifierPorte`, `proposerPorte`… |
| Fichiers | `adaptateurs/fichiers/src/migration.ts` (étape `etapeValidation` : portes vides, `portes_non_tracees`), `format.ts` | aucune conversion (Q6) : l'étape `etapeValidation` reste pour l'historique |
| Assistant, rendu | `adaptateurs/assistant/src/prompts.ts`, `adaptateurs/rendu/src/index.ts`, `services/rendu-python` (deck porte B) | dossier et deck de porte |
| Front | `components/validation/OngletValidation.vue`, `ParcoursValidation.vue`, `utils/validation.ts`, `pages/import.vue` | frise et onglet |
| Maquette | `maquette/src/composition.ts`, `scenario-initiatives.ts`, `jeu.json` | données fictives |
| Flash | `domaine/src/flash-profil.ts` | échéances = séances à J+7 (ne lit pas les portes directement) |

### 1.3 Le budget par trimestre (lu, non modifié)

`budget.ts`, `budget-campagnes.ts` : une **campagne de période** (`t1`…`t4`, `s1`, `s2`) s'ouvre par portefeuille ; une initiative y est « planifiée » (`campagneRetenue`), après avoir été « retenue » dans l'annuelle. `statutBudget` (`entrant_roadmap`, `qualifiee`, `engagee`, `non_retenue`). Les montants viennent de la synthèse budgétaire unique (`budget-synthese.ts`, PR 164). **Aucun lien** entre une campagne de période et une décision de gouvernance.

### 1.4 Ce qui manque (constats de la revue d'usabilité)

- G3 : la date de porte est saisie à la main, sans séance.
- G10 / section 9 : la plupart des attendus se cochent à la main alors que la donnée existe ailleurs.
- J4 : une initiative reprise « En réalisation » sans avoir passé de porte lève l'alerte `porte_non_tracee` et affiche « À préparer ».
- Engagement trimestriel sans revalidation possible en cours de projet.
- « Proposer un arbitrage » (L4-E07-F02, `proposerArbitrage`) existe mais sert aux écarts **entre deux initiatives** (dépendance non tenue, adhérence en conflit) ; il ne crée pas de revue de l'initiative.

## 2. Modèle cible

### 2.1 Principe

La porte devient une **revue d'engagement**. Les portes A et B sont deux types de revue ; leur règle de cycle ne change pas. La revue intermédiaire est nouvelle et ne change **pas** le cycle `validation`, sauf si son issue suspend ou arrête l'initiative (§ 2.4, Q1 tranchée).

> Relecture de cohérence du 13 décembre 2026 (fil « Évaluer l'usabilité de Cadre », fichier projet `usabilite/relecture-revue-engagement.md`) : les corrections sont reportées dans ce document, repérées par le numéro de la remarque (A1, B1…). Les points qui demandent le porteur sont dans les questions Q5 à Q9.

### 2.2 Schéma `RevueEngagement` (domaine, `revues-engagement.ts`, nouveau)

Embarquée dans l'initiative (`revues: RevueEngagement[]`, max 60 ; `compteurRevues`, jamais décrémenté), comme les lots : pas de fichier propre, écriture atomique avec l'initiative, historique de l'initiative.

| Champ | Type | Règle |
| --- | --- | --- |
| `id` | `RevueIniId` (`INI-001-E3`, préfixe `E` : `R` est pris par les releases UX-E16) | attribué par le serveur, jamais réutilisé |
| `type` | `a` \| `b` \| `intermediaire` | fixe une fois créée |
| `declencheur` | `jalon` (A, B) \| `periode` \| `lot` \| `demande` | posé par le serveur selon le geste |
| `lot` | `LotIniId` \| null | doit être un lot de l'initiative ; proposé : **intermédiaire seulement**, A et B restent au niveau de l'initiative (A4, **Q5**) |
| `campagne` | `CampagneId` \| null | déclencheur `periode` : la campagne de période revalidée (trimestre ou semestre, S3) |
| `motif` | `budget` \| `perimetre` \| `calendrier` \| `risque` \| `autre` \| null | intermédiaire seulement, requis |
| `precision` | texte ≤ 500 \| null | libre, affiché assaini |
| `seance` | `InstanceId` \| null | séance choisie ; nulle : « à planifier » |
| `instance` | `TypeInstance` \| null | nul : celle du paramétrage du type |
| `engagement` | `{ montant, debut, fin }` \| null | « validé en revue » (C1 : jamais « engagé ») ; intermédiaire : **montant requis** (Q2), **prérempli** par la synthèse budgétaire (planifié de la période, sinon reste de l'initiative sur l'exercice), modifié seulement pour une demande de budget ; `debut` et `fin` (`AAAA-Tn`) facultatifs. Revue B : posé par le code à l'acceptation = chiffrage de ses `trimestresFermes` (C2) |
| `attendus` | `AttenduPorte[]` | **seulement** les attendus déclarés à la main (cadrage détaillé…) |
| `attendusFiges` | `{ code, statut }[]` \| null | posé à l'acceptation : état de **tous** les attendus (dérivés compris) au moment où la revue est tranchée ; le score d'une revue tranchée se lit là, il ne bouge plus (B4) |
| `avisArchi`, `avis` | `DecisionId` \| null, `AvisArchitecture` \| null | avis de la Design Authority rattaché à **cette** revue |
| `decision`, `issue`, `trancheeLe` | comme aujourd'hui | posés par l'acceptation de la décision |
| `creeLe`, `creePar` | `DateIso`, `Personne` | trace |

Le champ `portes` de l'initiative **disparaît** (sans conversion, § 3). Les fonctions de lecture `revueA(i)`, `revueB(i)` rendent la revue du type la plus récente (franchie en priorité, sinon non tranchée, sinon la dernière ajournée) ; `porteFranchie`, `porteBAtteinte`, `statutBudgetCoherent` gardent leur sens et lisent ces fonctions ; une porte **non passée** (§ 2.6) compte comme atteinte pour `porteBAtteinte` et `statutBudgetCoherent` (B5). `maturiteChiffrage` lit la confiance déclarée (§ 2.5, B1, S1). Libellé affiché : jamais l'ID seul, mais « Porte B », « Revue T2 2027 », « Revue du lot L2 » (E3).

Refus serveur (`ErreurMetier`) :
- RG-REV-01 (A5) : au plus une revue `a` et une `b` **franchies**, et au plus une non tranchée **par type** (une A et une B peuvent coexister) ; pour l'intermédiaire, une seule non tranchée **par campagne de période** (déclencheur `periode`) et **par lot** (déclencheur `lot`) ; aucune limite pour `demande`.
- RG-REV-03 : une revue `intermediaire` suppose l'initiative `en_realisation` ou `suspendue` (Q7 tranchée : jamais avant la porte B ; un cadrage qui dérape repasse une revue A ou avance la B).
- RG-REV-04 : une revue tranchée ne se modifie plus, **sauf** le rattachement d'un avis de la Design Authority rendu après elle (A3, G3) ; une revue non tranchée sans décision soumise se retire.
- RG-REV-05 (A2) : la séance choisie doit convenir (`seanceConvient` : même type d'instance, portefeuille compatible). Une séance passée ou close est **acceptée** et signalée « régularisation » (reprise de l'historique).

Alertes, jamais bloquantes (RG-GAT-04) :
- RG-REV-02 (A1) : revue `b` préparée alors que la porte A n'est ni franchie ni « non passée » : alerte orange `revue_b_avant_a`.
- RG-REV-19 (A3) : avis de la Design Authority dont la séance est postérieure à celle de la revue : alerte orange `avis_apres_revue`.

### 2.3 Paramétrage (`parametrage-validation.ts`)

On garde `portes.a` et `portes.b` tels quels (fichiers clients compatibles) et on ajoute :

```yaml
revues:
  intermediaire:
    libelle: Revue intermédiaire
    attendus: [engagement_chiffre, avancement_lots, raf_reestime]
    issues: [confirme, reduit, suspendu, arrete]   # Q1 tranchée
    instance: comite_investissement
    prerequis: null
  avant_lot: false                                # déclencheur « lot », désactivé par défaut
  delai_lot_jours: 60                             # C7 : seuil de la revue attendue avant un lot
```

Rythme (Q3 tranchée) : **à la demande** pour tous ; **par période** dès qu'un portefeuille travaille en campagnes de période, c'est-à-dire qu'il fait partie d'une campagne `t1`…`t4` (revue trimestrielle) ou `s1`, `s2` (revue semestrielle, S3) de l'exercice. Aucun réglage à part : le rythme se déduit des campagnes ouvertes, par portefeuille. Le déclencheur « lot » reste un réglage du client, éteint par défaut.

`IssuePorte` devient `IssueRevue` : `go`, `go_reserves`, `ajourne`, `no_go` (A, B) et `confirme`, `reduit`, `suspendu`, `arrete` (intermédiaire). Le paramétrage ne propose que les issues du type (`issuePermise`).

**Comité d'investissement (Q9b tranchée, J5)** : c'est un **comité à part**, nouveau type d'instance `comite_investissement` (5e type, à côté de `comite_portefeuille`, `comite_dsi`, `revue_architecture`, `comite_mep`). Il passe **les trois types** de revue : porte A, porte B et revue intermédiaire. Conséquences :
- `TypeInstance` (`codes.ts`) gagne le code ; libellé « Comité d'investissement » dans les fichiers de langue (`choix.json`, `code.json`, `flash.json`) ;
- paramétrage : l'instance par défaut des portes A et B et de l'intermédiaire devient `comite_investissement` (un client peut toujours en choisir une autre par type) ; `instanceParDefaut` (`decisions.ts`) suit pour les décisions `porte` ;
- `TOUS_TYPES_INSTANCE`, l'agenda (`agendaInstance`), l'écran Instances, le calendrier et les échéances du Flash le connaissent ; sans extension (comme `comite_mep`) ;
- les séances « Comité d'investissement » des jeux (J5) sont de ce type, à créer dans les seeds réécrits (§ 3.1), **après** l'ajout du type (étape R2) ;
- **un seul comité ou un par portefeuille (S2)** : les deux marchent sans règle nouvelle, par `seanceConvient` (une séance sans portefeuille convient à tous, une séance d'un portefeuille à ses initiatives). Le jeu crée des séances globales ;
- **ce qui reste aux autres comités (S2)** : le comité de portefeuille garde ses défauts actuels (`arbitrage`, `arbitrage_budgetaire`) ; le comité DSI n'a plus de défaut, il reste choisissable par type de revue dans le paramétrage et pour toute décision ; la Design Authority (`revue_architecture`) rend les avis ; le comité MEP ne change pas ;
- les PNG figés et la maquette UX-E20 (« porte B au Comité DSI du 26/01/2027 ») affichent le libellé de l'instance servi par le serveur : ils diront « Comité d'investissement » ; fil maquette et fil jeu prévenus.

### 2.4 Effet d'une revue tranchée (`appliquerIssueRevue`, remplace `appliquerIssuePorte`)

| Type | Issue | Effet sur l'initiative |
| --- | --- | --- |
| `a`, `b` | go, go avec réserves, ajourné, no-go | **inchangé** (`validationApresPorte`) |
| `intermediaire` | confirmé | aucun changement de cycle ; le montant est « validé en revue » pour sa période (§ 2.7) |
| `intermediaire` | réduit | comme confirmé, au montant saisi à l'issue (≤ celui demandé). Geste budgétaire lié (C3) : ajustement du coût alloué (F06), prérempli |
| `intermediaire` | suspendu | `validation: suspendue` (nouvel état, Q1). Différence affichée (C6) : « ajournée » = décision reportée à une porte, avant la réalisation ; « suspendue » = projet lancé mis en pause. Lots en cours inchangés, alerte orange `lot_en_cours_suspendue` ; reprise par une revue intermédiaire « confirmé ». Geste budgétaire lié (C3) : retrait des campagnes de période à venir |
| `intermediaire` | arrêté | `validation: abandonnee`, motif d'abandon = « Arrêtée en revue `INI-001-E4` » (texte composé par le code, ID seulement) ; réactivation par le geste existant (UX-E01-F06) |

RG-VPB-06 reste : une revue `b` ne se franchit pas sans valeur déclarée. L'acceptation est toujours faite par la décision ; aucun effet n'est écrit par l'IA.

**Geste budgétaire lié (C3, RG-REV-20)** : quand l'issue « réduit » ou « suspendu » est acceptée, l'écran d'acceptation propose dans la **même confirmation** le geste budgétaire correspondant (case cochée par défaut), appliqué par les commandes existantes (`acterAjustement`, `retirerDeCampagne`) avec les droits de la personne, motif = libellé de la revue. Si la case est décochée ou si la personne n'a pas le droit, l'écart devient un état nommé, calculé par la synthèse budgétaire unique, `budget_non_aligne_revue`, affiché avec le même libellé et le lien vers le geste sur la fiche, l'arbitrage et le suivi. Il n'y a jamais deux montants sans signal.

### 2.5 Attendus cochés automatiquement (section 9 du document, décisions du 13 décembre)

`attendusDerives` s'étend ; un attendu dérivé **n'est plus déclarable** à la main (le serveur refuse `renseignerAttendu` sur ce code). Ce tableau est **la seule référence** (D3) : la section 9 du document d'usabilité et la maquette UX-E20 s'alignent dessus. Une revue tranchée lit ses `attendusFiges` (B4).

**Confiance du chiffrage (B1, S1)** : **déclarée une fois**, dans le formulaire de l'initiative (rubrique « Coût et valeur » du PNG 02 figé : indicative, macro ± 30 %, ferme), nouveau champ de base `confianceChiffrage` (`indicative` \| `macro` \| `ferme`, nul = « indicative »). Elle n'est plus déduite des portes. **Plafond posé par le serveur** : « macro » ou « ferme » refusés sans coût saisi ; « ferme » refusé sans démarrage. Tout le reste la lit : attendus `macro_chiffrage` et `chiffrage_ferme`, filtre de la Roadmap (`maturiteChiffrage` devient la lecture de ce champ), mention sur la frise. Le champ `confiance` de l'extension Capacité (`faible` / `moyenne` / `haute`, autre échelle, sans écran ni calcul depuis UX-E12-L3) reste tel quel et ne sert pas ici.

| Code | Porte | Fourni quand (calcul serveur) | Indication affichée |
| --- | --- | --- | --- |
| `valeur`, `valeur_declaree`, `complexite`, `portefeuille_origine`, `lots` | A, B | inchangé | — |
| `macro_chiffrage` | A | confiance déclarée « macro » ou « ferme » | « macro » ou « ferme » |
| `chiffrage_ferme` | B | fourni si « ferme », partiel si « macro » | « macro » ou « ferme » |
| `charge_transverse` | B | coût saisi (la charge transverse est alors calculée et non nulle) (B2) | — |
| `archi_simple` | A | avis **favorable** de la Design Authority rattaché à la revue ; « avec réserves » = **partiel** tant qu'un nouvel avis favorable ne lève pas les réserves, **sauf forçage** (Q9a tranchée, RG-REV-23) | nom et date de la séance DA |
| `hld` | B | document `hld` lié (UX-E16) **et** avis favorable de la Design Authority | partiel si un seul des deux, ou avis « avec réserves » |
| `analyse_secu` | B | document `securite` lié **et** avis favorable de la Design Authority | partiel si un seul des deux, ou avis « avec réserves » |
| `cadrage` | B | **à la main** (décision du porteur) | — |
| `engagement_chiffre` | intermédiaire | montant validé en revue présent (prérempli ou saisi) | — |
| `avancement_lots` | intermédiaire | tous les lots non abandonnés ont un statut à jour (aucun « planifié » dont le début est passé) | — |
| `raf_reestime` | intermédiaire | reste à faire revu (`resteAFaire`) sur l'exercice | — |

**Forçage (RG-REV-23, porteur 13 décembre 2026)** : un attendu d'architecture (`archi_simple`, `hld`, `analyse_secu`) partiel à cause d'un avis « avec réserves » peut être **forcé** à « fourni » par l'architecte, avec un motif obligatoire : commande `forcerAttendu { revue, code, motif }`, refusée pour tout autre code ou tout autre cause de « partiel » (document manquant). Le forçage est rangé dans la revue (`attendus` : statut `fourni`, `force: true`, motif, auteur, date), affiché « forcé » avec son motif, et tombe de lui-même si un avis défavorable est rendu ensuite.

Avis de la Design Authority : le lien `avis_sur` reçoit `revue: RevueIniId` (requis). Le prérequis `avis_architecture` et l'alerte rouge « porte B sans avis » valent pour la revue B, comme aujourd'hui. **À la porte A (S8), aucune alerte** : sans avis, la case « Architecture simple » reste simplement non cochée.

### 2.6 Porte non passée (J4)

Une initiative `en_realisation` ou `livree` sans revue `a` (ou `b`) franchie : la porte est **« non passée »**, grisée sur la frise, sans statut, **sans alerte**. `etatPorte` gagne l'état `non_passee` ; l'alerte `porte_non_tracee` est **retirée** de `alertesValidation` (elle reste dans le journal de migration `a_saisir`). Pas de geste « régulariser » imposé ; préparer une revue A ou B reste possible. « Non passée » compte comme atteinte pour la confiance du chiffrage, `porteBAtteinte` et `statutBudgetCoherent` (B5) : aucune fonction qui lit les portes ne doit dire « indicative » ou « incohérent » sur un projet lancé ; la liste exhaustive des appelants de `porteFranchie` (§ 1.2) est revue à l'étape R2.

### 2.7 Revues attendues (déclencheurs) et lien avec le budget

Les revues **attendues** sont **calculées à la lecture**, jamais écrites d'office (Q4 tranchée) :

- `periode` (portefeuille en campagnes de période, Q3, S3) : pour chaque campagne de période ouverte (trimestre ou semestre) où l'initiative est « planifiée » et `en_realisation`, sans revue intermédiaire non retirée pour cette campagne et **hors de la période déjà validée par la revue B** (C2) → revue attendue « T2 2027 » ou « S2 2027 » ;
- `lot` (si `avant_lot`) : pour chaque lot `planifie` sans revue liée, dont le début tombe dans `delai_lot_jours`, hors premier lot couvert par la revue B (C2) → revue attendue « avant le lot L2 » ;
- `demande` : rien n'est attendu ; le geste « Demander une revue » est toujours offert.

Une revue attendue s'affiche « à préparer » sur la frise ; le geste « Préparer » la **crée** (avec la séance choisie). Alerte orange `periode_non_revue` : initiative planifiée dans une campagne de période en cours sans revue confirmée couvrant cette période, **seulement** pour un portefeuille en campagnes de période. Les revues attendues, cette alerte, la frise et le Flash lisent **la même fonction** (D1). Jamais bloquant : la campagne et les montants ne changent pas.

Le montant validé en revue (Q2) est **comparé**, jamais additionné, et la comparaison est **calculée par la synthèse budgétaire unique** (une fonction de `budget-synthese.ts`), jamais par la fiche (C1). Trimestre par trimestre sur la période de la revue, puis la somme (C5) ; sans période, contre le reste de l'initiative sur l'exercice. Un écart s'affiche en positif (« dépassement de 40 k€ sur le validé en revue »). Le mot « engagé » n'est pas employé (lexique budget : disponible, retenu, reliquat, dépassement).

**Atterrissage (C4)** : la revue ne change rien. Pour l'atterrissage, un trimestre « engagé » reste un trimestre planifié en campagne ; un trimestre non planifié prend toujours 1/4.

### 2.8 Commandes et requêtes

| Commande (application) | Remplace | Droits (serveur, périmètre portefeuille) |
| --- | --- | --- |
| `preparerRevue { id, type, lot?, campagne?, motif?, precision?, seance?, engagement? }` | `planifierPorte` (création implicite) | architecte, porteur (ses initiatives) |
| `modifierRevue { revue, seance?, lot?, motif?, precision?, engagement? }` | `planifierPorte` | idem ; refusé si tranchée |
| `retirerRevue { revue, motif }` | — | idem ; refusé si décision soumise ou tranchée |
| `renseignerAttendu { revue, code, statut, note? }` | même nom, `porte` → `revue` | idem ; refusé sur un code dérivé |
| `forcerAttendu { revue, code, motif }` | — | architecte ; seulement un attendu d'architecture partiel à cause d'un avis avec réserves |
| `demanderAvisArchitecture { revue }` | même nom | idem |
| `proposerDecisionRevue { revue, issue?, decideur? }` | `proposerPorte` | architecte |

`effetValidation` applique l'issue à la revue désignée par le lien `franchit { revue, issue }`. Les noms d'API anciens (`planifierPorte`, `proposerPorte`) disparaissent sans alias (Q6) ; ils sont retirés du catalogue d'API tools.

`lireValidation` rend `revues: RevueVue[]` (dont les attendues, marquées `attendue: true`), l'étape courante, la **phrase de situation** et la **prochaine action** de la frise (PNG 01), toutes calculées par le serveur. Le front n'écrit aucune règle.

« Proposer un arbitrage » : le bouton de la fiche ouvre aujourd'hui un arbitrage entre deux initiatives. Le geste « Demander une revue » est une **entrée à part** dans « Autres actions » (B8, G5), qui ouvre `preparerRevue` (type intermédiaire, déclencheur `demande`) ; « Proposer un arbitrage » y renvoie aussi par un premier choix. L'arbitrage entre initiatives ne change pas. Libellés (Q8 tranchée, B6) : l'ensemble s'appelle « Revue d'engagement » ; types « Porte A », « Porte B », « Revue intermédiaire » ; boutons « Préparer la porte A / B », « Préparer la revue ». Montrés en PNG à l'étape R0.

### 2.9 Effets sur les autres écrans

- **Fiche initiative** (UX-E20, en maquette) : la frise garde Idée · Porte A · Avant-projet · Porte B · Construction · Livrée ; sur le segment Construction, la frise montre **la dernière revue intermédiaire tranchée, la prochaine à préparer et un compteur** (« 3 revues ») ; le détail est dans l'onglet Gouvernance (B7). Initiative suspendue : la phrase de situation dit « Suspendue depuis la revue du 15/03/2027 · reprise par une revue intermédiaire ». Onglet Gouvernance : une carte par revue, repliée si tranchée, la prochaine dépliée (PNG 05).
- **Flash** : les échéances de gouvernance à J+7 comptent les séances ayant une revue inscrite ; tuile « revues à préparer » pour la gouvernance DSI. Les 5 PNG du Flash sont figés : **PNG à montrer en R0** avant d'ajouter la tuile (D1).
- **Deck de porte B** et dossier de porte : lisent `revueB(i)` ; aucun changement de rendu. Deck de revue intermédiaire : hors périmètre (§ 5.4).
- **Budget** : aucun chiffre ne change ; une pastille « revue » sur la ligne d'une initiative planifiée dont le trimestre n'est pas revu (portefeuille en campagnes de période), et l'état `budget_non_aligne_revue` (§ 2.4). Le budget est clos et en réalignement (PR 164) : **PNG à montrer en R0**, fichiers coordonnés avec le fil budget (D2).
- **Assistant et catalogue d'API** : les outils `planifierPorte` / `proposerPorte` deviennent `preparerRevue` / `proposerDecisionRevue`.

### 2.10 Sécurité

Mêmes droits qu'aujourd'hui (`permissions.ts`) ; chaque commande vérifie le périmètre du porteur côté serveur. Les montants d'engagement ne sont rendus qu'aux rôles qui voient le budget (extension Budget active) ; sinon le champ est absent de la vue. Textes libres assainis. Aucune donnée client ; seeds fictives.

## 3. Données : pas de conversion (Q6)

Rien n'est en production (même choix que UX-E19) : **aucune étape de migration, aucune lecture tolérante, aucun alias d'API**. Un fichier qui porte encore `portes` ou un lien `franchit { porte }` est refusé par le schéma strict.

### 3.1 Réécriture des seeds et du jeu de la maquette

Les 11 fichiers de `seeds/referentiel/` qui portent `portes`, et `jeu.json` de la maquette, sont **réécrits** au nouveau modèle, à la main ou par le générateur, avec ces règles :

- chaque porte renseignée devient une revue (`INI-xxx-E1` pour A, la suivante pour B), avec sa décision, son issue, sa date (via une séance du Comité d'investissement à cette date, créée si besoin), ses attendus déclarés et son avis ; une porte tranchée reçoit ses `attendusFiges` ;
- les décisions `porte` pointent la revue (`franchit { revue, issue }`), les avis d'architecture leur revue (`avis_sur { revue }`) ;
- les séances passées des portes déjà créées dans les jeux (PR 167, fil budget : type de la décision de porte, comité DSI ou comité du portefeuille, statut « close ») sont **requalifiées** `comite_investissement`, en même temps que la réécriture (étape R2/R3) ;
- ajouts (fictifs) : une revue intermédiaire confirmée (initiative en réalisation, lot L2), une revue attendue « T2 » non préparée, une initiative en réalisation avec porte A non passée (J4), des séances « Comité d'investissement » (J5), la confiance du chiffrage déclarée sur quelques initiatives.

Puis `pnpm seeds:generer`, `pnpm --filter @cadre/maquette jeu:generer`, `pnpm --filter @cadre/api metamodele:generer`. Les zips des jeux hôpital et Lumenor (fichiers projet `seeds/coherent-13dec/`, fil « Rendre cohérents le jeu hôpital et le budget ») sont réécrits de la même façon, en coordination avec ce fil.

## 4. Ce qu'on ne touche pas

Le calcul budgétaire (synthèse unique), les campagnes et leurs gestes, l'arbitrage entre initiatives, le registre des décisions (types, cycle brouillon → soumise → acceptée), les séances, le deck de porte B (rendu).

## 5. Découpage en étapes

### 5.1 Contrat pour le front (avant tout développement)

`RevueVue { id, type, declencheur, lot, trimestre, motif, seance: { id, libelle, date } | null, etat: 'franchie'|'ajournee'|'refusee'|'confirmee'|'reduite'|'suspendue'|'arretee'|'prevue'|'a_preparer'|'non_passee', attendue, attendus: AttenduVue[] (avec `auto`, `indication`), engagement?, avis?, gestes[] }` et, dans `ValidationVue`, `situation` (phrase) et `prochaineAction`.

### 5.2 Étapes

| Étape | Contenu | Modèle | Garde |
| --- | --- | --- | --- |
| R0 | PNG : frise avec revues intermédiaires, fenêtre « Préparer une revue », carte revue intermédiaire dans Gouvernance ; validés par le porteur | Sonnet | validation porteur |
| R1 | Maquette Vue (sur la fiche UX-E20 une fois versée), logique simulée et signalée | Sonnet | validation porteur |
| R2 | Domaine : type d'instance `comite_investissement`, schéma `RevueEngagement`, paramétrage, issues, effets, attendus dérivés, état `non_passee`, retrait de `porte_non_tracee` ; tests unitaires | Sonnet | tests ciblés |
| R3 | Réécriture des seeds et du jeu de la maquette (Q6 : sans conversion) | Sonnet | seeds relus par le schéma, test de concordance maquette |
| R4 | Application et API : commandes § 2.8, `lireValidation`, droits | Sonnet | tests de use case et API |
| R5 | Revues attendues, alertes `periode_non_revue` et `budget_non_aligne_revue`, Flash, pastille Budget, catalogue d'API | Sonnet | tests ciblés |
| R6 | Front branché sur le serveur, relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | Sonnet puis Opus | suite complète au versement |

Une étape serveur à la fois ; R2 à R4 ne touchent pas les fichiers budget du fil « Rendre cohérents le jeu hôpital et le budget ».

### 5.3 Hors périmètre (noté)

Deck ou dossier de revue intermédiaire ; revue d'engagement portant sur plusieurs initiatives à la fois (portefeuille) ; écriture du geste budgétaire sans l'accord de la personne.

## 6. Décisions prises (porteur, 13 décembre 2026)

- D1 : un seul objet « revue d'engagement », trois types A, B, Intermédiaire ; l'intermédiaire se répète.
- D2 : une revue peut être liée à un lot, ou non (Q5 : lien réservé à la revue intermédiaire ? en attente).
- D3 : déclenchement possible chaque trimestre, à chaque lot, ou à la demande.
- D4 : la revue se passe en séance ; sa date est celle d'une séance.
- D5 : une initiative en réalisation qui n'a pas passé une porte voit cette porte grisée, sans statut, sans alerte.
- D6 : attendus cochés automatiquement à partir des données ; architecture = avis favorable de la Design Authority ; chiffrage automatique avec « macro » ou « ferme » ; cadrage détaillé à la main.
- D7 (Q1) : issues de la revue intermédiaire = confirmer, réduire, suspendre, arrêter ; nouvel état « suspendue » ; « réduire » et « suspendre » écrivent le geste budgétaire lié **avec l'accord de la personne, dans la même confirmation** (RG-REV-20), jamais tout seuls.
- D8 (Q2) : la revue intermédiaire engage un montant (requis) ; la période (trimestres de début et de fin) est facultative.
- D9 (Q3) : rythme à la demande pour tous ; trimestriel dès que le portefeuille travaille en campagnes trimestrielles.
- D10 (Q4) : les revues attendues sont calculées et montrées « à préparer » ; une revue n'est créée que quand quelqu'un choisit sa séance.
- D11 (Q6) : pas de conversion des données ; seeds et jeu réécrits.
- D12 (Q7) : revue intermédiaire seulement pour un projet lancé (en réalisation ou suspendu).
- D13 (Q8) : noms à l'écran « Porte A », « Porte B », « Revue intermédiaire », ensemble « Revue d'engagement ».
- D14 (Q9a) : avis « avec réserves » de la Design Authority = attendu partiel, que l'architecte peut forcer avec un motif.
- D15 (Q9b) : nouveau type d'instance « Comité d'investissement », instance par défaut des portes A, B et des revues intermédiaires.
- D16 (relecture S1) : la confiance du chiffrage est déclarée une fois dans le formulaire (PNG 02 figé) et plafonnée par le serveur.

## 7. Questions ouvertes au porteur (une à la fois)

- **Q1 — Issues de la revue intermédiaire.** Proposé : confirmer, réduire, suspendre, arrêter. « Suspendre » crée un nouvel état « suspendue » de l'initiative ; « réduire » propose l'ajustement du coût alloué, écrit seulement avec l'accord de la personne. *Réponse (13 décembre 2026) : retenu tel quel : confirmer, réduire, suspendre, arrêter, avec l'état « suspendue ».*
- **Q2 — Montant et période engagés.** Proposé : la revue intermédiaire porte un montant et une période (trimestres de début et de fin), comparés au planifié de la synthèse budgétaire, sans changer aucun chiffre. *Réponse (13 décembre 2026) : la revue engage d'abord un budget (montant requis) ; la durée n'est pas fixée : début et fin sont facultatifs.*
- **Q3 — Rythme par client.** *Réponse (13 décembre 2026) : à la demande pour tous ; trimestriel quand le portefeuille travaille en campagnes trimestrielles.*
- **Q4 — Revues attendues.** Proposé : Cadre les calcule et les affiche « à préparer », il ne les crée pas tout seul. *Réponse (13 décembre 2026) : les montrer seulement ; ce sont les gens qui choisissent la séance (le porteur est revenu sur un premier choix « créer d'office »).*
- **Q5 — Lot (A4).** Proposé : A et B restent au niveau de l'initiative ; seule la revue intermédiaire se lie à un lot. *Réponse : —*
- **Q6 — Conversion (E1).** *Réponse (13 décembre 2026) : réécrire les jeux, sans conversion.*
- **Q7 — Revue intermédiaire avant la porte B (E2).** *Réponse (13 décembre 2026) : non, projet lancé seulement.*
- **Q8 — Noms à l'écran (B6).** *Réponse (13 décembre 2026) : « Revue d'engagement » pour l'ensemble ; « Porte A », « Porte B », « Revue intermédiaire » ; « Préparer la porte B », « Préparer la revue ».*
- **Q9a — Avis avec réserves (B3).** *Réponse (13 décembre 2026) : un avis avec réserves n'est pas « OK » (partiel), mais l'attendu peut être forcé.*
- **Q9b — Comité d'investissement (B9).** *Réponse (13 décembre 2026) : un comité à part, qui passe la porte A, la porte B et les revues intermédiaires.*
