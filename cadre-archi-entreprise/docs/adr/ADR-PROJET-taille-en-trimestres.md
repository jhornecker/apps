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

## Avenant (1er décembre 2026) : la taille de l'initiative est la somme de ses lots

- **Règle** : dès qu'une initiative a des lots, `dureeTrimestres` vaut la somme de leurs durées (un lot sans taille compte 1, un lot abandonné ne compte plus). La valeur est **recalculée par les commandes de lot** (ajout, réglage, abandon, suppression) : on ne la saisit plus (`modifierObjet` refuse `dureeTrimestres` avec `derive_des_lots`, et le champ n'est plus annoncé modifiable). Sans lot, l'initiative garde sa propre taille (lot implicite).
- **Premier lot** : il reprend la taille de l'initiative quand aucune durée n'est précisée, pour qu'elle ne change pas tant qu'on n'ajoute pas d'autre lot.
- **Répercussion** : à chaque changement de lots, dans tous les scénarios non archivés où l'initiative est placée, ses lots à placer se suivent à partir de son plus ancien placement, chacun pour sa durée (`recaleInitiative`). Un lot ajouté se place à la suite. Un scénario qui ne place aucun de ses lots n'est pas touché (ils restent au bac). La planification, la roadmap et les clichés lisent ces placements : l'initiative y garde sa durée totale.
- **Dates souhaitées** : « depuis les dates souhaitées » (création de scénario, roadmap non arbitrée) met les lots à la suite à partir de la date souhaitée, au lieu de les poser tous sur le même trimestre.
- **Limites connues** : le recalage ne tourne qu'aux changements de lots, pas à chaque geste dans un scénario ; un placement manuel d'un seul lot (écart, chevauchement) reste possible et n'est pas encore signalé par une alerte d'écart avec le déroulé de l'initiative.
