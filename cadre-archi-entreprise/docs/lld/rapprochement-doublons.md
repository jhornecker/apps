# LLD — Rapprochement des idées et des initiatives en double (UX-E24)

**Base** : branche API `claude/project-thread-h83zqy` (980a9af8) · **Maquette validée** : PR 202 et 204 (versées dans `epic/UX-E05-refonte-adherences`, présentes sur la branche API) · **PNG validés** : dossier projet `rapprochement/` 01 à 06 (14 décembre 2026) · **Date** : 14 décembre 2026.

Pas d'ADR projet : les décisions sont notées ici et dans `backlog/ux/E24-rapprochement-doublons/EPIC.md`. Données : tous les noms et montants de ce document sont fictifs.

## 0. En bref

- **Principe du porteur** : Cadre propose, l'humain confirme, le code écrit. En V1, c'est **le code** qui propose (calcul déterministe, explicable). L'IA viendra plus tard, par le port `Assistant`, et ne fera que proposer (§ 9).
- **Idées** : le serveur calcule les idées proches (mots du titre et enjeux communs), **seulement entre idées à l'étude**. Trois décisions : *Pas la même*, *Lier*, *Fusionner*. La fusion archive l'idée absorbée avec un renvoi, regroupe soutiens, commentaires, documents et enjeux dans celle qui reste, prévient les deux déposants, et s'annule pendant 30 jours.
- **Initiatives** : le serveur calcule les couples qui semblent être la même initiative (applications, enjeux, gaps, portefeuille, sponsor, mots du titre). Trois décisions : *Pas la même*, *Liées mais distinctes* (= adhérence explicite `voisinage`, celle de la matrice des adhérences), *C'est la même* (fusion : on choisit celle qui reste, puis d'où viennent le budget et les dates ; jamais d'addition). L'autre est abandonnée avec renvoi ; annulable 30 jours.
- **Droits, appliqués par le serveur** : idées = architecte, gouvernance (`decideur`) et porteur de portefeuille dans son périmètre ; initiatives = architecte et gouvernance.
- **Stockage** : un fichier nouveau `rapprochement/paires.json` (les paires décidées) ; un champ nouveau `fusion` (omis tant que nul) sur l'idée et sur l'initiative absorbées. **Aucune conversion de données.**
- **Découpage** : 6 étapes (§ 7), la dernière branche le front et retire le simulé.

## 1. Inventaire de l'existant

### 1.1 Ce qui sert tel quel

| Élément | Où | Usage ici |
| --- | --- | --- |
| Idée (`IDE-NNN`), statuts, `archive` (motif, statut d'avant) | `domaine/src/objets/idee.ts` | L'idée absorbée passe `archivee` avec un motif nouveau `fusion`. |
| Soutiens `ideation/reactions.json` | port `DepotReactionsIdees` | Les soutiens de l'absorbée sont ajoutés à celle qui reste (une personne ne compte qu'une fois). |
| Gestes d'idée et périmètre du porteur | `application/src/ideation/commun.ts` (`gestesDe`, `portefeuillesDuPerimetre`, `prevenirDemandeur`) | Même règle de rôle et de périmètre ; même courrier « au mieux ». |
| Lien `adherence` initiative ↔ initiative, qualification `voisinage` / `doublon` | `domaine/src/adherences.ts`, `liens.ts`, commande `qualifierAdherence` | *Liées mais distinctes* pose une adhérence `voisinage` ; une paire déjà qualifiée n'est plus proposée. |
| `abandonnerInitiative` (motif, décision d'arbitrage acceptée « doublon avec … », statut d'avant) et `reactiverInitiative` | `application/src/commandes/abandon-initiative.ts` | La fusion abandonne l'absorbée par le même code (sans le contrôle de rôle de la commande, § 4.3) ; l'annulation la réactive. |
| Budget de l'initiative (`sousEnveloppes`, `run`, …) | `domaine/src/budget.ts` (`champsBudgetInitiative`) | « Garder le budget de l'autre » recopie ses sous-enveloppes et son run. |
| Dates (`demarrage`, `dureeTrimestres`, `dateSouhaitee`) | `domaine/src/objets/initiative.ts` | « Garder les dates de l'autre » recopie ces trois champs ensemble. |

### 1.2 Ce qui est simulé dans la maquette et passe au serveur

| Simulé (front) | Fichier | Remplacé par |
| --- | --- | --- |
| Proximité des idées (racines de mots, enjeux communs) | `front/app/utils/rapprochement-simule.ts` (`idesProches`) | `domaine/src/rapprochement.ts` (`ideesProches`), lu par deux routes. |
| Couples d'initiatives fixes (`COUPLES_INITIATIVES`) et leurs raisons | idem | `doublonsInitiatives` (domaine) et `GET /initiatives/duplicates`. |
| Décisions en mémoire de navigation (`useRapprochement`, `DEJA_POSEES`) | `front/app/composables/useRapprochement.ts` | `rapprochement/paires.json` et huit commandes (§ 4). |
| Fusion d'idées et d'initiatives (rien n'est écrit) | `DialogueFusionnerIdees.vue`, `DialogueExaminerDoublons.vue` | `fusionnerIdees`, `fusionnerInitiatives` et leurs annulations. |

`surligner` (découpe pour le surlignage) reste au front : c'est de l'affichage. La racine des mots est calculée par le serveur ; le front reçoit les mots communs tels qu'écrits.

## 2. Modèle

### 2.1 Paires décidées : `rapprochement/paires.json`

Schéma zod dans `domaine/src/rapprochement.ts` :

```ts
export const DecisionPaire = z.enum(['distinctes', 'liees', 'fusionnees'])
export const PaireDecidee = z.strictObject({ decision: DecisionPaire, par: Personne, le: DateIso })
/** Clé `A|B`, les deux ID de même type (idée ou initiative), le plus petit d'abord (`comparerIds`). */
export const ClePaire = z.string().regex(/^(IDE-\d{3,}\|IDE-\d{3,}|INI-\d{3,}\|INI-\d{3,})$/)
export const PairesRapprochement = z.record(ClePaire, PaireDecidee).refine((r) => Object.keys(r).length <= 20000, { message: 'trop_de_paires' })
```

- Fichier absent : aucune paire. Fichier invalide : erreur, jamais écrasé (même règle que `reactions.json`). Écritures sérialisées (file d'écriture), écriture atomique.
- **Exporté** avec le référentiel (décisions métier). Pas d'historique de version (comme les réactions) : la trace est dans la fiche (`fusion`) et, pour les initiatives, dans l'adhérence et la décision d'arbitrage.
- Une paire décidée **n'est plus proposée**, quelle que soit la décision. `distinctes` et `liees` se retirent d'un geste (`delier`, § 9, hors V1) ; `fusionnees` se retire par l'annulation de la fusion.
- Clé : `clePaireRapprochement(x, y)` (domaine), vérifie que les deux ID sont distincts et de même type.

### 2.2 Idée absorbée : champ `fusion`

Sur `Idee` (omis du fichier tant que nul, ajouté à `sansIdeationVide`) :

```ts
fusion: z.strictObject({
  dans: IdeId,                       // l'idée qui reste
  par: Personne, le: DateIso,
  soutiensAjoutes: z.array(IdUtilisateurPerimetre).max(10000),  // ajoutés à celle qui reste (pas ceux qui y étaient déjà)
  enjeuxAjoutes: z.array(EnjId).max(5),                          // ajoutés à celle qui reste
}).nullable().default(null)
```

et `archive.motif` passe à `z.enum(['manuel', 'expiration', 'fusion'])`. Règle de cohérence (superRefine) : `fusion !== null` ⇔ `statut === 'archivee' && archive.motif === 'fusion'`.

### 2.3 Initiative absorbée : champ `fusion`

Sur `Initiative` (omis du fichier tant que nul) :

```ts
fusion: z.strictObject({
  dans: IniId, par: Personne, le: DateIso,
  decision: DecisionId,                          // l'arbitrage « Abandon de … (doublon avec …) » créé par l'abandon
  reprise: z.strictObject({
    liens: z.array(Lien).max(200),               // liens ajoutés à celle qui reste
    tags: z.array(z.string()).max(100),          // tags ajoutés
    piecesJointes: z.array(CheminPieceJointe).max(100),  // copies créées sous celle qui reste
    decisions: z.array(DecisionId).max(200),     // décisions qui ont reçu un `decide_pour` vers celle qui reste
    budgetAvant: BudgetRepris.nullable(),        // budget de celle qui reste avant la fusion, si on a pris celui de l'autre
    datesAvant: DatesReprises.nullable(),        // idem pour les dates
  }),
}).nullable().default(null)
```

`BudgetRepris = { sousEnveloppes, run }` (schémas existants) ; `DatesReprises = { demarrage, dureeTrimestres, dateSouhaitee }`. Règle : `fusion !== null` ⇒ `statut === 'abandonnee'`.

### 2.4 Ce qui ne change pas

- Le lien `adherence` et ses qualifications : inchangés (*Liées* = `voisinage`).
- `Commentaire`, `PieceJointe` : inchangés. Les commentaires et documents d'une idée absorbée restent dans son fichier ; la fiche de celle qui reste les **montre** (lecture, § 4.1), avec l'idée d'origine.

## 3. Calculs (domaine pur, `domaine/src/rapprochement.ts`)

### 3.1 Mots

`motsDe(texte)` : minuscules, sans accent, découpe sur tout ce qui n'est pas lettre ou chiffre, mots de plus de 3 lettres hors mots vides, racine = pluriel `s` retiré puis 6 premières lettres. Même règle que la maquette validée (liste de mots vides reprise). `motsLisibles(texte)` rend, par racine, le mot tel qu'écrit (pour l'affichage et le surlignage).

### 3.2 Idées proches

`ideesProches(source: { id?, titre, enjeux }, candidates: IdeeCandidate[], exclues: Set<cle>, limite)` :

- candidates : idées **à l'étude** seulement, sauf la source ; les paires de `exclues` (déjà décidées) sont retirées.
- `motsCommuns` = racines du titre de la source présentes dans le titre de la candidate ; `enjeuxCommuns` = intersection des enjeux visés.
- Retenue si `motsCommuns ≥ 2`, ou `motsCommuns = 1` et au moins un enjeu commun.
- `proximite` : `tres` si `motsCommuns ≥ 2`, sinon `peu`.
- Ordre : nombre de mots communs décroissant, puis soutiens décroissants, puis ID. Limite : 3 au dépôt, 4 sur la fiche.

### 3.3 Couples d'initiatives

`doublonsInitiatives(initiatives, exclues, parametres)` : toutes les paires d'initiatives **non finales** (ni `cloturee`, ni `abandonnee`), hors paires exclues : décidées dans `paires.json`, ou déjà reliées par une adhérence qualifiée autre que `doublon` (`voisinage`, `dependance`, `conflit`).

| Raison (code) | Éléments | Poids |
| --- | --- | --- |
| `memes_applications` | applications touchées en commun (initiative et lots non abandonnés) | 3, +1 par application en plus |
| `meme_enjeu` | enjeux servis (`sert`) en commun | 3 |
| `meme_gap` | gaps visés (`vise`) en commun | 1 |
| `meme_portefeuille` | le portefeuille, s'il est le même et non nul | 1 |
| `meme_sponsor` | le sponsor, s'il est le même et non nul | 1 |
| `mots_proches` | mots du titre en commun (racines, § 3.1) | 1 (un seul point quel que soit le nombre de mots) |

- Proposé si score ≥ **6** ; `tres` si score ≥ **8**, sinon `peu`. Constantes nommées `POIDS_DOUBLONS`, `SEUIL_DOUBLON`, `SEUIL_TRES_PROCHE` (calées à l'étape R4 sur le jeu de la maquette : 020/021 `tres`, 022/023 `peu`, et un seul autre couple, 001/007, indiscernable de 022/023 : une application et un enjeu en commun).
- Ordre : score décroissant, puis clé. 20 couples au plus.
- Les raisons sortent en **codes** avec leurs éléments (ID, codes) ; le front les met en phrase (`rapprochement.json`).

## 4. Lectures et commandes

Chemins en anglais, geste au format `/geste` en dernier segment ; noms d'opérations et champs JSON en français. Une route par use case dans `api/src/routes-rapprochement.ts`, entrées strictes, aucune règle dans la route.

### 4.1 Lectures

| Opération | Route | Droit (`permissions.ts`) | Sortie |
| --- | --- | --- | --- |
| `ideesProchesDuTexte` | `GET /ideas/similar?titre=…&enjeux=ENJ-01,ENJ-02` | `AUTHENTIFIES` | `{ proches: IdeeProche[] }` (3 au plus). Sert au dépôt : tout le monde dépose. |
| `rapprochementIdee` | `GET /ideas/:id/similar` | `AUTHENTIFIES` | `{ proches: IdeeProche[] (4 au plus, paires décidées retirées), liees: [{ id, titre, statut, par, le }], fusionnees: [{ id, titre, le }], gestes: { decider: boolean, fusionner: boolean } }`. Pour une idée qui n'est pas à l'étude : `proches` vide. |
| `doublonsInitiatives` | `GET /initiatives/duplicates` | `ARCHITECTE_DECIDEUR` | `{ couples: [{ a, b, proximite, score, raisons: [{ code, elements }] }] }`, avec le titre des applications et enjeux cités dans `libelles`. |

`IdeeProche = { id, titre, statut, votes, demandeur, enjeux, proximite, motsCommuns, enjeuxCommuns }` (les noms des personnes passent par `personnes`, comme `listerIdees`).

Effets sur les lectures existantes :

- `lireIdee` (idée qui reste) : `commentaires` reçoit aussi ceux des idées fusionnées dedans, avec un champ `origine: IdeId | null` ; `documents` aussi, avec `origine`. Nouveau champ `fusionnees: [{ id, titre }]`.
- `lireIdee` (idée absorbée) : nouveau champ `fusion: { dans, titre, le, annulableJusquau, annulable }`. `gestes` reçoit `annulerFusion: GesteIdee`. `restaurer` est refusé (`statut`) pour une idée archivée par fusion : on passe par l'annulation.
- `listerIdees` : `commentaires` compte aussi ceux des idées fusionnées dedans ; l'archivée par fusion porte `archive.motif = 'fusion'`.
- Lecture d'une initiative absorbée (`lireFiche`) : le champ `fusion` sort tel quel ; la fiche initiative pourra afficher le renvoi (écran hors V1, § 9).

### 4.2 Commandes sur les idées

| Opération | Chemin (`CHEMINS`) | Droit | Effet |
| --- | --- | --- | --- |
| `separerIdees` | `POST /ideas/:a/similar/:b/mark-distinct` | `SAUF_LECTEUR` + use case | Paire `distinctes`. |
| `lierIdees` | `POST /ideas/:a/similar/:b/link` | idem | Paire `liees`. |
| `fusionnerIdees` | `POST /ideas/:gardee/merge` `{ absorbee }` | idem | § 4.2.1. |
| `annulerFusionIdee` | `POST /ideas/:id/unmerge` (`id` = l'absorbée) | idem | § 4.2.2. |

Contrôles communs (use case) : deux ID d'idée valides et distincts, les deux idées existent et sont **à l'étude** (sinon `statut_invalide`) ; rôle : architecte ou `decideur` partout ; porteur si **l'une** des deux idées a un portefeuille de son périmètre (séparer, lier) ou si **les deux** en ont un (fusionner, annuler) ; sinon `non_autorise`. Une paire déjà décidée : `paire_deja_decidee` (409).

**4.2.1 Fusionner** (sous le verrou d'écriture, dans cet ordre, reprise sûre) :

1. Soutiens : les votants de l'absorbée absents de celle qui reste lui sont ajoutés (`DepotReactionsIdees`, méthode nouvelle `ajouterSoutiens(idee, personnes)` qui rend ceux réellement ajoutés).
2. Enjeux : ceux de l'absorbée absents de celle qui reste lui sont ajoutés, dans la limite de 5 ; ceux qui ne tiennent pas sont rendus dans `enjeuxIgnores`.
3. L'absorbée passe `archivee` (`archive = { motif: 'fusion', statutAvant: 'a_l_etude', par, le }`, `fusion = { dans, par, le, soutiensAjoutes, enjeuxAjoutes }`).
4. Paire `fusionnees` dans `paires.json`.
5. Hors verrou, au mieux : les deux déposants sont prévenus (« Votre idée a été regroupée avec … »), une seule fois si c'est la même personne.

Sortie : `{ gardee, absorbee, votes, enjeuxIgnores }`.

**4.2.2 Annuler une fusion** (30 jours, date de la fusion comprise : `annulableJusquau = le + 30`) : refusé après (`delai_depasse`) ou si celle qui reste n'est plus à l'étude (`fusion_non_annulable`). Retire de celle qui reste les `soutiensAjoutes` et `enjeuxAjoutes` **encore présents** ; l'absorbée revient à l'étude (`archive` et `fusion` vidés) ; la paire est retirée de `paires.json` (elle peut être reproposée).

### 4.3 Commandes sur les initiatives

| Opération | Chemin (`CHEMINS`) | Droit | Effet |
| --- | --- | --- | --- |
| `separerInitiatives` | `POST /initiatives/:a/similar/:b/mark-distinct` | `ARCHITECTE_DECIDEUR` | Paire `distinctes`. |
| `lierInitiatives` | `POST /initiatives/:a/similar/:b/link` | `ARCHITECTE_DECIDEUR` | Adhérence `voisinage` posée (même lien que `qualifierAdherence`, signaux et score recalculés par le code) + paire `liees`. |
| `fusionnerInitiatives` | `POST /initiatives/:gardee/merge` `{ absorbee, budgetDe: 'gardee' \| 'absorbee', datesDe: 'gardee' \| 'absorbee' }` | `ARCHITECTE_DECIDEUR` | § 4.3.1. |
| `annulerFusionInitiative` | `POST /initiatives/:id/unmerge` (`id` = l'absorbée) | `ARCHITECTE_DECIDEUR` | § 4.3.2. |

Contrôles communs : deux ID d'initiative valides et distincts, existantes, **non finales** (`initiative_finale`) ; paire déjà décidée : `paire_deja_decidee`.

`lierInitiatives` : la construction du lien `adherence` est extraite de `qualifierAdherence` en une fonction partagée (`lienAdherencePose`), sans changer `qualifierAdherence`.

**4.3.1 Fusionner** (sous le verrou d'écriture) :

1. Celle qui reste reprend de l'absorbée : liens `touche`, `sert`, `vise`, `evaluee_sur`, `depend_de` (une cible déjà présente garde la version de celle qui reste ; un `depend_de` vers elle-même est sauté) ; tags absents ; pièces jointes **copiées** sous elle (comme `incorporerIdee`).
2. Budget et dates : si `budgetDe = 'absorbee'`, ses `sousEnveloppes` et son `run` remplacent ceux de celle qui reste (l'ancien est noté dans `budgetAvant`) ; idem `datesDe` pour `demarrage`, `dureeTrimestres`, `dateSouhaitee`. **Jamais d'addition.**
3. Décisions : chaque décision qui `decide_pour` l'absorbée reçoit aussi `decide_pour` celle qui reste (même `bloquant`, même `requisAvant`).
4. L'absorbée est abandonnée par le code d'`abandonnerInitiative` extrait sans son `autoriser` (motif « Fusionnée dans INI-… », décision d'arbitrage acceptée créée, statut d'avant gardé) ; puis `fusion` est posé sur elle avec tout ce qui a été repris.
5. Paire `fusionnees`.

Ce qui **ne bouge pas** en V1, rendu dans la réponse pour être dit à l'écran : les **lots** de l'absorbée (`lotsNonRepris`), les **dépendances** d'autres initiatives vers elle (`dependancesVersAbsorbee`), ses **revues d'engagement**. Sortie : `{ gardee, absorbee, decision, lotsNonRepris, dependancesVersAbsorbee }`.

**4.3.2 Annuler** (30 jours ; refusé si celle qui reste est devenue finale) : retire de celle qui reste les liens, tags et pièces jointes repris **encore présents** (les copies de fichiers sont supprimées) ; remet `budgetAvant` et `datesAvant` s'ils sont notés ; retire les `decide_pour` ajoutés ; réactive l'absorbée par le code de `reactiverInitiative` ; vide `fusion` ; retire la paire. La décision d'arbitrage créée reste (historique).

### 4.4 Erreurs (codes neutres, `erreurs.ts`)

`paire_deja_decidee` → 409 ; `delai_depasse`, `fusion_non_annulable`, `initiative_finale`, `statut_invalide`, `id_invalide`, `identiques` → 400 (validation) ; `non_autorise` → 403 ; `objet_introuvable` → 404.

## 5. Sécurité

- Les droits sont dans `permissions.ts` (porte d'entrée) **et** dans le use case (rôle fin, statut, périmètre). Le front n'affiche que les gestes que le serveur annonce (`gestes.decider`, `gestes.fusionner`, `gestes.annulerFusion`).
- Les lectures d'idées restent dans le pot commun (toute personne connectée) : aucun champ nouveau n'expose un budget ou une initiative. `doublonsInitiatives` est réservé à l'architecte et à la gouvernance.
- La liste des votants ne sort jamais (seulement les totaux) ; `soutiensAjoutes` reste dans le fichier, jamais dans une sortie d'API.
- Aucune écriture par l'IA en V1. Toute écriture passe par une commande, après un clic humain.

## 6. Conversion des données

Aucune : fichier nouveau (absent = vide), champs nouveaux omis tant que nuls, motif d'archive élargi. Les seeds et le jeu ne changent pas. La paire déjà liée de la maquette (`IDE-007|IDE-009`) est posée par le scénario de la maquette avec `lierIdees`.

## 7. Étapes

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| **R1 Domaine** | `rapprochement.ts` (mots, `ideesProches`, `doublonsInitiatives`, clé, schémas `paires.json`), champ `fusion` d'idée et d'initiative, motif `fusion`, `sansIdeationVide`. | `domaine/tests/rapprochement.test.ts` + tests des schémas touchés |
| **R2 Port et adaptateurs** | Port `DepotPairesRapprochement` (lire, decider, retirer), mémoire et fichier ; `ajouterSoutiens` / `retirerSoutiens` sur les réactions ; branchement `main.ts` et maquette `composition.ts`. | tests des adaptateurs |
| **R3 Idées** | Lectures `ideesProchesDuTexte`, `rapprochementIdee`, effets sur `lireIdee` et `listerIdees` ; commandes `separerIdees`, `lierIdees`, `fusionnerIdees`, `annulerFusionIdee` ; permissions. | `application/tests/rapprochement-idees.test.ts` |
| **R4 Initiatives** | `doublonsInitiatives` (lecture) avec calage des seuils ; `separerInitiatives`, `lierInitiatives`, `fusionnerInitiatives`, `annulerFusionInitiative` ; extractions d'`abandonnerInitiative` / `reactiverInitiative` / lien d'adhérence. | `application/tests/rapprochement-initiatives.test.ts` + tests existants d'abandon et d'adhérence |
| **R5 API** | `routes-rapprochement.ts`, entrées `CHEMINS`, enregistrement dans `routes.ts`, codes d'erreur. | `api/tests/routes-rapprochement.test.ts` |
| **R6 Front et maquette** | `useApiRapprochement`, composants branchés sur les routes, `rapprochement-simule.ts` et `useRapprochement.ts` retirés ; scénario maquette pose la paire liée par la commande ; captures contre les PNG 01 à 06. | tests front touchés |
| **R7 Relecture** | Opus : sécurité, droits, règles calculées, accessibilité, tests. | — |

## 8. Fichiers

**Créés** : `domaine/src/rapprochement.ts`, `application/src/ports/paires-rapprochement.ts`, `application/src/memoire/paires-rapprochement-memoire.ts`, `application/src/rapprochement/` (`commun.ts`, `idees.ts`, `initiatives.ts`, `lectures.ts`), `adaptateurs/fichiers/src/paires-rapprochement.ts`, `api/src/routes-rapprochement.ts`, `front/app/api/rapprochement.ts`, tests.

**Modifiés** : `domaine/src/objets/idee.ts`, `domaine/src/objets/initiative.ts`, `domaine/src/ideation.ts` (`sansIdeationVide`), `domaine/src/index.ts`, `application/src/ports/reactions-idees.ts` (+ mémoire et fichier), `application/src/commandes/abandon-initiative.ts` (extraction), `application/src/commandes/qualifier-adherence.ts` (extraction), `application/src/requetes/ideation.ts` (effets de lecture), `application/src/securite/permissions.ts`, `application/src/composition.ts`, `application/src/deps-application.ts`, `api/src/chemins.ts`, `api/src/routes.ts`, `api/src/erreurs.ts`, `api/src/main.ts`, `maquette/src/composition.ts`, `maquette/src/scenario-rapprochement.ts`, les composants front du rapprochement et `locales/fr/rapprochement.json`.

**Non touchés** (autres fils) : `serveur.ts`, `commandes-assistant.ts`, `schemas*`, `EditeurSchema*`, `donnees-maitres*`, fiche décision, Arbitrage, calendrier, fiche capacité.

## 9. Hors V1

- Proposition par l'IA (port `Assistant`, sortie en brouillon) en plus du calcul du code.
- Défaire *Pas la même* ou *Lier* (geste `delier`).
- Reprise des lots, des revues d'engagement et des dépendances entrantes lors d'une fusion d'initiatives (rendus dans la réponse et affichés).
- Renvoi visible sur la fiche initiative absorbée (le champ `fusion` est déjà lu).
- « Plus tard » dans la popin des initiatives : rien n'est écrit, la paire revient au prochain affichage (comme la maquette).

## 10. Questions au porteur

Aucune bloquante. Choix faits au plus simple et notés ici :

- C1 : le porteur de portefeuille sépare ou lie si l'une des deux idées est dans son périmètre ; il fusionne si les deux y sont.
- C2 : les enjeux réunis par une fusion d'idées restent plafonnés à 5 ; le surplus est dit à l'écran.
- C3 : lots, revues et dépendances entrantes de l'initiative absorbée ne sont pas repris en V1.

## 11. Écarts constatés au développement (14 décembre 2026)

- `initiative_finale` est rendu en validation (400), pas en code propre.
- Les écritures d'une fusion se suivent sous le verrou, **sans transaction** : un échec en cours de route laisse les écritures déjà faites (seules les copies de fichiers sont nettoyées) et aucun champ `fusion`, donc pas d'annulation possible par la commande. À reprendre si un cas réel se présente.
- Un lien `sert` repris peut être refusé par les règles existantes (`enjeu_abandonne`, `deja_servi_via_gap`) : la fusion échoue alors avant toute écriture, avec cette erreur.
- `GET /ideas/similar` et `GET /ideas/:id/similar` sont ouvertes aux personnes sans rôle (`routes-sans-role.ts`), comme les autres lectures d'idées.
- `lireDocumentIdee` sert aussi les pièces des idées fusionnées dans l'idée lue (sinon les documents montrés ne se téléchargent pas).
- L'idée revenue par annulation repart pour une durée de vie neuve (`repriseLe`), comme une restauration.
- `rapprochementIdee` rend aussi le nom de ceux qui ont posé un lien (`personnes`).
- Écarts aux PNG (captures `rapprochement/captures-serveur/`) : le total des soutiens réunis n'est connu qu'après la fusion ; la phrase « aujourd'hui seule une adhérence les relie » de la popin est retirée.
