# ADR projet : taille en trimestres d'une initiative et d'un lot

**Statut** : accepté (1er décembre 2026)

## Contexte

La durée en trimestres n'existait que dans le placement d'un lot dans un scénario (`{ lot, debut, duree }`). L'initiative et le lot ne portaient aucune taille propre : tout lot posé au bac ou « depuis les dates souhaitées » valait un trimestre, et la taille détaillée (`taille`, `chargeJh`) appartient à l'extension Capacité, absente du cœur.

## Décision

- `dureeTrimestres` (entier de 1 à 40, nul par défaut) est ajouté à l'**initiative** et au **lot** (cœur, sans extension). Modifiable (liste blanche `initiative` ; commandes `ajouterLot` et `modifierLot`).
- Durée proposée d'un lot : sa taille, sinon 1 (`DUREE_PAR_DEFAUT`). Elle sert à la création d'un scénario « depuis les dates souhaitées » et à la largeur des cartes du bac de planification.
- C'est une **proposition** : le placement garde sa propre durée, que l'architecte règle librement. Rien ne bloque une saisie.
- Fichiers existants : champ absent lu comme nul ; aucune étape de migration.

## Conséquences

- Les seeds sont régénérés (`duree_trimestres: null`).
- L'extension Capacité garde sa taille macro (XS à XL) : les deux notions coexistent.

## Avenant (1er décembre 2026) : la taille de l'initiative est au moins la somme de ses lots, et peut la dépasser

- **Règle** : avec des lots, `dureeTrimestres` n'est jamais inférieure à la somme de leurs durées (`minimum` : un lot sans taille compte 1, un lot abandonné ne compte plus). `modifierObjet` refuse une valeur plus basse (`validation('dureeTrimestres', 'inferieure_aux_lots')`). L'excédent est le **reste à découper** (`reste = taille - minimum`), à combler par des lots complémentaires. Sans lot, l'initiative garde sa propre taille (lot implicite).
- **Changement de lots** : `tailleApresChangementDeLots` ne descend jamais sous la somme ; si la somme grandit, la taille devient `max(taille, somme)` ; si elle diminue, le reste est conservé. Le premier lot reprend la taille de l'initiative quand aucune durée n'est précisée.
- **Date de démarrage partagée** : `dateSouhaitee` sert de date de démarrage unique, lue par l'onglet Planning, les scénarios, la planification et la roadmap. La changer décale les placements des scénarios où les placements sont modifiables (brouillon, soumis) ; un scénario élu n'est pas touché.
- **Répercussion** : à chaque changement de lots ou de taille implicite, les lots à placer se suivent à partir du plus ancien placement (`recaleInitiative`). `placerLot` refuse une durée inférieure au chiffrage (`inferieure_au_chiffrage`).
- **Où l'on agit** : l'onglet Planning de l'initiative (déplacer, allonger, découper) et la planification (déplacer ; étirer règle la taille de l'initiative, bornée par le minimum). La roadmap est en lecture seule et montre le reste en hachuré.
- **Lecture** : `LotsInitiative` expose `demarrage`, `dureeTrimestres`, `minimum`, `reste` (le nom évite toute collision avec le champ `taille` de l'extension Capacité).
- **Limites connues** : pas d'alerte d'écart entre un placement manuel d'un seul lot et le déroulé de l'initiative ; un scénario élu n'est pas décalé par un changement de départ.
