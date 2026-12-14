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

Décisions du porteur : § 6 (D1 à D24). Deux relectures de cohérence (fil « Évaluer l'usabilité de Cadre », fichier projet `usabilite/relecture-revue-engagement.md`, remarques A1 à E3 puis S1 à S11) sont intégrées ; les décisions du porteur du 13 décembre à 20 h 04 en corrigent une partie (§ 6, D17 à D20). Toutes les questions sont tranchées (Q11, T1 et Q10 le 13 décembre à 21 h 02). Troisième relecture (T1 à T12) intégrée. **Complément du 14 décembre 2026 (§ 8)** : options de la décision, document unique, volet budgétaire partagé, « Validé en partie », décideur nommé, boutons, après la maquette R1 ; questions Q12 à Q15, toutes tranchées le 14 décembre (D31 à D34) : LLD close.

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

Deck de revue intermédiaire (le dossier, lui, entre au § 8.7) ; revue d'engagement portant sur plusieurs initiatives à la fois (portefeuille) ; rythme de revues imposé (écarté par le porteur, D17).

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
- D25 (23 h 13, image v3) : une décision a **plusieurs options** (deux par défaut, « + Ajouter une option ») ; le comité retient l'une d'elles (§ 8.1).
- D26 (23 h 12) : **un seul document lié** pour toute la décision, qui décrit les options (§ 8.2).
- D27 (23 h 07 et 23 h 15) : le volet « Validation budgétaire » est **le même** sur la porte B, la revue intermédiaire et la fiche décision ; il se fige après la séance (§ 8.3).
- D28 (images figées) : « Validé en partie » est une décision du comité (§ 8.4) ; le décideur est une **personne**, nommée par l'annuaire (§ 8.8).
- D29 (23 h 32, LLD fiche initiative Q1) : l'onglet Gouvernance de la fiche initiative se fait avec la revue d'engagement.
- D30 (23 h 33, LLD fiche initiative Q2) : le budget fait foi comme coût de build.
- D34 (14 décembre, 7 h 39, Q15) : case « avec réserves » sous « Validé » (motif requis), « Ajourner » dans « Autres actions ».
- D33 (14 décembre, 7 h 38, Q14) : la **recommandation est libre** entre les options ; l'écart avec la demande du projet est signalé.
- D32 (14 décembre, 7 h 36, Q13) : la nature de la demande (initiale ou supplémentaire) est **choisie par l'utilisateur** ; saisie en total ou en supplément maintenue.
- D31 (14 décembre, 7 h 34, Q12) : la porte A peut valider un **budget d'études** facultatif (montant seul) ; le chiffrage reste macro.

## 7. Questions ouvertes au porteur (une à la fois)

Questions du complément R1 (Q12 à Q15) : § 8.12.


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

## 8. Complément R1 : fiche décision, options, document, décideur (14 décembre 2026, Opus)

> Écrit après la maquette R1 jugée conforme (branche locale `claude/revue-engagement-r1`, commit `72bac2af`, aperçu « Cadre maquette » 1797204300-3304). Références figées : `usabilite/revue-engagement/porte-b-validation-budgetaire.png` et `fiche-decision-avec-options-v3.png` (v1 et v2 périmées) ; écarts relevés et levés : `usabilite/revue-engagement/comparaison-r1-4aa428c7/ecarts-r1.md`. Démo de la maquette : porte B d'INI-001, DEC-037 (porte sur INI-007), INI-004 (porte B figée « validée en partie » 80 + 210 = 290 k€, revue intermédiaire sur L4). **Aucun code.** Ce paragraphe complète les § 2 à 5 ; là où il les précise, il l'emporte.

### 8.0 Ce que la maquette simule et qui manque au serveur

| # | Simulé par R1 | Où le serveur le rangera | § |
| --- | --- | --- | --- |
| C1 | Options d'une décision (2 par défaut, « + Ajouter une option », une recommandée) | `Decision.options` | 8.1 |
| C2 | Option retenue au moment de rendre la décision, option écartée ensuite | `Decision.optionRetenue`, instantané de la revue | 8.1, 8.5 |
| C3 | Un seul document lié pour toute la décision (déposé ou en lien) | `Decision.document` | 8.2 |
| C4 | Volet « Validation budgétaire » identique sur porte B, revue intermédiaire et fiche décision, figé après séance | `voletBudget` (§ 2.4), étendu | 8.3 |
| C5 | « Validé en partie » | issue `go_partiel` (B), `reduit` (intermédiaire) | 8.4 |
| C6 | Séance « Comité d'investissement du … », avis préalable nommé (« Design Authority du 21/01/2027 · demandé, avant la porte ») | type d'instance déjà prévu (§ 2.3), lectures calculées | 8.6 |
| C7 | Boutons « Préparer le dossier », « Proposer la décision ▾ », « Rendre la décision » | gestes calculés par le serveur | 8.7 |
| C8 | Décideur = une personne (« Claire Bernard, présidente du comité ») | `Decision.decideur` devient une personne désignée | 8.8 |

### 8.1 Options de la décision (C1, C2)

**Modèle** (`domaine/src/objets/decision.ts`, champ nouveau, vide par défaut) :

| Champ | Type | Règle |
| --- | --- | --- |
| `options` | `OptionDecision[]`, 0 à 8 | vide pour toute décision existante (aucune conversion) |
| `compteurOptions` | entier | jamais décrémenté ; ID `O1`, `O2`… jamais réutilisé |
| `optionRetenue` | `OptionId` \| `'aucune'` \| null | posé par le code quand la décision est rendue (§ 8.5), jamais saisi à part ; null avant |

`OptionDecision = { id: 'O<n>', titre: texte 1 à 120, resume: texte ≤ 300, recommandee: boolean, demande: DemandeOption | null }`.
`DemandeOption = { perimetre: PerimetreRevue, ecart: { montant: number | null, dureeTrimestres: number | null } }`, le même rangement que `budgetPropose` (§ 2.2) : un écart au budget validé à ce jour.

Règles (`ErreurMetier`, codes entre parenthèses) :
- RG-REV-32 : au plus 8 options ; titres non vides et distincts dans la décision (`option_titre_double`) ; textes assainis à l'affichage.
- RG-REV-33 : **décision de revue** (lien `franchit { revue }`) : l'option `O1` **est la demande du projet**. Le code la crée à `proposerDecisionRevue`, recommandée ; sa `demande` vaut `null` dans le fichier et se **lit sur la revue** (`perimetre`, `budgetPropose`) tant que la décision n'est pas rendue, pour qu'il n'existe jamais deux chiffres de la même demande. Son titre se modifie ; ses chiffres se modifient par `modifierRevue` (§ 2.8). Elle ne se retire pas (`option_demande_non_retirable`). La recommandation est **libre** (Q14 tranchée, D33) : n'importe quelle option peut être la recommandée, une seule à la fois ; `O1` l'est à la création.
- RG-REV-34 : sur une décision de revue, les autres options portent une `demande` complète : périmètre (RG-REV-25), écart de montant (requis avec l'extension Budget, `chiffre_manquant`) et durée (requise pour une porte B, facultative pour une intermédiaire, comme la demande du projet) ; revue A : `demande` nulle (pas de budget à la porte A, sauf réponse contraire à Q12). Les refus de la règle d'ajustement (§ 2.4, T3) sont contrôlés à l'enregistrement de l'option, avec leur message.
- RG-REV-35 : les autres types de décision (ADR, arbitrage, avis) peuvent porter des options **sans** `demande` (titre et résumé seulement) ; une seule `recommandee` au plus.
- RG-REV-36 : les options ne se modifient plus une fois la décision rendue (acceptée ou rejetée) (`decision_figee`).
- « 2 par défaut » : l'écran ouvre deux emplacements ; seul ce qui est rempli est enregistré. Une décision avec la seule option `O1` reste valable (on n'impose rien, D17).

**Calculé par le serveur** : pour chaque option d'une décision de revue, son **volet budget** (`voletParOption`, § 8.3), la phrase « 980 k€ sur 3 trimestres, le lot L3 repasse en revue » (lots du périmètre et lots laissés hors de la demande), et l'état après séance (`retenue`, `ecartee`).

### 8.2 Un seul document lié (C3)

**Modèle** : `Decision.document: DocumentDecision | null` (défaut null).
`DocumentDecision = { nature: 'lien', url: UrlHttps, libelle } | { nature: 'fichier', chemin: CheminPieceJointe }`, plus `par`, `le`. `UrlHttps` et ses contrôles (https seul, sans identifiants, jamais téléchargé, RG-MEP-014) sont **réutilisés** depuis `mises-en-production.ts` (déplacés dans `objets/commun.ts`, avec ré-export pour ne rien casser).

Règles :
- RG-REV-37 : un seul document par décision ; « Remplacer » écrase l'ancien, que l'historique de la décision garde. `nature: 'fichier'` désigne une pièce déjà jointe **à la décision** (dépôt par le geste existant `joindreDocument`) ; une pièce absente est refusée (`piece_inconnue`).
- RG-REV-38 : le document ne se change plus une fois la décision rendue (`decision_figee`).
- Calculé : `format` (DOCX, PPTX, PDF, XLSX, LIEN) d'après l'extension du nom ou de l'adresse, pour la pastille de l'écran.
- Le dossier généré par « Préparer le dossier » (§ 8.7) reste joint à l'**initiative** comme aujourd'hui ; il n'est jamais posé tout seul comme document de la décision (l'écran propose « Utiliser comme document de la décision », un geste explicite).
- Sans document, rien n'est bloqué ni signalé (D17).

### 8.3 Volet « Validation budgétaire », le même partout (C4)

Une seule fonction de domaine, `voletBudget(revue, synthese, choix?)`, rend le volet du § 2.4 ; **trois écrans le lisent** sans rien recalculer : la carte de la revue (onglet Gouvernance, porte B et revue intermédiaire), la fiche décision, le dossier de porte. Ajouts au § 2.4, tirés des images :

| Case | Avant la séance | Après la séance (figé) |
| --- | --- | --- |
| 1 | **Déjà validé** : budget validé à ce jour (coût total alloué lu dans la synthèse unique), avec sa provenance calculée : la dernière revue qui l'a écrit (« Porte A du 15/10/2026 », « Porte A + Porte B ») ou « repris de la fiche » | **Budget avant** (instantané) |
| 2 | **Demande** : écart demandé, avec sa nature (`initiale` / `supplementaire`, choisie, D32), le périmètre, la durée et la période « T2 2027 → T4 2027 · fin recalculée par Cadre » | **Demande initiale / supplémentaire** (instantané) |
| 3 | **Budget après** = déjà validé + demande, « si la demande est accordée » | **Accordé** : montant accordé, « en totalité » ou « en partie », et par qui (nom du décideur) |
| 4 | **Décision du comité** : « à rendre en séance », avec les issues permises du type | **Budget du projet** = budget avant + accordé, avec la décision (« Validé », « Validé en partie »…) et la maturité (« chiffrage ferme sur L1 et L2 ») |

- **Hors de cette demande** (bandeau orange de l'image, calculé) : les lots ni couverts (RG-REV-28) ni dans le périmètre demandé, avec leur coût demandé ; absent quand il n'y en a pas. Les lots déjà couverts n'y figurent jamais (écart C2 de la comparaison R1).
- Sur la **fiche décision**, le volet est en **lecture seule** : chiffres de l'option recommandée avant la séance (case 2 « Demande initiale · Option 1 »), de l'option retenue après. La saisie se fait sur la revue (onglet Gouvernance) ou dans l'option.
- `voletParOption` : un volet par option d'une décision de revue, pour que le panneau « Rendre la décision » montre les chiffres de l'option choisie sans que le front calcule.
- L'**instantané** (§ 2.2, D20) ajoute : `optionRetenue`, `nature` de la demande, `accorde { montant, dureeTrimestres, enTotalite }`, `decideur`. La porte figée affiche la pastille « figée » et ses quatre cases ; le tableau Décisions et l'historique lisent la même décision affichée.
- Sans l'extension Budget ou pour un rôle qui ne voit pas le budget : seule la ligne durée existe (§ 2.10).

### 8.4 « Validé en partie » (C5)

L'écran propose trois choix principaux, **Validé**, **Validé en partie**, **Refusé**, plus **Suspendu** et **Arrêté** pour une revue intermédiaire. Le serveur les traduit en issue :

| Choix à l'écran | Porte A | Porte B | Revue intermédiaire |
| --- | --- | --- | --- |
| Validé | `go` | `go` | `confirme` |
| Validé, case « avec réserves » cochée (motif requis) | `go_reserves` | `go_reserves` | — |
| Validé en partie | refusé (`partiel_sans_budget`), sauf réponse oui à Q12 | **`go_partiel`** (nouvelle issue) | `reduit` |
| Refusé | `no_go` | `no_go` | `refuse` |
| Suspendu, Arrêté | — | — | `suspendu`, `arrete` |
| Ajourner (« Autres actions ») | `ajourne` | `ajourne` | — |

- RG-REV-39 : « Validé en partie » exige un montant accordé **strictement inférieur** à la demande de l'option retenue, ou une durée accordée plus courte (`partiel_sans_ecart`). Inversement, « Validé » avec un montant accordé plus bas est refusé avec le message « choisir Validé en partie » (`valide_montant_reduit`). Le montant accordé ne dépasse jamais la demande (`accorde_superieur_demande`).
- `go_partiel` a les effets d'un `go` (§ 2.4) au montant accordé : cycle inchangé, budget du projet = budget avant + accordé, périmètre de l'option retenue ajouté aux lots couverts, chiffrage ferme sur ce périmètre, RG-REV-26 et RG-VPB-06 s'appliquent. Il compte comme franchie pour `porteFranchie`, `porteBAtteinte`, `lotsCouverts`. Le paramétrage de la porte B gagne l'issue (fichiers clients sans elle : ajoutée à la lecture, valeur par défaut).
- Le périmètre ne se réduit pas dans le panneau : pour engager moins de lots, on retient une autre option (ou on en ajoute une).
- Libellé du tableau Décisions et de la frise : « Validée en partie » (écart C3 levé dans R1).

### 8.5 Rendre la décision (C2, C5, C7)

Nouvelle commande **`rendreDecisionRevue`** (remplace, pour les décisions de revue, `deciderAdr` + `issuePorte`) :

`{ decision, optionRetenue: OptionId | 'aucune', choix: 'valide'|'valide_en_partie'|'refuse'|'suspendu'|'arrete'|'ajourne', avecReserves?: boolean, montantAccorde?: number, dureeAccordee?: number, motif?: string, seance?: InstanceId }`

- Préremplissage servi par le serveur (`prerempli` de la lecture, § 8.10) : option recommandée, choix « Validé », montant et durée de cette option (écart C10 de la comparaison R1). Changer d'option dans le panneau change le préremplissage (lu dans `voletParOption`).
- RG-REV-40 : `optionRetenue: 'aucune'` n'est permis qu'avec Refusé, Ajourner ou Arrêté (`option_requise`). Le motif est requis sauf pour un « Validé » en totalité (« facultatif si tout est accordé »), comme le montre l'image.
- Effet, **écrit par le code dans une seule écriture de l'initiative** puis de la décision (même ordre et même reprise sur erreur que l'acceptation d'aujourd'hui) : si l'option retenue n'est pas `O1`, son périmètre et sa demande **remplacent** ceux de la revue (le volet suit l'option retenue) ; puis l'issue est appliquée par `appliquerIssueRevue` (§ 2.4) avec le montant accordé ; l'instantané est posé ; la décision passe `acceptee` (`optionRetenue`, `validePar`, trace avec le motif et la séance). Les options non retenues sont « écartées » (calculé, rien n'est écrit sur elles).
- Droits : action `rendreDecisionRevue` = rôle **décideur** (comme `deciderAdr`), sur le portefeuille de l'initiative ; refus `budget_non_visible` du § 2.4 (T7). L'assistant ne la propose jamais (`COMMANDES_JAMAIS_PROPOSEES`, ligne demandée au fil de la refonte d'API, § 8.11).
- `deciderAdr` refuse désormais une décision liée à une revue (`utiliser_rendre_decision`) ; il reste pour les ADR, arbitrages et avis. Le report en séance (« reporte », « complément demandé ») reste sur `deciderAdr` : il ne tranche pas la revue.

### 8.6 Séance en comité d'investissement (C6)

Le type `comite_investissement` est déjà décidé (Q9b, § 2.3). Le complément ne porte que sur ce que l'écran lit :
- **Séances proposées** (« choisie dans le calendrier ») : `seancesPossibles(revue)` = séances à venir, planifiées, qui conviennent (`seanceConvient` : type de l'instance de la revue, portefeuille compatible), triées par date ; la séance courante même passée y figure (régularisation, RG-REV-05).
- **Libellé** : « Comité d'investissement du 26/01/2027 », « dans 44 jours · ordre du jour à valider » (jours calculés à la date du serveur, état de l'ordre du jour lu sur la séance). Le tableau Séances de la fiche initiative lit les mêmes séances (écart R3 levé dans R1).
- **Avis préalable** : `avisPrealable { seance: { libelle, date } | null, etat: 'a_demander'|'demande'|'favorable'|'reserves'|'defavorable', position: 'avant'|'apres' }`, où `position` compare la séance de la Design Authority à celle de la revue (RG-REV-19).
- Seeds : séances globales « Comité d'investissement » (sans portefeuille) aux dates des portes réécrites (§ 3.1) ; aucune séance de porte ne reste « Comité DSI » (écart 1 de R1).

### 8.7 Les trois boutons (C7)

Les gestes sont **calculés par le serveur** (`gestes[]` de `RevueVue` et de la lecture de décision), le front ne fait qu'afficher :

| Bouton | Où | Visible quand | Commande | Droits |
| --- | --- | --- | --- | --- |
| Préparer le dossier (de porte A, de porte B, de la revue) | carte de la revue | revue non tranchée | `preparerDossierRevue { revue }` (remplace `preparerDossierPorte { initiative, porte }`) | architecte, porteur |
| Proposer la décision ▾ | carte de la revue | revue non tranchée, aucune décision ouverte ; sinon « Ouvrir DEC-xxx » | `proposerDecisionRevue` (§ 2.8) ; le menu ▾ choisit l'issue proposée (Validé, Validé en partie, Refusé…) ou aucune | architecte |
| Rendre la décision | en-tête de la fiche décision | décision soumise, non rendue, liée à une revue | `rendreDecisionRevue` (§ 8.5) | décideur |

- `proposerDecisionRevue` crée la décision en brouillon avec : le titre parlant composé par le code (« Porte B · Lancement · Portail self-service distributeurs »), l'option `O1` (§ 8.1), le décideur (§ 8.8), l'instance et la séance de la revue.
- **Dossier de la revue intermédiaire** : nouveau, sur le même chemin que le dossier de porte A (faits calculés, rendu pptx, sans récit IA), avec le motif, le volet budget et les lots couverts ; nommé `dossier-revue-<INI>-<E n>-v<N>.pptx`, jamais remplacé. Le deck de porte B ne change pas. (Le § 5.3 mettait ce dossier hors périmètre ; la maquette R1 l'a ajouté.)
- Après la séance : « Exporter en slide » (export existant de la décision) remplace « Rendre la décision » ; « Modifier » disparaît (décision figée).

### 8.8 Le décideur est une personne (C8)

- **Modèle** : `Decision.decideur` passe de `string` (souvent un code d'instance : « comite_dsi ») à `PersonneDesignee | null` (annuaire ou texte libre, TECH-E02-F09). Un texte libre reste lisible tel quel par le schéma.
- **Défaut** : à `proposerDecisionRevue`, le responsable de la séance de la revue (`Instance.responsable`) ; sans séance, null (« décideur à désigner »). Si la séance de la revue change et que le décideur est encore celui de l'ancienne séance, il suit ; s'il a été modifié à la main, il reste. `proposerPorte` ne met plus jamais un code d'instance dans `decideur`.
- **Affichage** : nom lu dans l'annuaire (`noms`, `NomPersonne`), jamais l'identifiant (écart R4 de R1) ; rôle calculé « préside la séance » quand il est le responsable de la séance (l'image dit « présidente du comité » ; le libellé neutre évite de deviner le genre).
- **Droits** : le champ est **informatif** (qui préside, qui a tranché). Le droit de rendre reste le rôle décideur sur le portefeuille ; `validePar` garde l'auteur réel du geste.
- **Lecteurs** à passer par `nomPersonneDesignee` : `commandes/decisions.ts`, `validation.ts`, `arbitrage.ts`, `assistant.ts`, `import.ts`, `rendu.ts`, `dossier/faits.ts`, `narration.ts`, `requetes/exporter-slide-*.ts`, `notifications/alertes.ts`, `api/src/routes-import-objets.ts` (12 fichiers au 14 décembre).

### 8.9 Conversion des données

- Options, option retenue, document : champs nouveaux, vides par défaut, **aucune conversion**.
- `go_partiel` : nouvelle valeur, aucune conversion.
- **Décideur** : des fichiers ont été chargés sur `develop-cadre` (essais), donc une **étape de migration** `decideurPersonne` dans `adaptateurs/fichiers/src/migration.ts` : un décideur égal à un code d'instance (`comite_dsi`, `comite_portefeuille`…) devient le responsable de la séance où la décision a été tranchée (trace), sinon null, noté au journal `decideur_a_designer` ; tout autre texte est gardé comme texte libre. Les seeds et le jeu de la maquette sont réécrits directement (§ 3.1) : DEC-037 avec ses deux options et son document (adresse fictive `https://documents.exemple.fr/…`), INI-004 avec sa porte B en `go_partiel` (80 + 210 = 290 k€) et sa revue intermédiaire sur L4, décideurs nommés.

### 8.10 Lectures et API (format cible de la refonte)

Toutes les nouvelles routes sont déclarées dans de **nouveaux** fichiers, avec une ligne dans `api/src/routes.ts`. Les anciennes routes de porte (`planifierPorte`, `proposerPorte`, `preparerDossierPorte`) sortent de `routes-dependances-validation.ts` sans alias (Q6).

`api/src/routes-revues.ts` :

| Route | Action |
| --- | --- |
| `POST /initiatives/{id}/revues` | `preparerRevue` |
| `PATCH /initiatives/{id}/revues/{revue}` | `modifierRevue` |
| `POST /initiatives/{id}/revues/{revue}:retirer` | `retirerRevue` |
| `PATCH /initiatives/{id}/revues/{revue}/attendus/{code}` | `renseignerAttendu` |
| `POST /initiatives/{id}/revues/{revue}/attendus/{code}:forcer` | `forcerAttendu` |
| `POST /initiatives/{id}/revues/{revue}:demander-avis` | `demanderAvisArchitecture` |
| `POST /initiatives/{id}/revues/{revue}:preparer-dossier` | `preparerDossierRevue` |
| `POST /initiatives/{id}/revues/{revue}:proposer-decision` | `proposerDecisionRevue` |

`api/src/routes-decisions-revue.ts` :

| Route | Action | Droits |
| --- | --- | --- |
| `GET /decisions/{id}/revue` | `lireDecisionRevue` : titre parlant, revue et initiative (noms), séance, décideur (nom, rôle), dossier (attendus), « Ce qui est demandé » (phrase), options avec `voletParOption`, document (`format`), volet budget, `prerempli`, « À savoir avant de trancher » (avis manquant, décision comparable lue par la jurisprudence existante), gestes | lecture de la décision ; montants absents si le budget n'est pas visible |
| `PATCH /decisions/{id}/options` | `definirOptionsDecision` (liste entière, IDs gardés) | architecte ; porteur pour une décision de revue de son initiative |
| `PATCH /decisions/{id}/document` | `definirDocumentDecision` (null pour retirer) | idem |
| `POST /decisions/{id}:rendre` | `rendreDecisionRevue` | décideur |

Le décideur se change par la modification de la décision (`modifierObjet`, champ `decideur` validé comme personne désignée dans `modifiable.ts`). `lireValidation` gagne, par revue : `seancesPossibles`, `avisPrealable`, `voletBudget` (§ 8.3), `horsDemande`, `decision` (ID, statut, titre) et `gestes`. Chaque action entre dans `PERMISSIONS` et dans `application/tests/controle-acces.test.ts` ; `pnpm catalogue:api` régénère la documentation.

### 8.11 Fichiers et ordre avec la LLD de la fiche initiative (PR 185)

Fichiers **réservés** à la refonte d'API, que ce lot ne modifie pas : `api/src/` `catalogue.ts`, `chemins.ts`, `openapi.ts`, `routes-aide.ts`, `serveur.ts`, `provenance.ts`, `outils-catalogue.ts`, `mcp-api.ts`, `agregats.ts`, `registre-assistant.ts`, `commandes-assistant.ts`, `swagger.ts`, `main.ts`, `chat.ts` ; `docs/api/` (hors régénération) ; `application/src/composition.ts`, `simulation/`, `chat/`, `commandes/chat-commande.ts`. Ce qu'il y faudrait est **demandé au fil de la refonte** : `rendreDecisionRevue` dans `COMMANDES_JAMAIS_PROPOSEES`, les nouveaux cas d'usage dans `composition.ts`, les outils renommés de l'assistant (§ 2.9).

Fichiers **communs** avec la fiche initiative (UX-E20), à prendre **après** elle :

| Fichier | Fiche initiative (F1 à F5) | Revue d'engagement |
| --- | --- | --- |
| `domaine/src/objets/initiative.ts` | retire `echeance`, `valeur.cout`, champs calculés | retire `portes`, ajoute `revues` |
| `domaine/src/modifiable.ts` | retraits de champs de l'initiative | `decideur` de la décision en personne désignée |
| `adaptateurs/fichiers/src/migration.ts` | étape `calendrierInitiative` | étape `decideurPersonne` |
| seeds, `generer-seeds.ts`, `jeu.json`, `scenario-*.ts`, zips des jeux | calendrier, coût | portes → revues, options, document, décideurs |
| `application/src/dossier/faits.ts`, `narration.ts` | coût, fin calculée | revue B, dossier de revue intermédiaire, nom du décideur |
| `application/src/securite/permissions.ts`, `tests/controle-acces.test.ts` | `definirCalendrier`, `apercuCalendrier` | actions § 8.10 |
| `api/src/routes.ts` | une ligne | deux lignes |

Fichiers propres à ce lot (la fiche initiative ne les touche pas) : `domaine/src/objets/decision.ts`, `revues-engagement.ts` (nouveau), `validation.ts`, `parametrage-validation.ts`, `decisions.ts`, `liens.ts`, `mises-en-production.ts` (déplacement de `UrlHttps`), `application/src/commandes/validation.ts`, `decisions.ts`, `dossier-porte.ts`, `deck-porte-b.ts`, `requetes/validation.ts`, `requetes/decision-revue.ts` (nouveau), `api/src/routes-dependances-validation.ts`, `routes-revues.ts` et `routes-decisions-revue.ts` (nouveaux), front `components/validation/*`, `utils/gouvernance-onglet.ts` et la fiche décision.

**Branche (porteur, 14 décembre 2026, 7 h 46)** : le serveur de la revue d'engagement se développe **sur la branche de la refonte d'API** (`lot/catalogue-api`), une fois E05 fusionnée dans cette branche. Les routes s'écrivent donc directement dans le registre de la refonte ; les fichiers « réservés » ci-dessus le restent pour ce lot, sauf accord du fil de la refonte.

**Ordre proposé** : 1) refonte d'API (en cours, `lot/catalogue-api`) ; 2) fiche initiative F1 à F6 ; 3) revue d'engagement R2 à R6 (§ 5.2), qui repart du résultat de 2). Un seul travail serveur à la fois. Seule exception possible, si le porteur veut gagner du temps : la partie de R2 limitée aux fichiers propres (schéma des options, du document et du décideur dans `objets/decision.ts`, `revues-engagement.ts`) peut se faire pendant F4-F5, sans toucher aux fichiers communs.

### 8.12 Questions au porteur (une à la fois)

- **Q12 — La porte A valide-t-elle un budget ?** Les images et la maquette montrent « Déjà validé 120 k€ · Porte A » (et 80 k€ pour INI-004), alors que ce document dit qu'à la porte A rien n'est écrit (macro). Recommandé : oui, la porte A peut valider un **budget d'études** facultatif (montant seul, sans durée), écrit comme les autres revues ; le chiffrage reste « macro ». Autre choix : la porte A n'écrit rien, et « Déjà validé » montre le budget saisi sur la fiche avec la mention « repris de la fiche ».
  *Tranchée par le porteur (14 décembre 2026, 7 h 34) : oui, budget d'études facultatif (D31).* Conséquences : `budgetPropose` de la revue A = écart de montant seul (durée nulle), facultatif ; s'il est validé, il est écrit par la règle d'ajustement comme pour les autres revues ; la porte A a donc un volet budget (sans durée) ; « Validé en partie » est permis à la porte A quand un montant est demandé (`go_partiel`) ; les options d'une décision de porte A peuvent porter un écart de montant ; le chiffrage reste « macro » (RG-REV-29 inchangée). Remplace « A : nul » au § 2.2 et « aucun budget écrit » au § 2.4 pour la porte A.
- **Q13 — Demande initiale ou supplémentaire : calculée ou choisie ?** Recommandé : calculée, « initiale » pour la porte B, « supplémentaire » pour une revue intermédiaire ; la saisie se fait toujours en écart (le budget après donne le total). Cela remplace la « saisie en total ou en supplément » de D21.
  *Tranchée par le porteur (14 décembre 2026, 7 h 36) : choisie par l'utilisateur (D32).* Conséquences : la revue (et chaque option chiffrée) porte un champ `nature: 'initiale' | 'supplementaire'`, saisi, prérempli par le type (initiale pour A et B, supplémentaire pour l'intermédiaire), modifiable jusqu'à ce que la décision soit soumise, figé dans l'instantané ; le montant se saisit au choix en total ou en supplément et reste rangé en écart (D21 maintenue). La nature est un libellé : elle ne change aucun calcul (budget après = déjà validé + écart).
- **Q14 — L'option recommandée est-elle toujours la demande du projet ?** Recommandé : oui (option 1) ; pour recommander autre chose, le projet change sa demande et garde l'ancienne comme option.
  *Tranchée par le porteur (14 décembre 2026, 7 h 38) : non, recommandation libre (D33).* Conséquences : `recommandee` se pose sur n'importe quelle option (une seule) par `definirOptionsDecision` ; `O1` reste la demande du projet, lue sur la revue ; la fiche décision montre les chiffres de l'option recommandée, et l'onglet Gouvernance ceux de la demande du projet. Quand les deux diffèrent, le serveur le dit sur les deux écrans (`recommandationDifferente: true`, « le projet demande l'option 1, l'option 2 est recommandée ») ; le panneau « Rendre la décision » est prérempli avec l'option recommandée.
- **Q15 — « Avec réserves » et « Ajourner »** absents du panneau de l'image. Recommandé : une case « avec réserves » sous « Validé » (motif requis) et « Ajourner » dans « Autres actions ».
  *Tranchée par le porteur (14 décembre 2026, 7 h 39) : comme recommandé (D34).* Toutes les questions du complément sont tranchées : **la LLD est close** et prête pour le développement serveur (R2 à R6), dans l'ordre du § 8.11.

### 8.13 Étapes (complètent le § 5.2)

| Étape | Ajout de ce complément |
| --- | --- |
| R2 | `OptionDecision`, `document`, `optionRetenue`, `decideur` personne, issue `go_partiel`, `voletBudget` (provenance, nature, accordé, hors demande), `voletParOption`, `seancesPossibles`, `avisPrealable`, déplacement de `UrlHttps` ; tests unitaires |
| R3 | migration `decideurPersonne` et son journal ; seeds et jeu (DEC-037, INI-004, INI-001, séances) |
| R4 | `rendreDecisionRevue`, `definirOptionsDecision`, `definirDocumentDecision`, `preparerDossierRevue`, `lireDecisionRevue`, refus de `deciderAdr` sur une décision de revue ; routes § 8.10 ; `PERMISSIONS` et contrôle d'accès |
| R5 | dossier de revue intermédiaire ; lecteurs du décideur (§ 8.8) |
| R6 | front de la fiche décision et de la carte de revue branchés ; badges « simulé » retirés ; relecture Opus |
