# LLD — Revue d'engagement (portes A, B et revues intermédiaires)

> Epic : `backlog/ux/E21-revue-engagement/` (UX-E21 ; UX-E20 est pris par la fiche initiative refondue) · Rédigée le 13 décembre 2026 (Opus) à la demande du porteur · **Aucun code.**
> Sources : décisions du porteur du 13 décembre 2026 (fil « Évaluer l'usabilité de Cadre »), document « Cadre : problèmes d'usabilité et remédiations » (gouvernance G1 à G15, section 9 « Cases que Cadre peut cocher tout seul »), PNG figés `usabilite/avant-apres/01-frise-ou-on-en-est.png` et `onglet-5-gouvernance.png`.
> Travaux voisins lus, non modifiés : maquette de la fiche initiative refondue (UX-E20, frise et onglet Gouvernance) et synthèse budgétaire unique (PR 164).

## 0. En bref

Constat : le budget s'engage **par trimestre** (campagnes de période, « Planifiée Tn »), alors que la gouvernance ne valide **qu'une fois**, aux portes A et B de l'initiative. Rien ne permet de repasser en comité en cours de projet pour demander plus ou faire arbitrer.

Cible : **un seul objet, la revue d'engagement**, rangé dans l'initiative comme ses lots (`INI-001-E1`, `INI-001-E2`…). Il a trois types :

| Type | Ce que c'est | Combien |
| --- | --- | --- |
| `a` | Cadrage : l'actuelle porte A | **une** par initiative |
| `b` | Lancement de la réalisation : l'actuelle porte B ; elle engage un **budget** et une **durée** | **une** par initiative |
| `intermediaire` | En cours de projet, **seulement sur demande** : besoin de plus (budget, lots, durée) ou d'un arbitrage | autant que nécessaire |

**On n'impose aucune revue** (porteur, 13 décembre 2026, 20 h 04) : tant que le plan roule, Cadre ne demande rien. Pas de rythme, pas de revue « attendue », pas d'alerte de période.

Une revue B ou intermédiaire porte un **périmètre** : l'initiative entière, ou une liste de lots (la porte B peut valider les lots 1 et 2 ; il faudra repasser pour le lot 3). Une revue se passe **en séance** (Comité d'investissement par défaut) : sa date est celle de la séance. Elle est tranchée, comme aujourd'hui, par une décision de type `porte` acceptée.

**Le budget demandé en comité est un budget proposé ; s'il est validé, il devient le budget du projet.** L'acceptation de la décision écrit le montant et la durée dans l'initiative ; il n'y a jamais un second montant « validé en revue » à côté. Réduire ou suspendre imposent de même de remettre à jour le budget du projet. Les attendus que Cadre peut constater se **cochent tout seuls** ; une revue tranchée est **figée** (instantané).

Ce qui ne change pas : le principe des deux portes A et B (codes fixes), la décision `porte` comme moyen de trancher, « rien ne bloque » (RG-GAT-04) avec deux exceptions nommées (« on n'engage pas sans valeur », RG-VPB-06, et « on n'engage pas sans chiffre », RG-REV-26), et **aucun calcul budgétaire nouveau** : l'écriture passe par la règle d'ajustement existante, les écrans relisent la synthèse budgétaire unique.

Décisions du porteur : § 6 (D1 à D24). Deux relectures de cohérence (fil « Évaluer l'usabilité de Cadre », fichier projet `usabilite/relecture-revue-engagement.md`, remarques A1 à E3 puis S1 à S11) sont intégrées ; les décisions du porteur du 13 décembre à 20 h 04 en corrigent une partie (§ 6, D17 à D20). Toutes les questions sont tranchées (Q11, T1 et Q10 le 13 décembre à 21 h 02). Troisième relecture (T1 à T12) intégrée.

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

Une revue est un **geste de demande** : elle existe parce que quelqu'un la prépare. Cadre ne calcule aucune revue due (D17).

> Relectures de cohérence du 13 décembre 2026 (fil « Évaluer l'usabilité de Cadre », fichier projet `usabilite/relecture-revue-engagement.md`) : les corrections sont reportées dans ce document, repérées par le numéro de la remarque (A1, B1…, S1…). Les décisions du porteur de 20 h 04 (D17 à D20) remplacent ce qui s'en écartait (revues attendues, montant « validé en revue », confiance déclarée).

### 2.2 Schéma `RevueEngagement` (domaine, `revues-engagement.ts`, nouveau)

Embarquée dans l'initiative (`revues: RevueEngagement[]`, max 60 ; `compteurRevues`, jamais décrémenté), comme les lots : pas de fichier propre, écriture atomique avec l'initiative, historique de l'initiative.

| Champ | Type | Règle |
| --- | --- | --- |
| `id` | `RevueIniId` (`INI-001-E3`, préfixe `E` : `R` est pris par les releases UX-E16) | attribué par le serveur, jamais réutilisé |
| `type` | `a` \| `b` \| `intermediaire` | fixe une fois créée |
| `perimetre` | `{ portee: 'initiative' }` \| `{ portee: 'lots', lots: LotIniId[] }` | A : toujours l'initiative. B et intermédiaire : l'initiative (défaut) ou 1 à 20 lots de l'initiative, non abandonnés, sans doublon (D18, Q5 tranchée) |
| `motif` | `budget` \| `perimetre` \| `calendrier` \| `arbitrage` \| `autre` \| null | intermédiaire seulement, requis : « besoin de plus » (budget, lots, durée) ou « arbitrage » |
| `precision` | texte ≤ 500 \| null | libre, affiché assaini |
| `seance` | `InstanceId` \| null | séance choisie ; nulle : « à planifier » |
| `instance` | `TypeInstance` \| null | nul : celle du paramétrage du type |
| `budgetPropose` | `{ avantVu: { montant, dureeTrimestres }, ecart: { montant, dureeTrimestres } }` \| null | **le budget demandé au comité** (D19), rangé comme **le budget vu à la saisie et l'écart demandé** (T4) : à l'acceptation, le budget écrit = budget courant + écart accordé, si bien qu'un ajustement fait entre la demande et la séance n'est pas écrasé (l'écran le signale : « le budget a changé depuis la demande »). Le budget visé est le **budget validé à ce jour**, c'est-à-dire celui du périmètre couvert après la revue (T5, Q10) : une porte B sur L1 et L2 demande le budget de L1 et L2 (prérempli par le coût des lots du périmètre quand ils sont chiffrés, sinon le coût actuel), la revue du lot L3 l'augmente ; le coût demandé d'origine garde le chiffrage complet. Saisie en total ou en supplément, au choix. A : nul (avant la B, on n'a que du macro, lu sur l'initiative). B : montant et durée **requis pour un go** (RG-REV-26). Intermédiaire : montant requis (Q2), durée facultative. Sans l'extension Budget : seul `dureeTrimestres` existe |
| `attendus` | `AttenduPorte[]` | **seulement** les attendus déclarés à la main (cadrage détaillé) et les forçages (§ 2.5) |
| `instantane` | `InstantaneRevue` \| null | posé par le code à l'acceptation, **quelle que soit l'issue** (KO compris : budget après = budget avant, T8), jamais modifié ensuite (D20, B4) : état de **tous** les attendus (dérivés compris), volet budget figé (budget avant, demande, budget après, décision ; montant et durée), périmètre, maturité du chiffrage, avis rattaché. Le score et l'affichage d'une revue tranchée se lisent là |
| `avisArchi`, `avis` | `DecisionId` \| null, `AvisArchitecture` \| null | avis de la Design Authority rattaché à **cette** revue |
| `decision`, `issue`, `trancheeLe` | comme aujourd'hui | posés par l'acceptation de la décision |
| `creeLe`, `creePar` | `DateIso`, `Personne` | trace |

Le champ `portes` de l'initiative **disparaît** (sans conversion, § 3), et avec lui `declencheur`, `campagne` et le montant « validé en revue » des versions précédentes de ce document. Les fonctions de lecture `revueA(i)`, `revueB(i)` rendent la revue du type la plus récente (franchie en priorité, sinon non tranchée, sinon la dernière ajournée) ; `porteFranchie`, `porteBAtteinte`, `statutBudgetCoherent` gardent leur sens et lisent ces fonctions ; une porte **non passée** (§ 2.6) compte comme atteinte pour `porteBAtteinte` et `statutBudgetCoherent` (B5). `lotsCouverts(i)` (nouvelle, pure, RG-REV-28) rend les lots couverts : union des périmètres de la revue B franchie (go, go avec réserves) et des revues intermédiaires confirmées ou réduites ; une portée `initiative` couvre **tous** les lots, présents et à venir. Libellé affiché : jamais l'ID seul, mais « Porte B · lots L1, L2 », « Revue intermédiaire du 15/03/2027 » (E3).

Refus serveur (`ErreurMetier`) :
- RG-REV-01 (A5, D18) : **une** revue `a` et **une** revue `b` franchies au plus par initiative ; au plus une revue non tranchée par type à la fois. Une A ou une B ajournée peut être suivie d'une nouvelle revue du même type. Les revues intermédiaires ne sont pas limitées en nombre, une seule non tranchée à la fois (une demande regroupe ce qu'on vient chercher).
- RG-REV-03 : une revue `intermediaire` suppose l'initiative `en_realisation` ou `suspendue` (Q7 tranchée : jamais avant la porte B ; un cadrage qui dérape repasse une revue A ou avance la B).
- RG-REV-04 : une revue tranchée ne se modifie plus, **sauf** le rattachement d'un avis de la Design Authority rendu après elle (A3, G3), qui ne change pas son instantané ; une revue non tranchée sans décision soumise se retire.
- RG-REV-05 (A2) : la séance choisie doit convenir (`seanceConvient` : même type d'instance, portefeuille compatible). Une séance passée ou close est **acceptée** et signalée « régularisation » (reprise de l'historique).
- RG-REV-25 (D18) : périmètre `lots` : chaque lot existe dans l'initiative et n'est pas abandonné ; refusé pour une revue `a` (`perimetre_lots_porte_a`).
- RG-REV-26 (D19, exception à RG-GAT-04, comme RG-VPB-06) : un go ou un go avec réserves de la porte B est refusé sans `budgetPropose.dureeTrimestres` et, avec l'extension Budget, sans `budgetPropose.montant` (`chiffre_manquant`). Une issue « réduit » ou « suspendu » est refusée sans le budget de l'issue (§ 2.4).

Alertes, jamais bloquantes (RG-GAT-04) :
- RG-REV-02 (A1) : revue `b` préparée alors que la porte A n'est ni franchie ni « non passée » : alerte orange `revue_b_avant_a`.
- RG-REV-19 (A3) : avis de la Design Authority dont la séance est postérieure à celle de la revue : alerte orange `avis_apres_revue`.
- RG-REV-27 (Q11 tranchée, D22) : lot qui démarre (statut `en_cours`) hors des lots couverts : alerte orange `lot_hors_perimetre` sur le lot et la frise, avec le geste « Demander une revue » prérempli de ce lot. Elle remplace `lot_en_cours_avant_porte_b` (même cas, généralisé). Aucune alerte tant que le lot ne démarre pas (on n'impose rien).

### 2.3 Paramétrage (`parametrage-validation.ts`)

On garde `portes.a` et `portes.b` (fichiers clients compatibles) et on ajoute :

```yaml
revues:
  intermediaire:
    libelle: Revue intermédiaire
    attendus: [budget_propose, avancement_lots, raf_reestime]
    issues: [confirme, reduit, refuse, suspendu, arrete]   # Q1, T1 tranchées
    instance: comite_investissement
    prerequis: null
```

**Aucun rythme** (D17, remplace Q3 et Q4) : ni réglage par client, ni déduction des campagnes, ni déclencheur « avant un lot ». La revue intermédiaire se prépare à la demande, par le geste « Demander une revue ».

`portes.b.trimestresFermes` **n'est plus lu** (ignoré à la lecture, jamais réécrit) et disparaît de l'écran Paramétrage (T11) : la durée engagée est celle que porte la revue B (D19).

`IssuePorte` devient `IssueRevue` : `go`, `go_reserves`, `ajourne`, `no_go` (A, B) et `confirme`, `reduit`, `refuse`, `suspendu`, `arrete` (intermédiaire). Le paramétrage ne propose que les issues du type (`issuePermise`).

**Comité d'investissement (Q9b tranchée, J5)** : c'est un **comité à part**, nouveau type d'instance `comite_investissement` (5e type, à côté de `comite_portefeuille`, `comite_dsi`, `revue_architecture`, `comite_mep`). Il passe **les trois types** de revue : porte A, porte B et revue intermédiaire. Conséquences :
- `TypeInstance` (`codes.ts`) gagne le code ; libellé « Comité d'investissement » dans les fichiers de langue (`choix.json`, `code.json`, `flash.json`) ;
- paramétrage : l'instance par défaut des portes A et B et de l'intermédiaire devient `comite_investissement` (un client peut toujours en choisir une autre par type) ; `instanceParDefaut` (`decisions.ts`) suit pour les décisions `porte` ;
- `TOUS_TYPES_INSTANCE`, l'agenda (`agendaInstance`), l'écran Instances, le calendrier et les échéances du Flash le connaissent ; sans extension (comme `comite_mep`) ;
- les séances « Comité d'investissement » des jeux (J5) sont de ce type, à créer dans les seeds réécrits (§ 3.1), **après** l'ajout du type (étape R2) ;
- **un seul comité ou un par portefeuille (S2)** : les deux marchent sans règle nouvelle, par `seanceConvient` (une séance sans portefeuille convient à tous, une séance d'un portefeuille à ses initiatives). Le jeu crée des séances globales ;
- **ce qui reste aux autres comités (S2)** : le comité de portefeuille garde ses défauts actuels (`arbitrage`, `arbitrage_budgetaire`) ; le comité DSI n'a plus de défaut, il reste choisissable par type de revue dans le paramétrage et pour toute décision ; la Design Authority (`revue_architecture`) rend les avis ; le comité MEP ne change pas ;
- les PNG figés et la maquette UX-E20 (« porte B au Comité DSI du 26/01/2027 ») affichent le libellé de l'instance servi par le serveur : ils diront « Comité d'investissement » ; fil maquette et fil jeu prévenus.

### 2.4 Effet d'une revue tranchée (`appliquerIssueRevue`, remplace `appliquerIssuePorte`)

Tous les effets sont **écrits par le code à l'acceptation de la décision**, dans la même écriture atomique de l'initiative, comme le changement de cycle aujourd'hui ; ils ne demandent aucun geste à part ni aucune case à cocher (D19). Le budget s'écrit par la **règle d'ajustement existante** (`budget-arbitrage-gestes.ts`, celle d'`acterAjustement` : `coutTotalAlloue`, `etalement.build` au prorata) et la durée dans `dureeTrimestres` (champ de base). Note d'écriture `accepterDecision` avec le motif « Porte B `INI-001-E2` » (ID seulement, composé par le code).

| Type | Issue | Effet sur l'initiative |
| --- | --- | --- |
| `a` | go, go avec réserves, ajourné, no-go | **inchangé** (`validationApresPorte`) ; aucun budget écrit (macro) |
| `b` | go, go avec réserves | cycle inchangé ; **le budget proposé (ou le montant accordé s'il est plus bas) devient le budget du projet** : montant (coût total alloué) et durée écrits. Le chiffrage devient « ferme » sur le périmètre (§ 2.5) |
| `b` | ajourné, no-go | **inchangé** ; rien n'est écrit |
| `intermediaire` | confirmé | aucun changement de cycle, **sauf** sur une initiative `suspendue`, remise `en_realisation` et de nouveau planifiable en campagne de période (T2) ; budget proposé écrit (montant, durée si donnée) ; périmètre ajouté aux lots couverts |
| `intermediaire` | réduit | comme confirmé (reprise d'une suspendue comprise), au **budget de l'issue** (montant ≤ celui demandé, durée facultative), saisi en proposant la décision |
| `intermediaire` | refusé | la demande est refusée, **le projet continue** (T1 tranchée, D23) : cycle, budget et durée inchangés, périmètre **non** ajouté aux lots couverts. On peut redemander plus tard par une nouvelle revue |
| `intermediaire` | suspendu | `validation: suspendue` (nouvel état, Q1). Différence affichée (C6) : « ajournée » = décision reportée à une porte, avant la réalisation ; « suspendue » = projet lancé mis en pause. **Budget de l'issue écrit** (le budget du projet à la mise en pause, requis) et initiative retirée des campagnes de période **à venir** (règle de `retirerDeCampagne`). Lots en cours inchangés, alerte orange `lot_en_cours_suspendue` ; reprise par une revue intermédiaire « confirmé » |
| `intermediaire` | arrêté | `validation: abandonnee`, motif d'abandon = « Arrêtée en revue `INI-001-E4` » (texte composé par le code, ID seulement) ; budget inchangé (règles d'abandon existantes) ; réactivation par le geste existant (UX-E01-F06) |

Le **budget de l'issue** (réduit, suspendu) voyage avec la décision : lien `franchit { revue, issue, montant?, dureeTrimestres? }`, posé par `proposerDecisionRevue`, revalidé à l'acceptation ; pour un go de la porte B il est facultatif (montant accordé ≤ demandé). Le coût demandé et les sous-enveloppes ne sont jamais touchés : ils restent la trace du chiffrage d'origine ; tous les écrans lisent déjà le coût alloué quand il existe (synthèse budgétaire unique).

**Volet budget de la validation (porteur, 13 décembre 2026, 20 h 09, D21)** : la validation d'une revue B ou intermédiaire montre un volet budget (quatre lignes, cinq quand l'accordé diffère de la demande, T10), calculé par le serveur (`voletBudget`, rendu sur la revue, sur l'écran de décision et dans le dossier de porte), avec la même forme pour le montant et pour la durée :

| Ligne | Valeur |
| --- | --- |
| Budget avant | budget du projet au moment de la revue (lu dans la synthèse unique tant que la revue n'est pas tranchée, puis figé dans l'instantané) |
| Demande | budget proposé, avec l'écart au budget avant en positif (« + 40 k€ ») |
| Accordé (seulement s'il diffère de la demande) | ce que le comité accorde : la demande, sauf montant d'issue plus bas (réduit ; ou go de la porte B avec un montant accordé, facultatif) ; écart au budget avant en positif |
| Budget après | = budget avant + accordé (donc la demande si go ou confirmé sans montant d'issue) ; budget de l'issue si réduit ou suspendu ; budget avant si ajourné, no-go, refusé ou arrêté |
| Décision | « Validé » (go, go avec réserves, confirmé), « Validé en partie » (réduit), « Reporté » (ajourné), « Refusé » (no-go, refusé), « Arrêté » (arrêté), « Suspendu » (le mot « KO » n'est pas affiché, T10) ; « En attente » avant l'acceptation |

« Budget avant » est toujours repris par Cadre, jamais saisi. La **demande se saisit au choix en total ou en supplément** (« + 40 k€ », « + 1 trimestre ») ; elle est rangée en écart, avec le budget vu à la saisie (`budgetPropose`, § 2.2, Q10). Avant l'acceptation, « Budget après » montre ce que l'issue proposée écrirait (aperçu, rien n'est écrit). Une revue A n'a pas de volet budget (macro). Sans l'extension Budget, seule la ligne durée existe. Revue de motif « arbitrage » sans demande d'argent (T9) : écart nul, le volet dit « budget inchangé » (jamais « + 0 k€ ») et l'attendu `budget_propose` est fourni.

**Règle d'ajustement (T3)** : un montant après égal au coût alloué courant n'écrit rien, sans refus (cas d'une porte B qui reprend le coût actuel, des seeds réécrits, d'un arbitrage sans argent). Les autres refus de `controlerAjustement` (RG-AJU-01 : `inferieur_a_la_part_anterieure`, `cout_nul`, `termine_avant_l_exercice`) sont contrôlés **dès** `preparerRevue`, `modifierRevue` et `proposerDecisionRevue` et dans l'aperçu du volet, avec leur message, jamais découverts à l'acceptation ; ils sont revérifiés à l'acceptation (refus `ajustement_impossible` avec le détail si le budget a bougé).

**Durée et calendrier (T6, J6)** : écrire `dureeTrimestres` garde le début et recalcule la fin, y compris pour une initiative saisie en mode « je connais la fin » (la fin saisie devient la fin calculée, historique gardé). La durée visée est celle du périmètre couvert après la revue, comme le montant.

Droits (T7) : l'écriture est un effet de l'acceptation de la décision, faite par la personne qui a le droit d'accepter (décideur, architecte), comme pour le cycle. Une décision de revue qui porte un montant ne s'accepte que par une personne qui voit le budget (extension Budget active et rôle qui lit le budget) ; sinon l'acceptation est refusée (`budget_non_visible`). À vérifier en relecture Opus (R6). Sans l'extension Budget, seul `dureeTrimestres` est écrit. RG-VPB-06 reste : une revue `b` ne se franchit pas sans valeur déclarée. Aucun effet n'est écrit par l'IA.

### 2.5 Attendus cochés automatiquement (section 9 du document, décisions du 13 décembre)

`attendusDerives` s'étend ; un attendu dérivé **n'est plus déclarable** à la main (le serveur refuse `renseignerAttendu` sur ce code). Ce tableau est **la seule référence** (D3) : la section 9 du document d'usabilité et la maquette UX-E20 s'alignent dessus. Une revue tranchée lit son `instantane` (B4, D20).

**Maturité du chiffrage (B1, S1 amendée, D19)** : **calculée, jamais saisie** (principe A1 : une donnée déductible n'est pas ressaisie). `maturiteChiffrage(i, lot?)` rend :
- « indicative » sans coût saisi ;
- « macro » avec un coût saisi, tant que la porte B n'est pas franchie (avant la B, on n'a que du macro) ;
- « ferme » quand la porte B est franchie (ou non passée, § 2.6), **pour les lots couverts** (RG-REV-29) ; un lot hors des lots couverts reste « macro ».

Le champ déclaré `confianceChiffrage` des versions précédentes est **retiré** ; la rubrique « Coût et valeur » du formulaire (PNG 02 figé) affiche la maturité en lecture seule, avec sa raison au survol (fil maquette prévenu). La Roadmap (filtre), la frise et les attendus lisent cette seule fonction. Le champ `confiance` de l'extension Capacité (`faible` / `moyenne` / `haute`, autre échelle, sans écran ni calcul depuis UX-E12-L3) reste tel quel et ne sert pas ici.

| Code | Revue | Fourni quand (calcul serveur) | Indication affichée |
| --- | --- | --- | --- |
| `valeur`, `valeur_declaree`, `complexite`, `portefeuille_origine`, `lots` | A, B | inchangé | — |
| `macro_chiffrage` | A | coût saisi sur l'initiative | « macro » |
| `chiffrage_ferme` | B | budget proposé de la revue B renseigné (montant et durée) ; partiel si un seul des deux. C'est l'acceptation de la B qui rend le chiffrage ferme ; avec RG-REV-26, il est toujours fourni au moment du go, c'est voulu (T12) | « macro » avant la B, « ferme » après |
| `charge_transverse` | B | coût saisi (la charge transverse est alors calculée et non nulle) (B2) | — |
| `archi_simple` | A | avis **favorable** de la Design Authority rattaché à la revue ; « avec réserves » = **partiel** tant qu'un nouvel avis favorable ne lève pas les réserves, **sauf forçage** (Q9a tranchée, RG-REV-23) | nom et date de la séance DA |
| `hld` | B | document `hld` lié (UX-E16) **et** avis favorable de la Design Authority | partiel si un seul des deux, ou avis « avec réserves » |
| `analyse_secu` | B | document `securite` lié **et** avis favorable de la Design Authority | partiel si un seul des deux, ou avis « avec réserves » |
| `cadrage` | B | **à la main** (décision du porteur) | — |
| `budget_propose` | intermédiaire | écart demandé renseigné, ou motif « arbitrage » sans argent (fourni d'office, T9) | écart en positif (« + 40 k€ ») ou « budget inchangé » |
| `avancement_lots` | intermédiaire | tous les lots non abandonnés ont un statut à jour (aucun « planifié » dont le début est passé) | — |
| `raf_reestime` | intermédiaire | reste à faire revu (`resteAFaire`) sur l'exercice | — |

**Forçage (RG-REV-23, porteur 13 décembre 2026)** : un attendu d'architecture (`archi_simple`, `hld`, `analyse_secu`) partiel à cause d'un avis « avec réserves » peut être **forcé** à « fourni » par l'architecte, avec un motif obligatoire : commande `forcerAttendu { revue, code, motif }`, refusée pour tout autre code ou tout autre cause de « partiel » (document manquant). Le forçage est rangé dans la revue (`attendus` : statut `fourni`, `force: true`, motif, auteur, date), affiché « forcé » avec son motif, et tombe de lui-même si un avis défavorable est rendu ensuite (tant que la revue n'est pas tranchée).

Avis de la Design Authority : le lien `avis_sur` reçoit `revue: RevueIniId` (requis). Le prérequis `avis_architecture` et l'alerte rouge « porte B sans avis » valent pour la revue B, comme aujourd'hui. **À la porte A (S8), aucune alerte** : sans avis, la case « Architecture simple » reste simplement non cochée.

### 2.6 Porte non passée (J4)

Une initiative `en_realisation` ou `livree` sans revue `a` (ou `b`) franchie : la porte est **« non passée »**, grisée sur la frise, sans statut, **sans alerte**. `etatPorte` gagne l'état `non_passee` ; l'alerte `porte_non_tracee` est **retirée** de `alertesValidation` (elle reste dans le journal de migration `a_saisir`). Pas de geste « régulariser » imposé ; préparer une revue A ou B reste possible. « Non passée » compte comme atteinte pour la maturité du chiffrage (ferme sur toute l'initiative), `porteBAtteinte` et `statutBudgetCoherent` (B5) ; une porte B non passée couvre tous les lots (pas d'alerte `lot_hors_perimetre`). Aucune fonction qui lit les portes ne doit dire « indicative » ou « incohérent » sur un projet lancé ; la liste exhaustive des appelants de `porteFranchie` (§ 1.2) est revue à l'étape R2.

### 2.7 Aucune revue imposée, et le budget (D17, D19)

- **Rien n'est attendu** : pas de revue calculée « à préparer », pas d'alerte `periode_non_revue`, pas de pastille « revue » au Budget, pas de lien entre une campagne de période et une revue. Les versions précédentes de ce document (Q3, Q4) sont remplacées.
- **Un seul budget** : la revue n'ajoute aucun montant qui vivrait à côté du budget. Avant l'acceptation, le budget proposé est une demande, affichée sur la revue avec son écart au budget actuel (en positif, « + 40 k€ demandés ») ; après, c'est le budget du projet, et la revue garde l'avant et l'après dans son instantané. Le mot « engagé » n'est pas employé (lexique budget : disponible, retenu, reliquat, dépassement).
- **Campagnes** : un budget relevé par une revue est lu par la campagne de période suivante comme toute modification du coût alloué (la synthèse unique fait le calcul) ; la revue ne retient ni ne planifie rien dans une campagne. Seule la suspension retire des campagnes de période à venir (§ 2.4).
- **Atterrissage (C4)** : inchangé ; il lit le budget du projet, désormais à jour après une revue.

### 2.8 Commandes et requêtes

| Commande (application) | Remplace | Droits (serveur, périmètre portefeuille) |
| --- | --- | --- |
| `preparerRevue { id, type, perimetre?, motif?, precision?, seance?, budgetPropose? }` | `planifierPorte` (création implicite) | architecte, porteur (ses initiatives) |
| `modifierRevue { revue, seance?, perimetre?, motif?, precision?, budgetPropose? }` | `planifierPorte` | idem ; refusé si tranchée ou décision soumise (sauf la séance) |
| `retirerRevue { revue, motif }` | — | idem ; refusé si décision soumise ou tranchée |
| `renseignerAttendu { revue, code, statut, note? }` | même nom, `porte` → `revue` | idem ; refusé sur un code dérivé |
| `forcerAttendu { revue, code, motif }` | — | architecte ; seulement un attendu d'architecture partiel à cause d'un avis avec réserves |
| `demanderAvisArchitecture { revue }` | même nom | idem |
| `proposerDecisionRevue { revue, issue?, montant?, dureeTrimestres?, decideur? }` | `proposerPorte` | architecte ; `montant` (et durée facultative) requis pour « réduit » et « suspendu » |

`effetValidation` applique l'issue à la revue désignée par le lien `franchit { revue, issue, montant?, dureeTrimestres? }` (§ 2.4). Les noms d'API anciens (`planifierPorte`, `proposerPorte`) disparaissent sans alias (Q6) ; ils sont retirés du catalogue d'API tools.

`lireValidation` rend `revues: RevueVue[]`, les lots couverts, l'étape courante, la **phrase de situation** et la **prochaine action** de la frise (PNG 01), toutes calculées par le serveur. Le front n'écrit aucune règle.

« Proposer un arbitrage » : le bouton de la fiche ouvre aujourd'hui un arbitrage entre deux initiatives. Le geste « Demander une revue » est une **entrée à part** dans « Autres actions » (B8, G5), qui ouvre `preparerRevue` (type intermédiaire, motif à choisir, périmètre prérempli : l'initiative, ou le lot depuis lequel on demande) ; « Proposer un arbitrage » y renvoie aussi par un premier choix. L'arbitrage entre initiatives ne change pas. Libellés (Q8 tranchée, B6) : l'ensemble s'appelle « Revue d'engagement » ; types « Porte A », « Porte B », « Revue intermédiaire » ; boutons « Préparer la porte A / B », « Demander une revue ». Montrés en PNG à l'étape R0.

### 2.9 Effets sur les autres écrans

- **Fiche initiative** (UX-E20, en maquette) : la frise garde Idée · Porte A · Avant-projet · Porte B · Construction · Livrée ; la porte B dit son périmètre (« lots L1, L2 ») et sa durée ; sur le segment Construction, la frise montre **la dernière revue intermédiaire tranchée, celle en cours s'il y en a une, et un compteur** (« 3 revues ») ; rien n'est « à préparer » d'office. Le détail est dans l'onglet Gouvernance (B7). Initiative suspendue : la phrase de situation dit « Suspendue depuis la revue du 15/03/2027 · reprise par une revue intermédiaire ». Onglet Gouvernance : une carte par revue, repliée si tranchée (instantané), celle en cours dépliée (PNG 05). Onglet Réalisation : les lots couverts portent la mention « validé en porte B » ou « validé en revue du … ».
- **Formulaire** (PNG 02 figé) : la confiance du chiffrage devient une mention calculée en lecture seule (§ 2.5).
- **Flash** : les échéances de gouvernance à J+7 comptent les séances ayant une revue inscrite. Pas de tuile « revues à préparer » (D17).
- **Deck de porte B** et dossier de porte : lisent `revueB(i)` (budget proposé, durée, périmètre) ; aucun changement de rendu. Deck de revue intermédiaire : hors périmètre (§ 5.3).
- **Budget** : aucun écran ne change ; après une revue acceptée, le budget du projet est à jour partout (la synthèse unique relit le coût alloué). L'historique de l'initiative montre l'écriture avec le motif de la revue.
- **Assistant et catalogue d'API** : les outils `planifierPorte` / `proposerPorte` deviennent `preparerRevue` / `proposerDecisionRevue`.

### 2.10 Sécurité

Mêmes droits qu'aujourd'hui (`permissions.ts`) ; chaque commande vérifie le périmètre du porteur côté serveur. Le budget proposé n'est rendu qu'aux rôles qui voient le budget (extension Budget active) ; sinon le champ est absent de la vue. L'écriture du budget à l'acceptation reste un effet de la décision, appliqué par le code, jamais par l'IA. Textes libres assainis. Aucune donnée client ; seeds fictives.

## 3. Données : pas de conversion (Q6)

Rien n'est en production (même choix que UX-E19) : **aucune étape de migration, aucune lecture tolérante, aucun alias d'API**. Un fichier qui porte encore `portes` ou un lien `franchit { porte }` est refusé par le schéma strict.

### 3.1 Réécriture des seeds et du jeu de la maquette

Les 11 fichiers de `seeds/referentiel/` qui portent `portes`, et `jeu.json` de la maquette, sont **réécrits** au nouveau modèle, à la main ou par le générateur, avec ces règles :

- chaque porte renseignée devient une revue (`INI-xxx-E1` pour A, la suivante pour B), avec sa décision, son issue, sa date (via une séance du Comité d'investissement à cette date, créée si besoin), ses attendus déclarés et son avis ; une revue B franchie reçoit son budget proposé (écart nul : le coût et la durée actuels de l'initiative, pour que rien ne bouge) ; une porte tranchée reçoit son `instantane` ;
- les décisions `porte` pointent la revue (`franchit { revue, issue }`), les avis d'architecture leur revue (`avis_sur { revue }`) ;
- les séances passées des portes déjà créées dans les jeux (PR 167, fil budget : type de la décision de porte, comité DSI ou comité du portefeuille, statut « close ») sont **requalifiées** `comite_investissement`, en même temps que la réécriture (étape R2/R3) ;
- ajouts (fictifs) : une porte B qui valide les lots L1 et L2 d'une initiative à trois lots ; une revue intermédiaire confirmée qui ajoute le lot L3 avec un budget relevé ; une revue intermédiaire en cours (motif arbitrage) ; une initiative en réalisation avec porte A non passée (J4) ; des séances « Comité d'investissement » (J5).

Puis `pnpm seeds:generer`, `pnpm --filter @cadre/maquette jeu:generer`, `pnpm --filter @cadre/api metamodele:generer`. Les zips des jeux hôpital et Lumenor (fichiers projet `seeds/coherent-13dec/`, fil « Rendre cohérents le jeu hôpital et le budget ») sont réécrits de la même façon, en coordination avec ce fil.

## 4. Ce qu'on ne touche pas

Le calcul budgétaire (synthèse unique) et la règle d'ajustement (réutilisée telle quelle), les campagnes et leurs gestes, l'arbitrage entre initiatives, le registre des décisions (types, cycle brouillon → soumise → acceptée), les séances, le deck de porte B (rendu).

## 5. Découpage en étapes

### 5.1 Contrat pour le front (avant tout développement)

`RevueVue { id, type, perimetre: { portee, lots: { id, titre }[] }, motif, seance: { id, libelle, date } | null, etat: 'franchie'|'ajournee'|'refusee'|'confirmee'|'reduite'|'refusee_demande'|'suspendue'|'arretee'|'prevue'|'a_planifier'|'non_passee', attendus: AttenduVue[] (avec `auto`, `indication`), budgetPropose?: { avantVu, ecart, budgetChangeDepuis: boolean }, voletBudget?: { avant, demande, accorde: … | null, apres, inchange: boolean, decision: 'en_attente'|'valide'|'valide_en_partie'|'reporte'|'refuse'|'arrete'|'suspendu' }, instantane?, avis?, gestes[] }` et, dans `ValidationVue`, `lotsCouverts`, `maturite`, `situation` (phrase) et `prochaineAction`.

### 5.2 Étapes

| Étape | Contenu | Modèle | Garde |
| --- | --- | --- | --- |
| R0 | PNG : frise avec périmètre de la B et revues intermédiaires, fenêtre « Demander une revue » (motif, périmètre, budget proposé), volet budget de la validation (avant, demande, après, décision), carte revue dans Gouvernance, maturité en lecture seule dans le formulaire ; validés par le porteur | Sonnet | validation porteur |
| R1 | Maquette Vue (sur la fiche UX-E20 une fois versée), logique simulée et signalée | Sonnet | validation porteur |
| R2 | Domaine : type d'instance `comite_investissement`, schéma `RevueEngagement`, périmètre et lots couverts, paramétrage, issues, effets (budget par la règle d'ajustement), attendus dérivés, maturité calculée, état `non_passee`, retrait de `porte_non_tracee` ; tests unitaires | Sonnet | tests ciblés |
| R3 | Réécriture des seeds et du jeu de la maquette (Q6 : sans conversion) | Sonnet | seeds relus par le schéma, test de concordance maquette |
| R4 | Application et API : commandes § 2.8, `lireValidation`, effets à l'acceptation, droits | Sonnet | tests de use case et API |
| R5 | Alerte `lot_hors_perimetre` (Q11), Flash (séances), catalogue d'API, deck et dossier de porte | Sonnet | tests ciblés |
| R6 | Front branché sur le serveur, relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | Sonnet puis Opus | suite complète au versement |

Une étape serveur à la fois ; R2 à R4 ne touchent pas les fichiers budget du fil « Rendre cohérents le jeu hôpital et le budget » (la règle d'ajustement est appelée, pas modifiée).

### 5.3 Hors périmètre (noté)

Deck ou dossier de revue intermédiaire ; revue d'engagement portant sur plusieurs initiatives à la fois (portefeuille) ; rythme de revues imposé (écarté par le porteur, D17).

## 6. Décisions prises (porteur, 13 décembre 2026)

- D1 : un seul objet « revue d'engagement », trois types A, B, Intermédiaire ; l'intermédiaire se répète.
- D2 : une revue peut porter sur des lots, ou non (précisé par D18).
- D3 : ~~déclenchement chaque trimestre, à chaque lot, ou à la demande~~ remplacé par D17.
- D4 : la revue se passe en séance ; sa date est celle d'une séance.
- D5 : une initiative en réalisation qui n'a pas passé une porte voit cette porte grisée, sans statut, sans alerte.
- D6 : attendus cochés automatiquement à partir des données ; architecture = avis favorable de la Design Authority ; chiffrage automatique avec « macro » ou « ferme » ; cadrage détaillé à la main.
- D7 (Q1, complétée par D23) : issues de la revue intermédiaire = confirmer, réduire, refuser, suspendre, arrêter ; nouvel état « suspendue ». Réduire et suspendre remettent à jour le budget du projet (D19).
- D8 (Q2) : la revue intermédiaire demande un montant (requis) ; la durée est facultative.
- D9 (Q3) et D10 (Q4) : ~~rythme par période, revues attendues montrées~~ remplacés par D17.
- D11 (Q6) : pas de conversion des données ; seeds et jeu réécrits.
- D12 (Q7) : revue intermédiaire seulement pour un projet lancé (en réalisation ou suspendu).
- D13 (Q8) : noms à l'écran « Porte A », « Porte B », « Revue intermédiaire », ensemble « Revue d'engagement ».
- D14 (Q9a) : avis « avec réserves » de la Design Authority = attendu partiel, que l'architecte peut forcer avec un motif.
- D15 (Q9b) : nouveau type d'instance « Comité d'investissement », instance par défaut des portes A, B et des revues intermédiaires.
- D16 (relecture S1) : ~~confiance déclarée dans le formulaire~~ remplacée par D19 (maturité calculée).
- D17 (20 h 04) : **on n'impose aucune revue** ; tant que le plan roule, rien n'est demandé ; on repasse en revue intermédiaire seulement pour obtenir plus ou faire arbitrer.
- D18 (20 h 04, Q5) : une initiative a **une** porte A, **une** porte B et n revues intermédiaires ; une revue B ou intermédiaire porte un périmètre : l'initiative ou une liste de lots ; un lot hors du périmètre validé demande de repasser.
- D19 (20 h 04) : le budget demandé en comité est un **budget proposé** ; validé, il **devient le budget du projet** ; réduire ou suspendre remettent à jour le budget du projet ; la porte B engage une **durée** ; avant la porte B, le chiffrage n'est que « macro ».
- D20 (20 h 04) : les revues passées sont **figées** (instantané).
- D22 (21 h 02, Q11) : un lot qui démarre hors du périmètre validé montre un signal orange, jamais bloquant.
- D23 (21 h 02, T1) : une revue intermédiaire peut être refusée sans arrêter le projet (issue « refusé ») ; « arrêter » reste une issue à part.
- D24 (21 h 02, Q10) : le périmètre d'une revue est n'importe quel ensemble de lots ou toute l'initiative ; seul ce qui est dedans est engagé.
- D21 (20 h 09) : la validation d'une revue porte un **volet budget** : budget avant, demande, budget après, validé ou KO (§ 2.4).

## 7. Questions ouvertes au porteur (une à la fois)

- **Q1 — Issues de la revue intermédiaire.** *Réponse (13 décembre 2026) : confirmer, réduire, suspendre, arrêter, avec l'état « suspendue ».*
- **Q2 — Montant et période.** *Réponse (13 décembre 2026) : la revue demande d'abord un budget (montant requis) ; la durée est facultative.* Complétée par D19 (le montant validé devient le budget du projet).
- **Q3 — Rythme par client.** *Réponse (13 décembre 2026) : à la demande, trimestriel en campagnes trimestrielles.* **Remplacée par D17** (aucun rythme).
- **Q4 — Revues attendues.** *Réponse (13 décembre 2026) : les montrer, les gens choisissent la séance.* **Remplacée par D17** (rien n'est attendu) ; reste : la séance est choisie par les gens.
- **Q5 — Lot.** *Réponse (13 décembre 2026, 20 h 04) : une porte B, n revues intermédiaires ; la revue porte un périmètre, l'initiative ou des lots (D18).*
- **Q6 — Conversion (E1).** *Réponse (13 décembre 2026) : réécrire les jeux, sans conversion.*
- **Q7 — Revue intermédiaire avant la porte B (E2).** *Réponse (13 décembre 2026) : non, projet lancé seulement.*
- **Q8 — Noms à l'écran (B6).** *Réponse (13 décembre 2026) : « Revue d'engagement » ; « Porte A », « Porte B », « Revue intermédiaire ».*
- **Q9a — Avis avec réserves (B3).** *Réponse (13 décembre 2026) : partiel, mais l'attendu peut être forcé.*
- **Q9b — Comité d'investissement (B9).** *Réponse (13 décembre 2026) : un comité à part, qui passe la porte A, la porte B et les revues intermédiaires.*
- **Q10 — Que vaut le montant proposé ?** *Réponse (13 décembre 2026, 21 h 02) : le périmètre est n'importe quel ensemble de lots, ou toute l'initiative ; ce qui est dans le périmètre est engagé, un lot hors périmètre demande une revue pour engager son budget (D24).* Le budget écrit est donc le budget validé à ce jour (périmètre couvert) ; la revue range le budget vu à la saisie et l'écart demandé, et écrit budget courant + écart accordé.
- **T1 — Demande refusée, le projet continue.** *Réponse (13 décembre 2026, 21 h 02) : « un refus est un refus » : refuser la demande ne doit pas abandonner le projet ; issue `refuse` ajoutée, distincte d'« arrêté » (D23).*
- **Q11 — Lot qui démarre hors du périmètre validé.** *Réponse (13 décembre 2026, 21 h 02) : oui, signal orange sans bloquer (RG-REV-27, D22).*
