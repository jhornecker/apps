# Transverses dans le budget (note de conception courte, 19 déc.)

Décision du porteur (19 déc.) : le budget d'une initiative = l'ensemble (lignes + accompagnement de l'externe + coût des ressources transverses, architecture comprise), partout : tuiles, demandé, alloué, arbitrage, « Je dépasse ». Une case par initiative dit si les transverses sont déjà inclus dans le coût saisi ou viennent en plus.

## Modèle
- `Initiative.transversesEnPlus: boolean` (défaut `false` = déjà inclus : aucun chiffre ne bouge pour l'existant).
- Supplément = Σ des % des fonctions transverses actives (surcharge `transversesPct` sinon % de l'exercice) × (Σ sous-enveloppes saisies + accompagnement). Pas de composition en cascade. Interne, capex (comme l'accompagnement).
- RG-BUD-14 amendée : la charge en j/h reste calculée sur le coût total accompagnement compris ; quand la case est cochée, le coût total contient en plus le supplément en euros, et la charge est calculée sur la même base (sans le supplément, pour ne pas compter deux fois).

## Moteur (budget-montants.ts)
- Un seul point d'entrée : `supplementTransverses(i, ctx)`; `coutTotalDemande`, `composition`, `ratiosComposition`, `compositionAllouee`, `facteurAlloue` reçoivent un second paramètre `ParamsCout = { accompagnementPct, transversesPct }` à la place du seul taux (≈ 20 appels : revues-effets, revues-volet, couts-initiative, atterrissage-calcul, budget-initiative, charge-initiative, demandes-budgetaires, planifier, commandes budget-initiative / rallonge / revues-decision, roadmap-infobulle).
- `ContexteMontants` fournit déjà `transverses` ; ajouter `paramsCout(ctx, i)`.
- Sans exercice (atterrissage-calcul, demandes-budgetaires : taux 0 aujourd'hui) : supplément 0, à signaler.

## Commande et front
- `modifierInitiative` accepte `transversesEnPlus` (droits de l'écriture budget existants) ; schéma, route, catalogue.
- Onglet Budget : case « Transverses (architecture comprise) en plus du coût saisi », ligne « Transverses » dans le tableau des coûts, « Demandé » et tuiles à jour. « Je dépasse » : base = coût incluant le supplément.

## Découpage
T1 domaine + tests (jeu de chiffres : saisi 400, externe 240, acc. 15 % = 36, transverses 10 % en plus = 43,6 → 479,6) ; T2 application/API/catalogue ; T3 front ; T4 maquette + aperçu.

## Points signalés
Les initiatives existantes restent « déjà inclus » (aucun total ne change tant que la case n'est pas cochée). La part de l'exercice et le phasage suivent le nouveau total demandé.
