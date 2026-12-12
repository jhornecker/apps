# LLD — Budget de l'exercice ventilé en CAPEX et OPEX (UX-E04-F21)

Demande du porteur du 11 décembre 2026 : ventiler le budget de l'exercice en CAPEX et OPEX **dès maintenant**. Bandeau validé (PNG figée :
`arbitrage-bandeau/proposition-mixte-v2.png`, fichiers du projet) : quatre cases, **Budget de l'exercice**, **Retenus**, **Reste à affecter**,
**Initiatives non retenues** ; dans chaque case le total en gros, puis CAPEX et OPEX sur deux lignes aérées. Quand ça dépasse, « Reste à affecter » devient
**« Dépassement »**, en rouge, sans signe moins. La dernière case ne compte que les initiatives **chiffrées** et précise « N non chiffrées, non comptées ».

Vocabulaire (décision du porteur, fil « Clarifier l'arbitrage annuel du budget ») : dans l'annuelle, l'ancien « projeté » s'appelle « retenu ». Les noms du
code (`retenue`, `projetee`) ne changent pas. Dans ce document, **Retenus** = le libellé affiché, c'est-à-dire `retenue || projetee` côté code.

Périmètre : la synthèse serveur de la campagne **annuelle**, le bandeau (`BandeauCampagnePeriode.vue`) et la saisie en lignes des enveloppes (globale et
portefeuilles). Hors périmètre jusqu'à l'étape V5 (fil parallèle, à ne pas toucher) : `GrilleCampagne*`, `Tableau.vue`, libellés de la grille dans `locales/fr/budget.json`,
`budget-grille-campagne.ts`, `tests/socle/grille-campagne.test.ts`.

## 1. Inventaire

| Sujet | Aujourd'hui | Où |
|---|---|---|
| Nature d'une sous-enveloppe d'initiative | Déjà là : `nature: capex \| opex`, **capex par défaut** ; une initiative « sans découpage » a une seule sous-enveloppe capex interne, libellé nul (RG-BUD-01) | `domaine/budget.ts` (`SousEnveloppe`), `budget-montants.ts` (`sousEnveloppeParDefaut`) |
| CAPEX / OPEX d'une initiative sur l'exercice | Déjà calculé : `compositionExercice.capex + opex = buildExercice` (l'accompagnement est capex) ; le **run** (`runExercice`) est à part | `budget-montants.ts` (`compositionExercice`, `echelle`) |
| Agrégat CAPEX / OPEX | Existe, « axe d'information, **aucune enveloppe dédiée** » (RG-BUD-17) | `budget-montants.ts` (`agregatsCapexOpex`) |
| Enveloppes de l'exercice | **Un seul montant** : `exercice.enveloppe` (`definirParametresExercice`) et `portefeuilles[].enveloppe` (`definirParametresPortefeuilleExercice`) | `domaine/objets/exercice.ts`, `commandes/exercice.ts`, `front/components/budget/EnveloppeGlobale.vue`, `FenetreEnveloppe.vue` |
| Disponible | `enveloppe − frais de structure − run existant − reliquats engagés` (RG-EXE-02), **un seul montant** | `budget-exercice.ts` (`detailDisponible`) |
| Synthèse de l'annuelle | `base = disponible`, `annuelle.retenu`, `annuelle.projete`, `annuelle.resteAAffecter`, sans nature | `budget-periode.ts` (`syntheseDeCampagne`), `requetes/synthese-campagnes.ts` (`lireSyntheseCampagne`) |
| Non retenues chiffrées | Pas de total : la grille les liste (groupe `ni_retenues_ni_projetees`), les non chiffrées sont dans `sansBudget` | `budget-campagnes.ts` (`perimetreAnnuelle`, `sansBudget`) |
| Bandeau | Quatre cases base / retenu / écart / atterrissage, sans nature | `front/components/budget/campagne/BandeauCampagnePeriode.vue`, route `GET /budget/campagnes/:id/synthese` |

Constat : **les initiatives sont déjà ventilées**. Ce qui manque, c'est le budget en face (l'enveloppe), la ventilation des Retenus, du Reste et des
non retenues dans la synthèse, et l'affichage.

## 2. Modèle cible

### 2.1 Enveloppes saisies en lignes, avec une nature (RG-VEN-01, 02, 10)

Décision du porteur (11 décembre 2026, Q4) : l'enveloppe globale **et** l'enveloppe de chaque portefeuille se saisissent **sur plusieurs lignes**, avec un
petit « + » et une nature, comme les sous-enveloppes d'une initiative. Option désactivée : un seul montant, comme aujourd'hui.

**Option de l'exercice** : nouveau champ **`ventilation: boolean`** (défaut `false`, omis du fichier tant qu'il est faux), posé par
`definirParametresExercice` (mêmes droits). Il dit seulement si l'écran propose la saisie en lignes et si le bandeau montre CAPEX et OPEX.

**Ligne d'enveloppe** (schéma neuf `LigneEnveloppe`, `domaine/src/budget.ts`, sur le modèle de `SousEnveloppe`) :

```ts
LigneEnveloppe = { libelle: string (1..120) | null, nature: 'capex' | 'opex' (défaut 'capex'), montant: MontantEuros }
```

- Exercice : `enveloppeLignes: LigneEnveloppe[]` (20 au plus, défaut `[]`, omis tant que vide).
- Portefeuille de l'exercice (`ParametresPortefeuilleExercice`) : `enveloppeLignes` (même schéma, 20 au plus, omis tant que vide).
- **`enveloppe` reste le total stocké** et garde son sens partout (disponible, réserve, alertes, clôture, export, grille) : aucun lecteur actuel ne change.
- Invariant (`superRefine`) : lignes non vides ⇒ `enveloppe = Σ montants des lignes` (`enveloppe_incoherente`). Seules les commandes écrivent les deux, en une
  fois ; un fichier modifié à la main et incohérent est refusé à la lecture, comme tout fichier invalide.
- **Part CAPEX d'une enveloppe** (RG-VEN-10) : Σ des lignes `capex` ; **sans ligne, tout le montant est CAPEX** (même règle par défaut que l'initiative,
  Q2). Part OPEX = total − CAPEX. Fonction pure `partsEnveloppe(enveloppe, lignes) → { capex, opex } | null` (nulle si `enveloppe` nulle).

Saisie : `definirParametresExercice` et `definirParametresPortefeuilleExercice` acceptent **`enveloppeLignes`** :

| Envoi | Effet |
|---|---|
| `enveloppeLignes: [...]` (non vide) | `enveloppe = Σ lignes`, lignes écrites. Interdit avec `enveloppe` dans le même envoi (`champs_exclusifs`). |
| `enveloppeLignes: []` | lignes retirées, le total reste. |
| `enveloppe` seul (option désactivée, import, MCP) | pose le total et **retire les lignes** (l'historique les garde) : un total sans lignes ne peut pas garder un découpage devenu faux. |
| `enveloppe: null` | retire aussi les lignes. |
| `ventilation: false` | les lignes restent stockées mais ne sont plus montrées ni utilisées par le bandeau ; les totaux ne changent pas. |

Historique : `ventilation` et `enveloppeLignes` rejoignent les champs suivis de l'exercice et du portefeuille (`historique.ts`, à côté de `enveloppe`).
Passage d'exercice : l'exercice suivant recopie `ventilation`, ses enveloppes naissent vides (rien d'autre à faire).

Écran (option activée) : la carte « Enveloppe globale » et la fenêtre d'enveloppe d'un portefeuille (`FenetreEnveloppe.vue`) montrent un petit tableau
« Libellé, Nature, Montant (k€) » avec « + » et retrait par ligne, comme `SousEnveloppesInitiative.vue`, et le total en lecture, renvoyé par le serveur. La
nature est une `PastilleValeur` CAPEX / OPEX. Option désactivée : le champ unique d'aujourd'hui. **Pas de PNG figée pour cette saisie** : elle se montre en
capture au porteur à l'étape V3, avant versement.

### 2.2 Disponible par nature (RG-VEN-03)

Le « Budget de l'exercice » du bandeau est **le disponible**, comme aujourd'hui (même chiffre que l'ancienne case « Disponible ») : l'enveloppe moins ce qui
est déjà pris avant tout arbitrage. Par nature :

```
disponible CAPEX = CAPEX de l'enveloppe globale                                     − reliquats CAPEX
disponible OPEX  = OPEX de l'enveloppe globale − frais de structure − run existant − reliquats OPEX
```

- Frais de structure et run existant sont des dépenses de fonctionnement : **retirés de l'OPEX** (Q1, tranchée le 11 décembre 2026).
- Reliquats engagés : chacun selon sa propre ventilation (règle 2.3).
- Invariant : `disponible CAPEX + disponible OPEX = disponible` (au centime près, non arrondi).
- Un disponible par nature **peut être négatif** (frais plus run supérieurs à l'enveloppe OPEX) : il s'affiche tel quel ; c'est une alerte de lecture,
  jamais un blocage (« Cadre alerte, ne bloque jamais »).
- Réserve par nature (affichage seulement) : disponible de la nature − Σ part de la nature des enveloppes de portefeuille (RG-VEN-03).

### 2.3 Part CAPEX d'une initiative sur l'exercice (RG-VEN-04)

Pour une initiative, sur l'exercice :

- **CAPEX** = la part capex de son **build** de l'exercice (`compositionExercice.capex`, accompagnement compris, déjà calculé par F02).
- **OPEX** = la part opex du build **plus tout le run nouveau** de l'exercice (`runExercice` : licences, TMA, hébergement après livraison).
- Donc `CAPEX + OPEX = totalExercice` (build + run nouveau), le montant déjà compté par le bandeau. Aucun chiffre existant ne bouge.

Par trimestre (utile pour une initiative close ou abandonnée, qui ne compte que sur les trimestres traités) : `capex_t = build_t × part`, avec
`part = compositionExercice.capex ÷ buildExercice` (0 si `buildExercice = 0`). La composition étant proportionnelle au build (`echelle`), c'est exact.

`LignePeriode` gagne deux champs, remplis par `lignePeriode()` :

- `capexTrimestre: readonly number[]` (quatre rangs), `capexExercice: number`.

**Initiative « sans découpage »** (une seule sous-enveloppe, nature par défaut) : elle compte **en CAPEX**, selon la règle actuelle RG-BUD-01 (Q2,
tranchée le 11 décembre 2026). Rien de nouveau à stocker : la nature est déjà écrite.

### 2.4 Synthèse ventilée de l'annuelle (RG-VEN-05 à 08)

Nouvelle fonction pure du domaine `ventilationAnnuelle(cadre, lignes, nonChiffrees)` (fichier neuf `domaine/src/budget-ventilation.ts`, pour rester
hors des fichiers du fil parallèle). Elle rend, en euros **non arrondis** :

| Case | Total | CAPEX | OPEX |
|---|---|---|---|
| **Budget de l'exercice** | `disponible` | disponible CAPEX (2.2) | disponible OPEX (2.2) |
| **Retenus** | Σ montant compté des lignes `retenue \|\| projetee` (= `annuelle.retenu + annuelle.projete`, inchangé) | Σ CAPEX compté (2.3) | total − CAPEX |
| **Reste à affecter / Dépassement** | Budget − Retenus | Budget CAPEX − Retenus CAPEX | Budget OPEX − Retenus OPEX |
| **Initiatives non retenues** | Σ `montantExercice` des non retenues **chiffrées** de l'annuelle | Σ `capexExercice` | total − CAPEX |

- **Non retenues chiffrées** (RG-VEN-07) = le groupe « ni retenues ni projetées » de l'annuelle : initiatives vivantes, dans la campagne (donc chiffrées,
  RG-BUD-19), ni retenues ni projetées. Même sélection que `perimetreAnnuelle(...).autres`, relue (pas recopiée) pour que la grille et le bandeau ne
  divergent jamais. `nombre` = leur compte.
- **Non chiffrées** = `sansBudget(retenues, null).length` (vivantes, sans aucune sous-enveloppe). Elles n'entrent dans **aucun** montant.
- **État de la troisième case** (RG-VEN-06), calculé par le serveur sur le **total** : `dedans` si `Budget − Retenus ≥ 0`, sinon `depasse`. Le libellé
  (« Reste à affecter » ou « Dépassement ») et la couleur suivent cet état. Le montant envoyé est **toujours positif** (valeur absolue) ; le signe est porté
  par l'état, jamais par le front.
- Chaque ligne CAPEX / OPEX porte aussi son propre état `dedans | depasse` (même règle, sur sa nature). **Une seule nature dépasse** (Q3, tranchée le
  11 décembre 2026, PNG `arbitrage-bandeau/q3-une-nature-depasse.png`) : le titre et le total de la case suivent le total ; seule la ligne qui dépasse passe
  en rouge, libellée « CAPEX dépassé » (ou « OPEX dépassé »), montant sans signe moins ; la même ligne de Retenus passe en rouge.
- Option **`ventilation` désactivée** : le serveur rend les totaux, `capex` et `opex` nuls ; le bandeau montre les quatre cases avec le total seul (même calcul, sans
  les lignes CAPEX / OPEX). Il n'y a pas d'état « non ventilé » : une enveloppe sans lignes est tout en CAPEX (RG-VEN-10).
- Enveloppe globale **non saisie** (`disponible` nul) : Budget et Reste sont nuls (« — »), comme aujourd'hui.

### 2.5 Arrondi d'affichage (RG-VEN-09)

Le bandeau affiche des k€. Pour que **CAPEX + OPEX = total** et **Retenus + Reste = Budget** se lisent juste à l'écran, le serveur arrondit lui-même au
millier d'euros, par le plus fort reste (`repartirAuPlusFortReste`, déjà utilisé par l'ajustement) :

1. Budget : total arrondi au millier ; CAPEX et OPEX répartis sur ce total.
2. Retenus : même chose.
3. Reste : **différence des valeurs arrondies**, ligne par ligne (jamais un arrondi à part).
4. Non retenues : comme 1.

Le front n'additionne rien et ne soustrait rien. Les montants restent exprimés en euros (multiples de 1 000) pour garder le contrat actuel des montants.

### 2.6 Contrat de la route

`GET /budget/campagnes/:id/synthese` (inchangée) : le bloc `bandeau` de `SortieSyntheseCampagnePeriode` gagne un champ facultatif pour ne rien casser :

```ts
ventilation: {
  budget:      { total: number | null, capex: number | null, opex: number | null },
  retenus:     { total: number, capex: number, opex: number },
  reste:       { etat: 'dedans' | 'depasse' | null, total: number | null,
                 capex: { etat, montant } | null, opex: { etat, montant } | null },
  nonRetenues: { total: number, capex: number, opex: number, nombre: number, nonChiffrees: number },
} | null                                                // null : campagne de période (jusqu'à V5)
```

- Option désactivée : le bloc est rendu quand même (les quatre totaux), avec `capex` et `opex` nuls partout : un seul contrat pour le bandeau à quatre
  cases.
- **Annuelle d'abord** (étapes V1 à V4). Les campagnes de période (base par portefeuille, déjà ventilable puisque l'enveloppe du portefeuille l'est) et les
  blocs par portefeuille de la grille sont l'étape **V5**, après le fil « Clarifier l'arbitrage annuel du budget » qui tient la grille : la base d'une
  période se ventile par la même formule, nature par nature (`(part de l'enveloppe − passé de la nature) × durée ÷ (5 − début)`).
- Sorties zod strictes dans `api/src/sorties-budget.ts`, type miroir dans `front/utils/grille-campagne.ts` (`SyntheseCampagnePeriodeApi`, seul ajout permis
  dans ce fichier : le type).
- Lecture : mêmes droits que `lireSyntheseCampagne` (tout rôle reconnu), extension Budget active exigée (inchangé). Aucune donnée d'initiative n'est
  exposée : seulement des sommes.

### 2.7 Bandeau

`BandeauCampagnePeriode.vue`, branche annuelle seulement, suit la PNG figée :

- Quatre cases : Budget de l'exercice (fond doux), Retenus, Reste à affecter ou Dépassement, Initiatives non retenues.
- Dans chaque case : le titre, le total en gros avec « K€ », puis deux lignes « CAPEX … » et « OPEX … » alignées à droite, aérées.
- Dépassement (état `depasse` du total) : titre « Dépassement », chiffres de Retenus et de Dépassement en rouge (`--grille-depasse`), sans signe moins.
- Une seule nature dépasse : la ligne de cette nature en rouge dans Retenus et dans Reste (« CAPEX dépassé 150 »), le reste en noir (Q3).
- Sous Initiatives non retenues : « N non chiffrées, non comptées » (pluriel géré ; rien quand N = 0).
- Les petites explications actuelles (formule, mois, part autorisée) disparaissent de l'annuelle ; elles vont dans le lexique du fil parallèle.
- L'accordéon « Atterrissage » reste sous le bandeau, inchangé.
- Tests du front dans un **fichier neuf** `tests/socle/bandeau-campagne.test.ts` (le fichier `grille-campagne.test.ts` est au fil parallèle) ; le
  `describe('BandeauCampagnePeriode')` existant y est déplacé à l'étape V3, en accord avec ce fil.

## 3. Conversion des données

- **Aucune migration** : `ventilation` et `enveloppeLignes` sont nouveaux et facultatifs ; un fichier d'exercice sans ces clés se lit avec `false` et `[]`.
  Rien n'est réécrit.
- Les exercices existants restent **sans option** : le bandeau montre les quatre totaux. Quand le porteur active l'option, une enveloppe déjà saisie, sans
  lignes, compte **tout en CAPEX** (RG-VEN-10) ; il la découpe ensuite par le « + ».
- Les initiatives n'ont rien à convertir : la nature est déjà écrite (capex par défaut).
- Maquette (`packages/maquette/src/jeu.json`) et seeds de démo (`api/scripts/generer-seeds.ts`) : l'exercice ouvert reçoit l'option et des lignes CAPEX /
  OPEX fictives (global et deux portefeuilles) ; une démo garde l'option désactivée pour montrer ce cas.

## 4. Découpage

| Étape | Contenu | Fichiers | Tests ciblés |
|---|---|---|---|
| **V1** domaine | `LigneEnveloppe`, `ventilation`, `enveloppeLignes` (exercice et portefeuille) + invariant ; `partsEnveloppe` ; `capexTrimestre`, `capexExercice` dans `LignePeriode` ; `ventilationAnnuelle` ; arrondi d'affichage | `budget.ts`, `objets/exercice.ts`, `budget-periode.ts` (`lignePeriode` seulement), `budget-ventilation.ts` (neuf), `historique.ts` | `domaine/tests/budget-ventilation.test.ts` (neuf) : invariants, sans lignes = CAPEX, dépassement total et par nature, option désactivée, initiative close, arrondi |
| **V2** application et API | `definirParametresExercice` et `definirParametresPortefeuilleExercice` (option, lignes, exclusivité, retrait) ; `lireSyntheseCampagne` remplit `bandeau.ventilation` ; sorties zod ; jeu de la maquette | `commandes/exercice.ts`, `requetes/synthese-campagnes.ts`, `requetes/exercice.ts` (lignes en lecture), `api/src/sorties-budget.ts`, `maquette/src/jeu.json` | `application/tests/exercice.test.ts`, `application/tests/synthese-campagnes.test.ts`, `api/tests/budget.test.ts`, test de concordance maquette / vrai serveur (`packages/maquette/tests/`) |
| **V3** front | Bandeau annuel selon les PNG ; option dans les paramètres de l'exercice ; saisie en lignes (« + », nature, montant) dans la carte globale et la fenêtre d'un portefeuille ; libellés sous des clés neuves | `BandeauCampagnePeriode.vue`, `EnveloppeGlobale.vue`, `FenetreEnveloppe.vue`, composant neuf `LignesEnveloppe.vue` (partagé), `utils/grille-campagne.ts` (type seul), `locales/fr/budget.json` (clés neuves seulement) | `front/tests/socle/bandeau-campagne.test.ts`, `front/tests/socle/lignes-enveloppe.test.ts` (neufs) |
| **V4** captures et relecture | Captures comparées aux PNG (dans les limites, dépassement, une nature dépasse, option désactivée) et captures de la saisie en lignes au porteur ; relecture Opus (droits, calculs serveur, accessibilité) | — | suite complète seulement à la remontée vers `develop-cadre` |
| **V5** périodes et grille | Base d'une campagne de période et blocs par portefeuille de la grille ventilés ; après le fil « Clarifier l'arbitrage annuel du budget » | `budget-periode.ts`, `budget-grille-campagne.ts`, `GrilleCampagne*` | **Fait** (bandeau de période seulement, PR 81 puis réalignement PR 85) ; blocs par portefeuille de la grille non faits |

Une seule branche, un seul auteur. Les libellés neufs vont sous des **clés neuves** de `budget.json` pour ne pas toucher celles du fil parallèle ; si les
deux fils modifient le fichier, le second versé fusionne le premier sans réécrire ses clés.

## 5. Questions au porteur (une à la fois)

- **Q1** — Frais de structure et run existant : on les retire de l'OPEX du budget ? **Tranchée le 11 décembre 2026 : oui, tout en OPEX** (rien de plus
  à saisir).
- **Q2** — Une initiative saisie sans découpage (un seul montant) : on la compte en CAPEX, comme aujourd'hui ? **Tranchée le 11 décembre 2026 : oui, en
  CAPEX** (règle actuelle, la fiche montre la nature).
- **Q3** — Quand une seule nature dépasse : la case reste « Reste à affecter » et seule la ligne qui dépasse passe en rouge avec « dépassé » ?
  **Tranchée le 11 décembre 2026 : oui, comme la PNG** `arbitrage-bandeau/q3-une-nature-depasse.png`.
- **Q4** — Les enveloppes par portefeuille : ventilées elles aussi ? **Tranchée le 11 décembre 2026 : oui**, saisie sur plusieurs lignes avec « + » et
  une nature, comme le budget d'une initiative ; option désactivée, un seul montant ; option activée, on découpe.

## 6. Règles de gestion (récapitulatif)

| RG | Règle |
|---|---|
| RG-VEN-01 | L'enveloppe globale et celle d'un portefeuille se saisissent en lignes (libellé, nature, montant) quand l'option `ventilation` de l'exercice est active ; le total stocké est leur somme. |
| RG-VEN-02 | Poser un total seul retire les lignes (tracé dans l'historique). |
| RG-VEN-03 | Disponible CAPEX = CAPEX de l'enveloppe globale − reliquats CAPEX ; disponible OPEX = OPEX de l'enveloppe − frais − run existant − reliquats OPEX ; réserve par nature = disponible de la nature − Σ enveloppes de portefeuille de la nature. |
| RG-VEN-04 | CAPEX d'une initiative = part capex de son build de l'exercice ; OPEX = part opex du build + run nouveau. |
| RG-VEN-05 | Retenus = retenues et projetées de l'annuelle, total inchangé, ventilé par RG-VEN-04. |
| RG-VEN-06 | Reste = Budget − Retenus, par ligne ; état `depasse` si négatif ; montant affiché en valeur absolue ; libellé « Dépassement » sur le total, « CAPEX dépassé » / « OPEX dépassé » sur une ligne. |
| RG-VEN-07 | Non retenues = chiffrées, vivantes, dans la campagne, ni retenues ni projetées ; les non chiffrées sont seulement comptées. |
| RG-VEN-08 | Option désactivée : les quatre cases en total seul. |
| RG-VEN-09 | Arrondi au millier par le plus fort reste ; le montant du Reste est la différence des arrondis, mais son état (dedans / dépassement) se décide sur l'écart exact (décision du porteur, 12 déc.). |
| RG-VEN-10 | Une enveloppe sans lignes est tout en CAPEX (même défaut que l'initiative). |
| RG-BUD-17 (révisée) | L'agrégat CAPEX / OPEX reste une information pour l'analyse ; les enveloppes de l'exercice, elles, se ventilent (RG-VEN-01). |
