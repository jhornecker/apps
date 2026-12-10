# LLD — Exercice budgétaire : parties serveur encore simulées

Maquette « Exercice budgétaire » validée par le porteur le 10 décembre 2026 (PNG figés : `exercice-budgetaire/01` à `05`, `equipes-cout/01` à `06`). Ce
document rend réelles les trois parties que la maquette simule encore. Modèle voulu : **le Paramétrage décrit ce que l'on a** (portefeuilles, équipes, coût
de chaque équipe, sans budget global au portefeuille) ; **l'exercice, par sa campagne, fixe l'enveloppe** de chaque portefeuille ; le voyant vert, rouge ou
gris est **un signal, jamais une limite**.

## 1. Inventaire

| Sujet | Aujourd'hui | Où |
|---|---|---|
| Modifier une campagne ouverte (stylo) | Simulé : la fenêtre s'ouvre, l'enregistrement ne fait rien (`note-simule`) | `front/components/budget/exercice/DialogueCampagne.vue`, `ChoixCampagne.vue` |
| ETP par portefeuille | Saisis dans Budget > Paramètres > Capacité interne (`capaciteEtp` de `exercice.portefeuilles[]`), affichés en lecture seule par la maquette | `domaine/objets/exercice.ts`, `commandes/exercice.ts` (`definirParametresPortefeuilleExercice`), `routes-budget.ts` |
| Qui lit ces ETP | Roadmap de campagne (séries de charge, `depasse`, statistiques, pas de compensation), grille de campagne (ETP datés face à la capacité), lissage, synthèse de l'exercice (capacité en ETP, j·h, euros), historique, passage d'exercice | `domaine/budget-roadmap.ts`, `budget-campagne.ts`, `budget-lissage.ts`, `budget-exercice.ts`, `historique.ts`, `requetes/exercice.ts`, `passage-exercice.ts` |
| Capacité staffée par les équipes | Déjà calculée pour la Roadmap des équipes (`capaciteEquipesPortefeuille` : somme des `personnes` des équipes actives), sans tenir compte de la période | `domaine/equipes.ts` |
| Voyant de la fenêtre d'enveloppe | Calculé dans le front à la frappe (enveloppe ÷ 4 face au coût facial du trimestre) | `front/components/budget/FenetreEnveloppe.vue` |
| Coût facial dans la fenêtre d'équipe | Calculé dans le front à la frappe ((internes + externes) ÷ 4) ; le serveur le recalcule à l'enregistrement | `front/components/parametrage/FenetreEquipe.vue` |

Hors périmètre : la capacité en ETP des **fonctions transverses** (`transverses[].capaciteEtp`) reste saisie dans l'exercice, comme aujourd'hui.

## 2. Modèle cible

### 2.1 Modifier une campagne ouverte

Nouvelle commande `modifierCampagne` (architecte et décideur, comme `ouvrirCampagne`) : `{ campagne, empreinte, nature, debut, dureeTrimestres?, portefeuilles? }`.
Fonction pure du domaine `modifierReglagesCampagne(exercice, ancienne, nouvelle, portefeuilles, retenues)` :

- La campagne doit être **en cours** (une campagne clôturée se rouvre d'abord : `etat_incompatible`).
- **Même période** : la liste des portefeuilles est remplacée (l'annuelle n'en porte jamais). Ajouter suit les règles d'ouverture (portefeuille connu, pas de
  chevauchement). **Retirer** un portefeuille est refusé s'il a une initiative retenue dans la campagne (`campagne_non_vide`).
- **Autre période ou autre nature** : l'identifiant de la campagne change (`EXE-2027-T1` → `EXE-2027-S1`). Comme les initiatives retenues pointent vers cet
  identifiant, le changement est refusé tant qu'une initiative y est retenue (`campagne_non_vide`, le message dit d'abord retirer les initiatives). Sinon, la
  nouvelle période doit être libre (`campagne_existante`) et sans chevauchement ; la campagne garde son état « en cours ».
- Rien d'autre n'est touché (enveloppes, clôtures, autres campagnes). Une modification sans changement ne réécrit rien.
- Écriture historisée avec la note `modifierCampagne`, sous le verrou d'écriture et l'empreinte de l'exercice (garde commune `modifierCampagnes`).

Route : `POST /commandes/modifierCampagne`, sortie `{ exercice, campagne }` (le nouvel identifiant).

### 2.2 Capacité staffée calculée depuis les équipes

- **Règle** : la capacité staffée d'un portefeuille sur un trimestre = la somme des ETP (`personnes`, la colonne « ETP » du Paramétrage) de ses équipes
  **actives sur ce trimestre** (`equipeActiveAuTrimestre` : active et dans sa période). `null` quand le portefeuille n'a aucune équipe déclarée (« indéfini »,
  comme une capacité non saisie aujourd'hui). Le total d'un trimestre est la somme des portefeuilles. Fonction pure `capaciteStaffee(equipes, portefeuille, trimestre)`.
- **Le domaine ne lit plus `capaciteEtp`** : les fonctions qui comparaient un besoin à la capacité (`seriesCharge`, `sansCompensation`, grille de campagne,
  lissage, synthèse) reçoivent une **capacité par trimestre** (`CapaciteParTrimestre = (portefeuille | null, trimestre) => number | null`), construite par
  l'application à partir du paramétrage. Chaque trimestre se compare à **sa** capacité (une équipe qui arrive en T3 compte à partir de T3).
- La valeur unique d'une série (`capaciteEtp` de `SerieCharge`, repère de la Roadmap) devient le **maximum staffé sur l'horizon** ; chaque trimestre porte en
  plus sa propre `capaciteEtp`, et `depasse`, `excedent`, `trimestresAuDessus` et `etpTemporaires` se calculent trimestre par trimestre.
- **Saisie retirée** : `capaciteEtp` disparaît de `ParametresPortefeuilleExercice`, de l'entrée de `definirParametresPortefeuilleExercice` (un envoi qui le porte
  est refusé, entrée stricte) et de l'historique. Un fichier d'exercice qui porte encore la clé est **lu sans erreur, clé ignorée** (comme `cadence` en L9) ;
  elle n'est plus jamais réécrite.
- La synthèse de l'exercice (Budget > Paramètres > Capacité interne) garde ses colonnes en lecture : ETP staffés (moyenne des quatre trimestres de l'exercice),
  j·h et euros en découlent comme avant.

### 2.3 Voyants calculés par le serveur (aperçus qui ne stockent rien)

- `GET /equipes/ecart/apercu?trimestre=AAAA-Tn&portefeuille=X&enveloppe=N` (euros, facultatif) : la ligne d'écart du portefeuille (`LigneEcartEquipes`) comme
  si l'enveloppe annuelle valait `N`, plus le voyant `vert | rouge | gris` (gris : enveloppe ou coût absent ; vert : écart ≥ 0 ; rouge : écart < 0). Même droit
  que `GET /equipes/ecart`. La fenêtre d'enveloppe l'appelle à la frappe (avec un court délai) et n'a plus aucun calcul.
- `GET /equipes/apercu-cout?coutInternes=N&coutExternes=M` (euros) : `{ coutTrimestriel }` par `coutFacialTrimestriel`, la même fonction que l'enregistrement.
  Même droit que `GET /equipes`. La fenêtre d'équipe l'appelle à la frappe.
- Le voyant du récapitulatif (`RecapVoyants`) lit déjà `GET /equipes/ecart` : inchangé.

## 3. Conversion des données

Étape de migration `capacite_equipes` (en fin d'`ETAPES_MIGRATION`, idempotente, journalisée comme les autres) :

1. Pour chaque `exercices/EXE-AAAA.md` dont une ligne de `portefeuilles` porte `capacite_etp` : la clé est retirée du fichier.
2. Si le portefeuille n'a **aucune équipe** dans `parametrage/portefeuilles.yaml`, une **équipe par défaut** est créée pour garder la capacité (Q1, tranchée
   le 10 décembre) : code `<portefeuille>_defaut` (suffixe `_2` si pris), libellé « Équipe par défaut », rattachée au portefeuille, `personnes` = l'ancienne
   valeur arrondie à l'entier supérieur, sans coût ni période, active. Elle se renomme ou se complète ensuite dans le Paramétrage. Journal : `equipe_par_defaut`.
3. Si le portefeuille a déjà des équipes, l'ancienne valeur est seulement journalisée (`capacite_etp_ignoree`, avec l'écart entre l'ancienne valeur et la
   somme des équipes), sans rien créer.

Sans migration, l'API lit l'ancien fichier sans erreur (clé ignorée) : la Roadmap montre alors la capacité des équipes, ou « indéfini ».

Seeds (`generer-seeds.ts`) et jeu de la maquette (`jeu.json`, scénarios) : `capaciteEtp` retiré, équipes du jeu complétées pour que la Roadmap garde des
capacités parlantes.

## 4. Découpage en étapes

| Étape | Contenu | Tests ciblés |
|---|---|---|
| E1 | `modifier` (domaine), commande `modifierCampagne`, route, droits, historique ; fenêtre du stylo branchée (fin de `note-simule`) | `budget-campagnes`, `campagnes`, route API, composant |
| E2 | Aperçus `ecart/apercu` et `apercu-cout`, fenêtres d'enveloppe et d'équipe branchées | `ecart-equipes`, route API, composants |
| E3 | `capaciteStaffee`, `CapaciteParTrimestre` dans le domaine (Roadmap, grille, lissage, synthèse) ; retrait de `capaciteEtp` (schéma, commande, historique, passage) | tests domaine et application du budget qui citent `capaciteEtp` |
| E4 | Migration `capacite_equipes`, seeds, jeu de la maquette ; Capacité interne en lecture | migration, seeds, scénario maquette |

## 5. Questions ouvertes

- **Q1** (tranchée par le porteur le 10 décembre 2026) : un portefeuille qui a des ETP saisis dans Budget mais aucune équipe reçoit une équipe par défaut
  avec ces ETP (§ 3). Plus aucune question ouverte.

Décisions prises dans ce document (sans question, réversibles) : ETP staffés = `personnes` ; changement de période refusé tant qu'une initiative est retenue ;
repère de la Roadmap = maximum staffé de l'horizon ; transverses inchangées.
