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

Pistes **non validées**, posées en questions au porteur (§ 7) : les issues de la revue intermédiaire, le montant et la période qu'elle engage, le rythme paramétrable par client, la création des revues attendues.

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
| Fichiers | `adaptateurs/fichiers/src/migration.ts` (étape `etapeValidation` : portes vides, `portes_non_tracees`), `format.ts` | conversion, lecture tolérante |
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

La porte devient une **revue d'engagement**. Les portes A et B sont deux types de revue ; leur règle de cycle ne change pas. La revue intermédiaire est nouvelle et ne change **pas** le cycle `validation`, sauf si son issue suspend ou arrête l'initiative (§ 2.4, à confirmer Q1).

### 2.2 Schéma `RevueEngagement` (domaine, `revues-engagement.ts`, nouveau)

Embarquée dans l'initiative (`revues: RevueEngagement[]`, max 60 ; `compteurRevues`, jamais décrémenté), comme les lots : pas de fichier propre, écriture atomique avec l'initiative, historique de l'initiative.

| Champ | Type | Règle |
| --- | --- | --- |
| `id` | `RevueIniId` (`INI-001-E3`, préfixe `E` : `R` est pris par les releases UX-E16) | attribué par le serveur, jamais réutilisé |
| `type` | `a` \| `b` \| `intermediaire` | fixe une fois créée |
| `declencheur` | `jalon` (A, B) \| `trimestre` \| `lot` \| `demande` | posé par le serveur selon le geste |
| `lot` | `LotIniId` \| null | facultatif pour tous les types ; doit être un lot de l'initiative |
| `trimestre` | `Trimestre` \| null | déclencheur `trimestre` : le trimestre revalidé |
| `motif` | `budget` \| `perimetre` \| `calendrier` \| `risque` \| `autre` \| null | intermédiaire seulement, requis |
| `precision` | texte ≤ 500 \| null | libre, affiché assaini |
| `seance` | `InstanceId` \| null | séance choisie ; nulle : « à planifier » |
| `dateHorsSeance` | `DateIso` \| null | **conversion seulement** (ancienne date `prevue` sans séance trouvée) ; jamais posée par un geste |
| `instance` | `TypeInstance` \| null | nul : celle du paramétrage du type |
| `engagement` | `{ montant, debut, fin }` \| null | intermédiaire seulement (Q2 tranchée) : **montant requis** (euros) ; `debut` et `fin` (`AAAA-Tn`) **facultatifs** : la durée n'est pas imposée |
| `attendus` | `AttenduPorte[]` | **seulement** les attendus déclarés à la main (cadrage détaillé…) |
| `avisArchi`, `avis` | `DecisionId` \| null, `AvisArchitecture` \| null | avis de la Design Authority rattaché à **cette** revue |
| `decision`, `issue`, `trancheeLe` | comme aujourd'hui | posés par l'acceptation de la décision |
| `creeLe`, `creePar` | `DateIso`, `Personne` | trace |

Le champ `portes` de l'initiative **disparaît** (conversion § 3). Les fonctions de lecture `revueA(i)`, `revueB(i)` rendent la revue du type la plus récente (franchie en priorité, sinon non tranchée, sinon la dernière ajournée) ; `porteFranchie`, `porteBAtteinte`, `maturiteChiffrage`, `statutBudgetCoherent` gardent leur sens et lisent ces fonctions.

Règles de forme (refus serveur, `ErreurMetier`) :
- RG-REV-01 : au plus **une revue non tranchée** par couple (type, lot) ; au plus une revue `a` et une `b` **franchies**.
- RG-REV-02 : une revue `b` ne se crée pas tant qu'aucune `a` n'est franchie, sauf si la porte A est « non passée » (§ 2.6) ; jamais bloquant pour la séance : c'est une alerte, pas un refus.
- RG-REV-03 : une revue `intermediaire` suppose l'initiative `en_realisation` (ou `suspendue`, Q1).
- RG-REV-04 : une revue tranchée ne se modifie plus ; une revue non tranchée sans décision soumise se retire.
- RG-REV-05 : la séance choisie doit convenir (`seanceConvient` : même type d'instance, portefeuille compatible), ne pas être close et ne pas être passée. Une séance passée reste possible pour **régulariser**, signalée (G3 : « avis après la porte signalé mais possible »).

### 2.3 Paramétrage (`parametrage-validation.ts`)

On garde `portes.a` et `portes.b` tels quels (fichiers clients compatibles) et on ajoute :

```yaml
revues:
  intermediaire:
    libelle: Revue intermédiaire
    attendus: [engagement_chiffre, avancement_lots, raf_reestime]
    issues: [confirme, reduit, suspendu, arrete]   # Q1
    instance: comite_dsi
    prerequis: null
  rythme: [demande]                               # Q3 : sous-ensemble de [trimestre, lot, demande]
```

`IssuePorte` devient `IssueRevue` : `go`, `go_reserves`, `ajourne`, `no_go` (A, B) et `confirme`, `reduit`, `suspendu`, `arrete` (intermédiaire). Le paramétrage ne propose que les issues du type (`issuePermise`).

« Comité d'investissement » (J5) : **pas de nouveau type d'instance**. C'est le libellé d'une séance de comité DSI ou de portefeuille ; le jeu en crée (fil jeu hôpital). Ajouter un type `comite_investissement` reste possible plus tard si un client le demande.

### 2.4 Effet d'une revue tranchée (`appliquerIssueRevue`, remplace `appliquerIssuePorte`)

| Type | Issue | Effet sur l'initiative |
| --- | --- | --- |
| `a`, `b` | go, go avec réserves, ajourné, no-go | **inchangé** (`validationApresPorte`) |
| `intermediaire` | confirmé | aucun changement de cycle ; l'engagement est « revu » pour sa période (§ 2.7) |
| `intermediaire` | réduit | comme confirmé ; le montant engagé est celui saisi à l'issue (≤ celui demandé). **Le coût alloué n'est pas modifié automatiquement** : la fiche propose l'ajustement existant (F06) prérempli, motif = ID de la revue (Q1) |
| `intermediaire` | suspendu | `validation: suspendue` (nouvel état, Q1 tranchée) ; les lots en cours restent tels quels, alerte orange `lot_en_cours_suspendue` ; reprise par une nouvelle revue intermédiaire « confirmé » |
| `intermediaire` | arrêté | `validation: abandonnee`, motif d'abandon = « Arrêtée en revue `INI-001-E4` » (texte composé par le code, ID seulement) ; réactivation par le geste existant (UX-E01-F06) |

RG-VPB-06 reste : une revue `b` ne se franchit pas sans valeur déclarée. L'acceptation est toujours faite par la décision ; aucun effet n'est écrit par l'IA.

### 2.5 Attendus cochés automatiquement (section 9 du document, décisions du 13 décembre)

`attendusDerives` s'étend ; un attendu dérivé **n'est plus déclarable** à la main (le serveur refuse `renseignerAttendu` sur ce code).

| Code | Porte | Fourni quand (calcul serveur) | Indication affichée |
| --- | --- | --- | --- |
| `valeur`, `valeur_declaree`, `complexite`, `portefeuille_origine`, `lots` | A, B | inchangé | — |
| `macro_chiffrage` | A | coût demandé non nul (`sousEnveloppes` non vides) | « macro » ou « ferme » (`maturiteChiffrage`) |
| `chiffrage_ferme` | B | coût demandé non nul **et** phasé sur les `trimestresFermes` qui suivent la séance | « macro » ou « ferme » |
| `charge_transverse` | B | % transverses de l'initiative ou de l'exercice connu | — |
| `archi_simple` | A | avis **favorable** (ou avec réserves : partiel) de la Design Authority rattaché à la revue | nom et date de la séance DA |
| `hld` | B | document `hld` lié (UX-E16) **et** avis favorable de la Design Authority | partiel si un seul des deux |
| `analyse_secu` | B | document `securite` lié **et** avis favorable de la Design Authority | partiel si un seul des deux |
| `cadrage` | B | **à la main** (décision du porteur) | — |
| `engagement_chiffre` | intermédiaire | `engagement` saisi (montant ; période facultative) | — |
| `avancement_lots` | intermédiaire | tous les lots non abandonnés ont un statut à jour (aucun « planifié » dont le début est passé) | — |
| `raf_reestime` | intermédiaire | reste à faire revu (`resteAFaire`) sur l'exercice | — |

Avis de la Design Authority : le lien `avis_sur` reçoit `revue: RevueIniId | null` ; nul (anciens fichiers) = revue B courante. Le prérequis `avis_architecture` vaut pour la revue B, comme aujourd'hui.

### 2.6 Porte non passée (J4)

Une initiative `en_realisation` ou `livree` sans revue `a` (ou `b`) franchie : la porte est **« non passée »**, grisée sur la frise, sans statut, **sans alerte**. `etatPorte` gagne l'état `non_passee` ; l'alerte `porte_non_tracee` est **retirée** de `alertesValidation` (elle reste dans le journal de migration `a_saisir`). Pas de geste « régulariser » imposé ; préparer une revue A ou B reste possible.

### 2.7 Revues attendues (déclencheurs) et lien avec le budget

Les revues **attendues** sont **calculées à la lecture**, jamais écrites d'office (Q4) :

- `trimestre` (si le rythme le contient) : pour chaque campagne de période ouverte où l'initiative est « planifiée » et `en_realisation`, sans revue intermédiaire non retirée pour ce trimestre → revue attendue « Tn » ;
- `lot` : pour chaque lot `planifie` sans revue liée, dont le début tombe dans les 2 prochains mois → revue attendue « avant le lot L2 » ;
- `demande` : rien n'est attendu ; le geste « Demander une revue » est toujours offert.

Une revue attendue s'affiche « à préparer » sur la frise ; le geste « Préparer » la **crée** (avec la séance choisie). Alerte orange `engagement_non_revu` : initiative planifiée sur un trimestre en cours sans revue intermédiaire confirmée pour ce trimestre, **seulement** si le rythme `trimestre` est actif. Jamais bloquant : la campagne et les montants ne changent pas.

L'engagement d'une revue intermédiaire (Q2 tranchée : montant requis, période facultative) est **comparé**, jamais additionné : la fiche affiche « engagé en revue » à côté du « planifié » de la même période (sans période : à côté du reste à engager de l'initiative sur l'exercice), tel que la synthèse budgétaire unique le donne. Un écart s'affiche en positif (« dépassement de 40 k€ sur l'engagé en revue »), conforme à la règle de présentation du budget.

### 2.8 Commandes et requêtes

| Commande (application) | Remplace | Droits (serveur, périmètre portefeuille) |
| --- | --- | --- |
| `preparerRevue { id, type, lot?, trimestre?, motif?, precision?, seance?, engagement? }` | `planifierPorte` (création implicite) | architecte, porteur (ses initiatives) |
| `modifierRevue { revue, seance?, lot?, motif?, precision?, engagement? }` | `planifierPorte` | idem ; refusé si tranchée |
| `retirerRevue { revue, motif }` | — | idem ; refusé si décision soumise ou tranchée |
| `renseignerAttendu { revue, code, statut, note? }` | même nom, `porte` → `revue` | idem ; refusé sur un code dérivé |
| `demanderAvisArchitecture { revue }` | même nom | idem |
| `proposerDecisionRevue { revue, issue?, decideur? }` | `proposerPorte` | architecte |

`effetValidation` applique l'issue à la revue désignée par le lien `franchit { revue, issue }`. Les noms d'API anciens (`planifierPorte`, `proposerPorte`) restent **un cycle** comme alias (traduits vers la revue du type), puis disparaissent ; ils sont retirés du catalogue d'API tools.

`lireValidation` rend `revues: RevueVue[]` (dont les attendues, marquées `attendue: true`), l'étape courante, la **phrase de situation** et la **prochaine action** de la frise (PNG 01), toutes calculées par le serveur. Le front n'écrit aucune règle.

« Proposer un arbitrage » : le bouton de la fiche ouvre aujourd'hui un arbitrage entre deux initiatives. Il gagne un premier choix « Revue d'engagement de cette initiative », qui ouvre `preparerRevue` (type intermédiaire, déclencheur `demande`). L'arbitrage entre initiatives ne change pas.

### 2.9 Effets sur les autres écrans

- **Fiche initiative** (UX-E20, en maquette) : la frise garde Idée · Porte A · Avant-projet · Porte B · Construction · Livrée ; les revues intermédiaires s'affichent comme des **jalons sur le segment Construction** (losange plein si tranchée, creux si à préparer). Onglet Gouvernance : une carte par revue, repliée si tranchée, la prochaine dépliée (PNG 05).
- **Flash** : les échéances de gouvernance à J+7 comptent les séances ayant une revue inscrite ; tuile « revues à préparer » pour la gouvernance DSI.
- **Deck de porte B** et dossier de porte : lisent `revueB(i)` ; aucun changement de rendu. Deck de revue intermédiaire : hors périmètre (§ 5.4).
- **Budget** : aucun chiffre ne change ; une pastille « revue » sur la ligne d'une initiative planifiée dont l'engagement du trimestre n'est pas revu (seulement si le rythme `trimestre` est actif).
- **Assistant et catalogue d'API** : les outils `planifierPorte` / `proposerPorte` deviennent `preparerRevue` / `proposerDecisionRevue`.

### 2.10 Sécurité

Mêmes droits qu'aujourd'hui (`permissions.ts`) ; chaque commande vérifie le périmètre du porteur côté serveur. Les montants d'engagement ne sont rendus qu'aux rôles qui voient le budget (extension Budget active) ; sinon le champ est absent de la vue. Textes libres assainis. Aucune donnée client ; seeds fictives.

## 3. Conversion des données

### 3.1 Étape `revues_engagement` (fin de `ETAPES_MIGRATION`)

Lit l'en-tête brut, écrit par `depot.ecrire(objet, 'migration')`, journal en codes et ID seulement.

| # | Si | Alors | Journal |
| --- | --- | --- | --- |
| C1 | initiative avec `portes.a` non vide (décision, issue, date prévue, instance ou attendus) | revue `INI-xxx-E1`, type `a`, déclencheur `jalon`, champs repris ; `franchieLe` → `trancheeLe` | `modifie` `porte_a>E1` |
| C2 | idem `portes.b` | revue suivante, type `b`, `avisArchi` et `avis` repris | `modifie` `porte_b>En` |
| C3 | `prevue` non nulle | séance du même type d'instance, à cette date, portefeuille compatible : `seance` ; sinon `dateHorsSeance` | `a_saisir` `seance_a_choisir:<En>` si aucune séance |
| C4 | attendus déclarés sur un code désormais dérivé | retirés (le calcul les remplace) | `modifie` `attendu_derive_retire:<code>` |
| C5 | décision `porte`, lien `franchit { porte }` | `franchit { revue }` vers la revue convertie du type | `modifie` `franchit_porte>revue` |
| C6 | décision `avis_architecture`, lien `avis_sur` | `revue` = revue B convertie (si elle existe) | `modifie` |
| C7 | portes vides | rien ; `portes` retiré | `modifie` `portes_retirees` |

Idempotent : après un passage, aucun fichier ne porte plus `portes` ni `franchit.porte`. Ordre initiatives puis décisions ; reprise sûre après panne (C5 retrouve la revue par type). À blanc, rien n'est écrit.

### 3.2 Lecture tolérante (`format.ts`)

Une initiative qui porte encore `portes` est lue en revues (même règles C1 à C4, sans séance cherchée : `dateHorsSeance`) ; un lien `franchit { porte }` est lu vers la revue du type. L'API tourne sur un référentiel migré.

### 3.3 Seeds et maquette

11 fichiers de `seeds/referentiel/` portent `portes` : régénérés par `pnpm seeds:generer` après passage de la migration sur le générateur. Ajouts au jeu (fictif) : une revue intermédiaire confirmée (INI en réalisation, lot L2), une revue attendue « T2 » non préparée, une initiative en réalisation avec porte A non passée (J4), et des séances « Comité d'investissement » (J5, fil jeu hôpital : à coordonner, pas modifié ici). Puis `jeu:generer` (maquette), `metamodele:generer`.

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
| R2 | Domaine : schéma `RevueEngagement`, paramétrage, issues, effets, attendus dérivés, état `non_passee`, retrait de `porte_non_tracee` ; tests unitaires | Sonnet | tests ciblés |
| R3 | Conversion : étape `revues_engagement`, lecture tolérante, seeds et jeu régénérés | Sonnet | migration à blanc sur les seeds, idempotence |
| R4 | Application et API : commandes § 2.8, alias, `lireValidation`, droits | Sonnet | tests de use case et API |
| R5 | Revues attendues, alerte `engagement_non_revu`, Flash, pastille Budget, catalogue d'API | Sonnet | tests ciblés |
| R6 | Front branché sur le serveur, relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | Sonnet puis Opus | suite complète au versement |

Une étape serveur à la fois ; R2 à R4 ne touchent pas les fichiers budget du fil « Rendre cohérents le jeu hôpital et le budget ».

### 5.3 Hors périmètre (noté)

Deck ou dossier de revue intermédiaire ; revue d'engagement portant sur plusieurs initiatives à la fois (portefeuille) ; type d'instance « comité d'investissement » dédié ; écriture automatique du coût alloué à l'issue « réduit ».

## 6. Décisions prises (porteur, 13 décembre 2026)

- D1 : un seul objet « revue d'engagement », trois types A, B, Intermédiaire ; l'intermédiaire se répète.
- D2 : une revue peut être liée à un lot, ou non.
- D3 : déclenchement possible chaque trimestre, à chaque lot, ou à la demande.
- D4 : la revue se passe en séance ; sa date est celle d'une séance.
- D5 : une initiative en réalisation qui n'a pas passé une porte voit cette porte grisée, sans statut, sans alerte.
- D7 (Q1) : issues de la revue intermédiaire = confirmer, réduire, suspendre, arrêter ; nouvel état « suspendue » ; « réduire » propose l'ajustement du coût alloué sans l'écrire.
- D8 (Q2) : la revue intermédiaire engage un montant (requis) ; la période (trimestres de début et de fin) est facultative.
- D6 : attendus cochés automatiquement à partir des données ; architecture = avis favorable de la Design Authority ; chiffrage automatique avec « macro » ou « ferme » ; cadrage détaillé à la main.

## 7. Questions ouvertes au porteur (une à la fois)

- **Q1 — Issues de la revue intermédiaire.** Proposé : confirmer, réduire, suspendre, arrêter. « Suspendre » crée un nouvel état « suspendue » de l'initiative ; « réduire » propose l'ajustement du coût alloué sans l'écrire tout seul. *Réponse (13 décembre 2026) : retenu tel quel : confirmer, réduire, suspendre, arrêter, avec l'état « suspendue ».*
- **Q2 — Montant et période engagés.** Proposé : la revue intermédiaire porte un montant et une période (trimestres de début et de fin), comparés au planifié de la synthèse budgétaire, sans changer aucun chiffre. *Réponse (13 décembre 2026) : la revue engage d'abord un budget (montant requis) ; la durée n'est pas fixée : début et fin sont facultatifs.*
- **Q3 — Rythme par client.** Proposé : le paramétrage coche un ou plusieurs déclencheurs parmi trimestre, lot, demande ; « demande » seul par défaut. *Réponse : —*
- **Q4 — Revues attendues.** Proposé : Cadre les calcule et les affiche « à préparer », il ne les crée pas tout seul ; on les crée en choisissant la séance. *Réponse : —*
