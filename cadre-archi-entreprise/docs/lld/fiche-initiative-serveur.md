# LLD — Serveur de la fiche initiative refondue (UX-E20)

Demande du porteur (13 décembre 2026, 23 h 25) : « dès que la maquette est OK, on lance le serveur sur une branche ». La maquette de la fiche initiative
(7 onglets, formulaire « Modifier » en 4 rubriques) a été jugée **conforme** aux images figées le 13 décembre à 23 h 30 (commit `f03bef7d`, PR 172,
branche `claude/project-thread-kabj4n`). Ce document dit ce que la maquette simule, ce que le serveur doit faire à la place, et dans quel ordre.

Images de référence (fichiers du projet) : `usabilite/avant-apres/02-formulaire-modifier.png`, `onglet-1-synthese.png` à `onglet-7-echanges.png`,
`onglet-1b-synthese-ce-que-touche.png`, `04-identifiants-enjeux.png`. Écarts levés : `usabilite/ecarts-maquette-13dec/ecarts-fiche-initiative.md`.

Méthode : pas d'ADR de projet, les choix sont écrits ici. Données fictives uniquement. Droits appliqués par le serveur. Tests ciblés à chaque étape,
suite complète au versement.

## 0. En bref

- **Le calendrier se saisit une fois** : un début, une durée, la fin est calculée par le serveur. On peut partir de la fin ; avec la fin et le coût de
  build, le serveur calcule la durée à partir du coût trimestriel de l'équipe. Une seule commande `definirCalendrier`, appelée par le formulaire et par la
  barre « Calendrier » de Planning et budget (`PATCH /initiatives/{id}/calendrier`, au format cible de la refonte d'API). L'**échéance** saisie à la main disparaît : la fin calculée la remplace partout.
- **Ce que Cadre calcule n'est plus saisi** : taille, charge interne et accompagnement de l'initiative sont rendus par la lecture de la fiche (encart
  « Calculé par Cadre »), plus par le contrat de modification. La **devise** disparaît du modèle (tout est en euros).
- **Un seul coût de build et un seul coût de run** (Q2, tranchée : le budget fait foi) : le formulaire et l'onglet Planning et budget lisent et écrivent les mêmes montants.
- **Petites lectures serveur** qui remplacent du calcul ou des appels en rafale du front : réponses de qualification « déduites », noms de l'annuaire
  partout sur la fiche, criticité et TIME des applications touchées dans la même lecture, recherche d'un enjeu par son code (`O1.1`).
- **L'onglet Gouvernance n'est pas dans ce lot** (Q1, tranchée le 13 décembre : avec la revue d'engagement) : date de porte prise sur une séance, attendus cochés tout seuls (dont ceux
  qui dépendent de l'avis de la Design Authority), porte non passée, maturité du chiffrage, phrase de la frise et bouton principal sont déjà conçus
  dans la LLD de la revue d'engagement (`docs/lld/revue-engagement.md`, UX-E21, § 2.5 à 2.9) sur le **nouveau** modèle des revues. Les écrire ici sur
  l'ancien modèle des portes, puis les réécrire au lot R2, serait du travail jeté. La maquette garde ces simulations jusqu'à R6.

## 1. Inventaire : ce que la maquette simule (commit `e969dbde`)

| # | Sujet | Ce que fait la maquette | Où (front, `packages/front/app/`) | Serveur aujourd'hui |
| --- | --- | --- | --- | --- |
| S1 | Calendrier « je connais le début / la fin » (J6) | `resoudreCalendrier` : début + durée → fin ; fin + durée → début ; fin + coût de build → durée = build ÷ coût trimestriel, arrondie au trimestre supérieur ; refus si le début n'est pas retrouvable | `utils/edition-rubriques.ts`, `components/fiches/FormulaireEdition.vue`, `components/fiches/planning-budget/BarreCalendrier.vue` | rien : `dateSouhaitee` et `dureeTrimestres` saisis à la main |
| S2 | Coût trimestriel retenu pour S1 | moyenne du `coutTrimestriel` des équipes actives **du portefeuille** de l'initiative, à défaut de toutes | `FormulaireEdition.vue` (`chargerCoutEquipe`) | `coutFacialTrimestriel` existe par équipe (`requetes/equipes.ts`) ; rien pour une initiative |
| S3 | Deux débuts | le formulaire écrit `dateSouhaitee` ; la barre « Calendrier » de Planning et budget écrit `demarrage` (`definirDemarrage`) | `FormulaireEdition.vue`, `OngletPlanningBudget.vue` | `debutEffectif = demarrage ?? dateSouhaitee` (RG-BUD-07, `budget-montants.ts`) |
| S4 | Fin calculée | affichée « T4 2027 · calculée » ; l'échéance n'est plus saisie mais reste dans le modèle | `FormulaireEdition.vue`, `BarreCalendrier.vue`, `SyntheseFiche.vue` (ligne Calendrier) | `echeance` saisi (`modifiable.ts`), lu par 8 fichiers (§ 1.2) |
| S5 | Devise | fixée à `EUR` à l'enregistrement si un coût est saisi | `FormulaireEdition.vue` (`enregistrer`) | `valeur.cout.devise` obligatoire (regex `[A-Z]{3}`) |
| S6 | Champs calculés | taille, charge, accompagnement masqués en saisie, relus dans `fiche.brut` pour l'encart « Calculé par Cadre » (donc vides : ils ne sont plus saisis nulle part) | `utils/edition-rubriques.ts` (`CHAMPS_CALCULES_INITIATIVE`), `FormulaireEdition.vue` | champs saisis `taille`, `chargeJh`, `accompagnementPct` (`capacite.ts`, `modifiable.ts`) ; la charge interne en j/h est **déjà calculée** par `lireBudgetInitiative` (`chargeInterne.jh`) |
| S7 | Coût de build et de run | le formulaire écrit `valeur.cout.build` / `runAnnuel` ; Planning et budget et l'en-tête lisent les sous-enveloppes et `run` ; le seed INI-001 a été **aligné à la main** (687 000 / 90 000) pour que les deux disent pareil | `FormulaireEdition.vue`, `OngletPlanningBudget.vue`, `FicheBandeau.vue`, `seeds/referentiel/initiatives/INI-001.md` | deux sources indépendantes (§ 1.3) |
| S8 | Confiance du chiffrage | le formulaire saisit le champ `confiance` de l'extension Capacité (faible / moyenne / haute) sous le libellé « Confiance du chiffrage » ; l'image attend indicative / macro / ferme | `edition-rubriques.ts` (rubrique `cout`) | `maturiteChiffrage` existe (`validation.ts`) ; UX-E21 la rend seule référence (§ 2.5 de sa LLD) |
| S9 | Réponses de qualification déduites | sponsor et nature (catégorie) remplis avec la mention « déduit », comptés comme non modifiés | `components/fiches/OngletsInitiative.vue` (`deduites`), `OngletQualification.vue` | rien |
| S10 | Noms à la place des identifiants | porteur par l'annuaire (déjà serveur) ; « validée par Claire Martin », créé / modifié par : identifiants bruts | `SyntheseFiche.vue`, `FormulaireEdition.vue` (bloc figé), `OngletValidation.vue` | `noms` de `lireFiche` ne couvre que commentaires, pièces jointes et porteur (`requetes/fiche.ts`, `personnesDeLaFiche`) |
| S11 | Criticité et TIME des applications touchées | un `lireFiche` **par application** (N appels) | `components/fiches/CeQueToucheInitiative.vue` (`chargerApplications`) | colonnes absentes du lien `touche` |
| S12 | Codes d'enjeux (E1) | codes `S1` / `O1.1` lus dans `GET /enjeux/arbre` et gardés dans le navigateur ; la recherche par code n'existe pas | `composables/useCodesEnjeux.ts`, `components/socle/IdLink.vue` | codes calculés dans `requetes/arbre-enjeux.ts` seulement ; `listerReferences` et la recherche ne les connaissent pas |
| S13 | Séances de la pastille « séances » | `lireValidation` par la fiche, dates `prevue` des portes | `CeQueToucheInitiative.vue` | **UX-E21** (séance de la revue) |
| S14 | Attendus cochés tout seuls | `hld`, `analyse_secu` depuis les documents de gouvernance ; `charge_transverse` dès que des lots existent ; badge « simulé » | `utils/gouvernance-onglet.ts` (`attendusAffiches`), `components/validation/CartePorte.vue` | **UX-E21** (§ 2.5, règles différentes : avis DA requis, `charge_transverse` = coût saisi) |
| S15 | Date de porte prise sur une séance | liste des séances de l'instance (`lireAgenda`), écrit la **date** de la séance dans `planifierPorte` | `OngletValidation.vue`, `CartePorte.vue` | **UX-E21** (`seance: InstanceId` sur la revue) |
| S16 | Porte jamais passée grisée | `porteIgnoree` (front) | `utils/gouvernance-onglet.ts`, `FriseOuOnEnEst.vue` | **UX-E21** (§ 2.6, état `non_passee`) |
| S17 | Phrase de la frise, bouton « Préparer la porte X » | composés par le front depuis `lireValidation` | `FriseOuOnEnEst.vue`, `components/fiches/ActionsFiche.vue` | **UX-E21** (`situation`, `prochaineAction` dans `lireValidation`) |

Déjà faits côté serveur dans la PR 172 (à garder) : redondance des capacités seulement pour une unité d'alerte (E7, `requetes/carte-capacites.ts`) ;
matrice des gaps rangée par enjeu stratégique (`requetes/matrice-gaps.ts`, fonction `rangsDesEnjeux`).

### 1.1 Modèle d'aujourd'hui (`domaine/src/objets/initiative.ts`)

Quatre champs de temps : `echeance` (`2027`, `2027-T3` ou une date, saisie), `dateSouhaitee` (`AAAA-Tn`, saisie), `dureeTrimestres` (1 à 40, saisie),
`demarrage` (`AAAA-Tn`, extension Budget, « la seule date de l'initiative », écrit par `definirDemarrage`, la Roadmap et les campagnes). Coût :
`valeur.cout { build, runAnnuel, devise }` (valeur) **et** `sousEnveloppes[]` + `run` (extension Budget). Capacité : `taille`, `chargeJh`, `confiance`,
`accompagnementPct`, `chargeTransverse`. Équipe : `equipe` (code du référentiel, facultatif).

### 1.2 Lecteurs de `echeance` d'une initiative

`api/src/routes-initiatives.ts` (création), `application/src/commandes/initiatives.ts` (création), `application/src/chat/creation.ts`,
`application/src/requetes/lister.ts` (colonne), `application/src/requetes/flash-profil.ts` et `domaine/src/flash-profil.ts` (indication),
`application/src/dossier/faits.ts` et `narration.ts` (dossier de porte), `domaine/src/modifiable.ts`. Hors sujet, inchangés : `classementEcheance`
(classement transitoire) et l'`echeance` des gaps et non-conformités.

### 1.3 Lecteurs de `valeur.cout`

`domaine/src/validation.ts` (`attendusDerives.valeur`, `chiffrageNonFerme`), `application/src/dossier/faits.ts`, `narration.ts`,
`application/src/ports/rendu-documents.ts`, import (`import/gabarits.ts`), chat (`libelles-modele.ts`). `valeur.cout` est saisi par le formulaire ; les
sous-enveloppes par Planning et budget (`definirSousEnveloppes`) et l'import du budget.

## 2. Modèle cible

### 2.1 Calendrier (S1 à S4)

- **Un début, une durée, une fin calculée.** Le début reste rangé comme aujourd'hui pour ne pas toucher au budget ni à la Roadmap :
  `dateSouhaitee` tant que l'initiative n'est pas datée, `demarrage` dès qu'elle l'est (placée en Roadmap ou retenue en campagne). La lecture rend un seul
  `calendrier` ; l'écriture passe par une seule commande qui choisit le bon champ. C'est la règle RG-BUD-07 (`debutEffectif`) rendue explicite.
- **Fin** = début + durée − 1 trimestre (début inclus), calculée à la lecture, jamais stockée. Durée nulle : un trimestre (comme `dureeReference`).
  Si des lots finissent plus tard, la lecture le dit (`lotsFinissentLe`), sans changer la fin de l'initiative.
- **`echeance` est retirée du schéma de l'initiative.** Ses lecteurs (§ 1.2) lisent la fin calculée (`finCalendrier(i)`, domaine). Création
  (API, chat) : `echeance` disparaît de l'entrée ; une durée et un début peuvent être donnés.

Domaine, `domaine/src/calendrier-initiative.ts` (nouveau, pur) :

```ts
type CalendrierInitiative = { debut: Trimestre | null; duree: number; fin: Trimestre | null; provisoire: boolean; lotsFinissentLe: Trimestre | null }
calendrierDe(i): CalendrierInitiative           // debut = demarrage ?? dateSouhaitee ; provisoire = demarrage nul
type SaisieCalendrier =
  | { mode: 'debut'; debut: Trimestre; duree: number }
  | { mode: 'fin'; fin: Trimestre; duree: number }
  | { mode: 'fin'; fin: Trimestre; duree: null }   // durée tirée du coût de build
resoudreCalendrier(saisie, { build: number | null; coutTrimestriel: number | null }): Result<{ debut: Trimestre; duree: number }, ErreurMetier>
```

Règles (numérotées dans la feature F06) :

- RG-CAL-01 : début + durée → fin = début + durée − 1.
- RG-CAL-02 : fin + durée → début = fin − durée + 1.
- RG-CAL-03 : fin sans durée, initiative avec équipe → durée = ⌈ coût de build ÷ coût trimestriel de l'équipe ⌉ (au moins 1, au plus 40), puis RG-CAL-02 ; sans équipe, la durée est requise. Coût de build = coût total demandé
  de l'initiative (Q2). Coût trimestriel : § 2.2.
- RG-CAL-04 : rien pour retrouver le début → refus `calendrier_incomplet` avec ce qui manque : `duree`, `cout_build` ou `cout_equipe`. Le message le dit
  en français (« Indiquez une durée, ou un coût de build pour la calculer »).
- RG-CAL-05 : durée calculée hors de 1 à 40 → refus `duree_hors_bornes` (un coût de build énorme devant une petite équipe ne fabrique pas un projet de
  80 trimestres en silence).
- RG-CAL-06 : la commande écrit `demarrage` si l'initiative est datée, sinon `dateSouhaitee` ; et `dureeTrimestres`. Elle rend le calendrier calculé
  et, pour le mode « fin sans durée », `origineDuree: 'budget'` et le coût trimestriel retenu (affiché « calculée depuis le budget, 1 équipe à 159 k€ par
  trimestre »).

### 2.2 Coût trimestriel pour passer du budget à une durée (S2)

- L'**équipe de l'initiative** (`equipe`) si elle est renseignée et active : `coutFacialTrimestriel(equipe)` (fonction existante).
- Sinon (Q3, précisée par le porteur le 13 décembre à 23 h 38 : « on prend le coût initial divisé par le nombre de trimestres ») : **pas de
  calcul de durée depuis le budget**. Le coût trimestriel d'une initiative sans équipe est le coût de build ÷ la durée, c'est-à-dire le rythme du
  phasage linéaire déjà calculé (RG-BUD-08). La durée doit donc être saisie : « fin + budget » sans équipe est refusé avec
  `calendrier_incomplet / duree` (« Indiquez la durée : sans équipe, Cadre ne peut pas la déduire du budget »). Aucun nouveau paramètre.
- Équipe de l'initiative sans coût saisi : même refus (`calendrier_incomplet / cout_equipe`, RG-CAL-04).

### 2.3 Champs calculés, devise, confiance (S5, S6, S8)

- **`taille`, `chargeJh`, `accompagnementPct` sortent du contrat de modification de l'initiative** (`modifiable.ts`, `CHAMPS_CAPACITE` pour le type
  `initiative`) et **du schéma de l'initiative** (ils restent sur les lots). La lecture de la fiche rend `calcules` :
  - `chargeInterneJh` : `chargeInterne.jh` déjà calculée par `lireBudgetInitiative` (TJ de l'exercice) ;
  - `taille` : la plus petite taille dont `tailles_jh` couvre cette charge (paramétrage Capacité existant, `TaillesJh`) ;
  - `accompagnementPct` : le taux d'accompagnement **de l'exercice** (déjà rendu par `lireBudgetInitiative`, `accompagnementPct`), avec la mention
    « paramètre de l'exercice » de l'image 02.
  Sans exercice ou sans extension Budget : `calcules` est vide et l'encart dit « rien à calculer tant que le coût n'est pas saisi ».
  Lecteurs à brancher sur ces valeurs (au lieu du champ stocké) : `domaine/src/equipes.ts` (lot implicite : `chargeJh` de l'initiative),
  `catalogue-saisie.ts`, `api/src/sorties-budget.ts`, `application/src/extensions.ts` ; le chat (`entete-champ.ts`, `libelles-modele.ts`) est réservé à la
  refonte d'API (§ 2.6).
- **Devise** : `valeur.cout.devise` disparaît du schéma ; tous les montants sont en euros. Le dossier de porte (`narration.ts`) écrit « € ».
- **Confiance du chiffrage** : le formulaire n'écrit plus le champ `confiance` de l'extension Capacité ; il affiche en lecture seule
  `maturiteChiffrage(i)` (fonction existante : indicative, macro, ferme). UX-E21 (R2) affinera cette fonction par lot ; la fiche n'aura rien à changer.
  Le champ `confiance` reste dans le modèle (lots, Roadmap), sans écran nouveau.

### 2.4 Un seul coût (S7, Q2 tranchée)

Décision du porteur (13 décembre 2026) : **le budget fait foi**. Quand l'extension Budget est active, « Coût de build » du formulaire **est** le coût total demandé et « Coût de run par
an » **est** `run.annuel` :

- initiative sans découpage (aucune sous-enveloppe, ou une seule sans libellé : `sousEnveloppeParDefaut`, RG-BUD-01) : le formulaire écrit ce montant dans
  cette unique sous-enveloppe (capex, interne) ;
- initiative découpée (plusieurs sous-enveloppes) : le champ est en lecture seule dans le formulaire, avec « détaillé dans Planning et budget » ;
- `valeur.cout` est **retiré** ; ses lecteurs (§ 1.3) lisent `coutTotalDemande` et `run` (fonction de domaine `coutsInitiative(i, taux)`).
- Extension Budget inactive : les champs `sousEnveloppes` et `run` restent dans le modèle (ils y sont toujours, seule l'extension les ouvre) ; le
  formulaire les écrit de la même façon, la lecture les masque comme aujourd'hui sauf ces deux totaux.

Variante (si Q2 est tranchée autrement) : garder `valeur.cout` comme « estimation macro » et l'afficher à côté du budget, avec l'écart. Plus de code et
deux chiffres à expliquer ; non recommandée.

### 2.5 Lectures ajoutées à la fiche (S9 à S12)

- **Réponses déduites (S9)** : `lireFiche` rend `qualificationDeduite: { sponsor?: string; nature?: string }` calculée par le domaine
  (`reponsesDeduites(i)` : sponsor = champ `sponsor` ; nature = libellé de la catégorie). Une réponse déduite n'est pas stockée ; si l'utilisateur la
  remplace, `repondreQualification` la range comme aujourd'hui. Q4 tranchée : elle compte comme une réponse
  validée (la donnée vient de la fiche, rien à valider de plus) ; `completude` devient `reponses validées + déduites non remplacées`.
- **Noms (S10)** : `personnesDeLaFiche` ajoute, pour une initiative, `complexiteValidePar`, `creePar`, `modifiePar` ; le front n'affiche plus
  d'identifiant (règle existante de la LLD `noms-personnes.md`). Le sponsor reste un texte libre (la direction, utilisée telle quelle par le Flash).
- **Applications touchées (S11)** : les liens sortants `touche` de la lecture d'une initiative portent `criticite` et `time` de l'application (lus dans
  l'index, mêmes droits que le lien). Fin des N lectures.
- **Codes d'enjeux (S12)** : une fonction de domaine `codesEnjeux(enjeux)` (déplacée depuis `arbre-enjeux.ts`, réutilisée par `rangsDesEnjeux` de la
  matrice des gaps) ; `listerReferences` et la recherche (`rechercher.ts`) ajoutent le code aux textes cherchés (`autres`) et rendent `code` dans le
  résumé d'un enjeu. Chercher « O1.1 » trouve l'enjeu ; le résultat affiche « O1.1 · titre ».

### 2.6 API (format cible de la refonte d'API)

Les routes sont écrites **directement au format cible** du catalogue d'API (`docs/lld/catalogue-api-tools.md` § 2.5, chantier en cours sur la branche
locale `lot/catalogue-api`, rien encore dans E05) : un groupe de champs qui a son propre droit se modifie par `PATCH /<ressources>/{id}/<partie>`, un
aperçu est une lecture. Aucune route nouvelle sous `/commandes/`.

| Route | Opération (nom = `operationId`) | Nature | Droits (serveur, action de `PERMISSIONS`) |
| --- | --- | --- | --- |
| `PATCH /initiatives/{id}/calendrier` | `definirCalendrier` ; corps `{ empreinte, saisie: SaisieCalendrier }` ; sortie `{ calendrier, origineDuree, coutTrimestriel? }` | commande | architecte ; porteur sur ses initiatives (comme `modifierObjet`) ; initiative datée : en plus celui de `definirDemarrage` |
| `GET /initiatives/{id}/calendrier/apercu?mode=&debut=&fin=&duree=` | `apercuCalendrier` : même calcul, rien n'est écrit (le formulaire montre la fin ou le début avant d'enregistrer) | aperçu (déduite du nom) | lecture de la fiche |
| `GET /objets/{id}` (initiative) | `lireFiche` : ajoute `calendrier`, `calcules`, `maturiteChiffrage`, `qualificationDeduite` ; `noms` étendu ; `criticite`, `time` sur les liens `touche` | lecture | inchangés |
| `GET /references`, recherche | `code` d'un enjeu dans le résumé et les textes cherchés | lecture | inchangés |

Contrat de chaque opération, selon les règles de la refonte :

1. Déclarée par `commande(…)` / `lecture(…)` dans un **nouveau** fichier `api/src/routes-fiche-initiative.ts` (inscription automatique au catalogue),
   plus **une ligne** dans `routes.ts`. Si le registre de la refonte n'est pas encore dans E05 quand F4 démarre, la route est écrite en Fastify classique
   **au chemin cible** dans ce même fichier, avec entrée et sortie zod ; la refonte l'inscrit au registre (une ligne à changer, signalée au fil du
   catalogue).
2. Entrée en zod **strict**, sortie déclarée (elles produisent l'OpenAPI). `{id}` validé par `IniId`, jamais répété dans le corps.
3. Action `definirCalendrier` (et `apercuCalendrier`) ajoutée à `PERMISSIONS` (`application/src/securite/permissions.ts`) et à
   `application/tests/controle-acces.test.ts`.
4. Après le changement de route : `cd packages/api && pnpm catalogue:api` (régénère `docs/api/openapi.json` ; c'est le seul geste sur `docs/api/`).
5. Provenance : l'assistant ne lance jamais `definirCalendrier` directement (carte puis confirmation) ; un client externe non plus. Les entrées
   `COMMANDES_JAMAIS_PROPOSEES` / `EFFETS_COMMANDES` vivent dans `commandes-assistant.ts`, fichier **réservé** à la refonte : la ligne est demandée au
   fil du catalogue, pas écrite ici.

`modifierObjet` (`PATCH /objets/{id}`, ou son alias actuel) refuse désormais `echeance`, `dateSouhaitee`, `dureeTrimestres`, `taille`, `chargeJh`,
`accompagnementPct`, `valeur.cout` sur une initiative (`champ_non_modifiable`, le nom de l'opération à utiliser dans le détail) : c'est
`domaine/src/modifiable.ts`, pas un fichier de routes. `definirDemarrage` reste (Roadmap, campagnes) et appelle `resoudreCalendrier` du domaine ; sa
route n'est pas touchée (la refonte la déplace).

**Fichiers réservés à la refonte d'API, que ce lot ne touche pas** : `api/src/` `catalogue.ts`, `chemins.ts`, `openapi.ts`, `routes-aide.ts`,
`serveur.ts`, `provenance.ts`, `outils-catalogue.ts`, `mcp-api.ts`, `agregats.ts`, `registre-assistant.ts`, `commandes-assistant.ts`, `swagger.ts`,
`main.ts`, `chat.ts` ; `docs/api/` (hors régénération par `pnpm catalogue:api`) ; `application/src/composition.ts`, `simulation/`, `chat/`,
`commandes/chat-commande.ts` ; `maquette/src/routeur.ts`. Fichiers de routes **communs** avec la refonte : `api/src/routes.ts` (une ligne ajoutée),
`api/src/routes-initiatives.ts` (retrait de `echeance` de l'entrée de création) et `api/src/routes-objets*.ts` s'il porte `lireFiche` (sortie
enrichie) ; ces trois-là se touchent après accord du fil du catalogue, ou après sa migration du domaine « initiatives ». Le chat (`chat/creation.ts`
lit `echeance`, `chat/modele/libelles-modele.ts`, `chat/tableau/entete-champ.ts`) est réservé : les retraits de champs y sont demandés au fil du
catalogue, et en attendant ces fichiers gardent une lecture tolérante (champ ignoré).

### 2.7 Sécurité

Le calcul est fait par le serveur et l'écriture par le code ; le front ne calcule plus rien (il appelle l'aperçu). Le coût trimestriel d'une équipe n'est
rendu (dans `coutTrimestriel` de la réponse) qu'aux rôles qui voient le budget ; sinon la réponse dit seulement « durée calculée depuis le budget ». Le
périmètre portefeuille est vérifié par chaque commande, comme aujourd'hui. Aucune donnée client ; seeds fictives.

## 3. Conversion des données

Rien n'est en production, mais des fichiers ont pu être chargés sur `develop-cadre` (essai du jeu réel, essai multi-client). Comme les changements sont
petits, une **étape de migration** dans l'adaptateur fichiers (`adaptateurs/fichiers/src/migration.ts`, étape `calendrierInitiative`) les reprend sans
perte quand c'est possible, et le journal dit le reste :

| Ancien | Conversion | Journal |
| --- | --- | --- |
| `echeance` trimestre ou date, début connu, `dureeTrimestres` nul | `dureeTrimestres` = trimestres du début à l'échéance (1 à 40) | `modifie` |
| `echeance` présente, début inconnu, durée nulle | `dateSouhaitee` = échéance si c'est un trimestre, durée 1 | `a_saisir : calendrier` |
| `echeance` avec début et durée déjà là | retirée (la fin calculée la remplace) | `ignore : echeance_redondante` si elle diffère de la fin calculée |
| `valeur.cout.build`, aucune sous-enveloppe | une sous-enveloppe par défaut (capex, interne) du même montant | `modifie` |
| `valeur.cout.build` **et** sous-enveloppes | retiré (le budget fait foi) | `ignore : cout_valeur_different` si les montants diffèrent |
| `valeur.cout.runAnnuel`, `run` nul | `run { annuel, debut: livraison, nature: autre }` | `modifie` |
| `valeur.cout.devise` autre que `EUR` | montants gardés tels quels | `a_saisir : devise` |
| `taille`, `chargeJh`, `accompagnementPct` de l'initiative | retirés (calculés) | `ignore : champ_calcule` |

Seeds (`seeds/referentiel/initiatives/*.md`), générateur (`api/scripts/generer-seeds.ts`), jeu de la maquette (`maquette/src/jeu.json`,
`scenario-*.ts`) et les zips des jeux hôpital et Lumenor sont régénérés au nouveau modèle à l'étape F3. Le seed INI-001 garde 687 000 € de build et
90 000 € de run, dans sa sous-enveloppe par défaut.

## 4. Fichiers communs avec la revue d'engagement (UX-E21)

Pour garder des périmètres disjoints, ce lot **ne touche pas** : `domaine/src/validation.ts`, `parametrage-validation.ts`, `decisions.ts`,
`application/src/commandes/validation.ts`, `requetes/validation.ts`, `commandes/dossier-porte.ts`, `commandes/deck-porte-b.ts`, `dossier/faits-porte-b.ts`,
`api/src/routes-dependances-validation.ts`, ni les composants `components/validation/*` et `utils/gouvernance-onglet.ts`.

Fichiers que les deux lots modifient, donc **en séquence** (ce lot d'abord, UX-E21 R2 repart de son résultat) :

| Fichier | Ce lot | UX-E21 |
| --- | --- | --- |
| `domaine/src/objets/initiative.ts` | retire `echeance`, `valeur.cout`, champs capacité calculés | retire `portes`, ajoute `revues` |
| `adaptateurs/fichiers/src/migration.ts` | étape `calendrierInitiative` | aucune conversion (Q6), mais lit le schéma |
| `seeds/referentiel/initiatives/*.md`, `api/scripts/generer-seeds.ts`, `maquette/src/jeu.json`, zips des jeux | calendrier, coût | portes → revues |
| `application/src/dossier/faits.ts`, `narration.ts` | coût, fin calculée | revue B |
| `application/src/requetes/fiche.ts` | lectures § 2.5 | aucune prévue |
| `front/app/components/fiches/FormulaireEdition.vue` | branchement calendrier et coût | maturité (déjà lue ici, rien à faire) |
| `application/src/securite/permissions.ts`, `application/tests/controle-acces.test.ts` | `definirCalendrier`, `apercuCalendrier` | `preparerRevue`, `proposerDecisionRevue`… |

Règle : un seul travail serveur à la fois ; si UX-E21 R2 démarre avant la fin de ce lot, il ne touche pas les fichiers ci-dessus avant le versement de F4.

## 5. Découpage en étapes

Branche dédiée (consigne du porteur) : `lot/fiche-initiative-serveur` sur la machine, sauvegardée sur une branche `claude/…`, versée dans
`epic/UX-E05-refonte-adherences` par une PR quand F5 est relue. Base : E05 **après** le versement de la PR 172.

| Étape | Contenu | Modèle | Tests (ciblés) |
| --- | --- | --- | --- |
| F1 | Domaine : `calendrier-initiative.ts` (RG-CAL-01 à 06), `coutsInitiative`, `reponsesDeduites`, `codesEnjeux`, taille depuis la charge ; schéma de l'initiative (retraits § 2.3, 2.4, 2.1), `modifiable.ts` | Sonnet | tests unitaires du domaine touché |
| F2 | Migration `calendrierInitiative` (§ 3) et son journal | Sonnet | tests de migration |
| F3 | Seeds, générateur, jeu de la maquette, zips régénérés ; lecteurs de `echeance` et `valeur.cout` (§ 1.2, 1.3) branchés sur les fonctions de F1 | Sonnet | seeds relus par le schéma, concordance maquette, tests des lecteurs touchés |
| F4 | Application et API au format cible (§ 2.6) : `definirCalendrier`, `apercuCalendrier` dans `routes-fiche-initiative.ts`, lectures de la fiche (§ 2.5), recherche par code, refus de `modifierObjet`, `PERMISSIONS` et contrôle d'accès, `pnpm catalogue:api` | Sonnet | tests de cas d'usage, d'API et de contrôle d'accès touchés |
| F5 | Front branché : `resoudreCalendrier` et `chargerCoutEquipe` supprimés du front (appel de l'aperçu), une seule barre Calendrier qui appelle `definirCalendrier`, encart « Calculé par Cadre » lu dans `calcules`, `deduites` et N lectures retirées ; badges « simulé » retirés **sauf** ceux de l'onglet Gouvernance (UX-E21) ; captures avant/après | Sonnet | tests front touchés, captures comparées aux images 02 et onglet-3 |
| F6 | Relecture Opus : sécurité, droits, règles calculées par le serveur, accessibilité, tests ; corrige directement | Opus | suite complète au versement dans E05 |

## 6. Hors périmètre (noté)

- Tout l'onglet Gouvernance (S13 à S17) : UX-E21, étapes R2 à R6.
- Composant « Ce que touche » sur la fiche application (lot L2 de l'epic) : front seulement, après le versement du fil adéquation.
- Priorité de refonte = adéquation × criticité (L6, A8) : règle serveur à concevoir à part.
- Le champ `confiance` (faible / moyenne / haute) de l'extension Capacité : inchangé.

## 7. Questions au porteur (une à la fois)

- **Q1 — Gouvernance dans ce lot ou avec la revue d'engagement ?** Recommandé : avec la revue d'engagement (date de séance, attendus automatiques,
  avis de la Design Authority, porte non passée, frise), parce que ses règles sont déjà conçues sur le nouveau modèle des revues ; la maquette garde
  la simulation d'ici là. Autre choix : les écrire maintenant sur les portes A et B, puis les réécrire au lot R2.
  *Tranchée par le porteur (13 décembre 2026, 23 h 32) : avec la revue d'engagement.*
- **Q2 — Un seul coût de build ?** Recommandé : le budget fait foi ; le coût de build du formulaire est le coût total demandé (une seule ligne tant que
  l'initiative n'est pas découpée, lecture seule sinon). Autre choix : garder un coût « estimé » à côté du budget, avec l'écart affiché.
  *Tranchée par le porteur (13 décembre 2026, 23 h 33) : le budget fait foi.*
- **Q3 — Sans équipe sur l'initiative, quel coût trimestriel ?** Recommandé : la moyenne des équipes du portefeuille (à défaut, de toutes). Autre choix :
  un coût par défaut fixé dans le paramétrage.
  *Tranchée par le porteur (13 décembre 2026, 23 h 34) : la moyenne des équipes du portefeuille ; **remplacée à 23 h 38** : « on prend le coût initial divisé par le nombre de trimestres », lu comme : sans équipe, la durée se saisit et le coût trimestriel en découle (§ 2.2).*
- **Q4 — Une réponse de qualification déduite (sponsor, nature) compte-t-elle dans la complétude ?** Recommandé : oui, comme une réponse validée.
  *Tranchée par le porteur (13 décembre 2026, 23 h 36) : oui, comme une réponse validée.*

Toutes les questions sont tranchées : la LLD est close. Le développement (F1 à F6) attend la fin de la refonte d'API (consigne du porteur, 13 décembre 2026, 23 h 31) et le versement de la PR 172.
