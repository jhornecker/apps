# ADR projet : taille en trimestres d'une initiative et d'un lot

**Statut** : accepté (1er décembre 2026)

## Contexte

La durée en trimestres n'existait que dans le placement d'un lot dans un scénario (`{ lot, debut, duree }`). L'initiative et le lot ne portaient aucune taille propre : tout lot posé au bac ou « depuis les dates souhaitées » valait un trimestre, et la taille détaillée (`taille`, `chargeJh`) appartient à l'extension Capacité, absente du cœur.

## Décision

- `dureeTrimestres` (entier de 1 à 40, nul par défaut) est ajouté à l'**initiative** et au **lot** (cœur, sans extension). Modifiable (liste blanche `initiative` ; commandes `ajouterLot` et `modifierLot`).
- Durée proposée d'un lot : sa taille, sinon celle de son initiative, sinon 1 (`DUREE_PAR_DEFAUT`). Elle sert à la création d'un scénario « depuis les dates souhaitées » et à la largeur des cartes du bac de planification.
- C'est une **proposition** : le placement garde sa propre durée, que l'architecte règle librement. Rien ne bloque une saisie.
- Fichiers existants : champ absent lu comme nul ; aucune étape de migration.

## Conséquences

- Les seeds sont régénérés (`duree_trimestres: null`).
- L'extension Capacité garde sa taille macro (XS à XL) : les deux notions coexistent.
