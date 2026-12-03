# UX-E03 · Budget et capacité de la roadmap

Rendre le budget visible et pilotable partout où l'on regarde la roadmap : coût de chaque initiative, agrégat par portefeuille, bandeau récapitulatif, enveloppes par exercice fiscal, et une vue capacitaire graphique qui aide à décider (allonger, staffer, supprimer). Le budget était un angle mort : il existait comme donnée (`valeur.cout`) mais n'était affiché nulle part.

**Périmètre** : Cœur (domaine, application, API, front)  
**Branche** : `epic/UX-E03-budget-et-capacite` (dérivée de `epic/UX-E02-roadmap-brouillon`, qui porte les maquettes)  
**Maquettes** : `docs/maquettes/refonte/20_budget_initiative`, `21_budget_roadmap`, `22_budget_portefeuille`, `24_capacite_roadmap` (HTML + PNG, figées le 3 décembre 2026). `23_budget_squads` est **remplacée** par la vue 24 (première version, dimensionnée par trimestre) et n'est pas retenue.  
**État** : à faire, en attente de validation par le porteur  
**Décision de méthode** : pas d'ADR projet à ce stade (décision du porteur, 3 décembre 2026) ; les ajouts de modèle sont décrits dans chaque feature. À régulariser avant la mise en production. Une maquette validée précède tout développement d'écran.

## Décisions de cadrage (porteur, 3 décembre 2026)

| Sujet | Décision |
| --- | --- |
| Pilotage | **Enveloppe globale ou par portefeuille**, au choix de l'organisation |
| Découpage de l'enveloppe | **Trois lignes séparées** : capex (build), opex (run), revex (coût de structure) |
| Revex | **Estimé globalement**, jamais réparti par portefeuille ni par initiative ; change peu au cours de l'année |
| Exercice | **Exercice fiscal paramétrable**, janvier à décembre par défaut |
| Affichage du coût | En **k€ ou M€ avec une virgule** (« 420 k€ », « 1,3 M€ ») sur chaque initiative et dans chaque bulle de planning, portefeuille et roadmap |
| Agrégats | Coût agrégé pour chaque portefeuille ; **bandeau principal** qui récapitule le budget au-dessus |
| Tableaux | Charge (j·h) **et** coût dans tous les tableaux |
| Capacité | Une **capacité globale projetée**, jamais une affectation de squads par initiative |
| Mélange | **Pas de mélange entre portefeuilles** (une personne de la finance n'est pas affectable au digital) ; enveloppe de squads par portefeuille |
| Squads | 3 à 5 développeurs par squad (6 dev = 2 squads de 3) ; engagement 12 mois minimum : on dimensionne sur la charge soutenue, jamais sur un pic de quelques mois |
| Lecture capacitaire | Volume mensuel global par portefeuille et ce qui dépasse, **sans code couleur par initiative** |
| Seuils | 1 mois au-dessus : **allonger** ; 9 mois ou plus : **staffer ou supprimer** ; entre les deux : à arbitrer |
| Arbitrage | **Manuel**, en modifiant la roadmap (brouillon UX-E02). La vue est une **aide à la décision**, elle ne modifie rien |
| Granularité | **Le mois** : les placements passent du trimestre au mois (F01) ; l'affichage de la roadmap reste trimestriel par défaut |
| Extension | Le budget est une **extension** (`budget`), comme la Capacité ; son caractère bloquant ou non sera tranché plus tard. Extension inactive : aucune trace à l'écran |
| Visibilité | **Tout le monde voit tout** aujourd'hui ; demain la lecture sera restreinte (permission `lireBudget`, prévue dès maintenant) |
| Non alloué | **Rien** : pas de ligne « non alloué » entre enveloppe globale et enveloppes de portefeuille, les équipes s'arrangeront |
| Bouton Budget | **Supprimé** : les montants sont toujours affichés (extension active) ; seul un bouton **Capacité** bascule vers la vue capacitaire |

## Modèle retenu

- **Capex** d'une initiative = son `build` (`valeur.cout`), réparti **linéairement** sur sa période. **Opex** = son `runAnnuel`, compté à partir du mois qui suit la fin de l'initiative, au prorata sur l'exercice. **Revex** = montant global par exercice.
- **Coût moyen du j·h** : paramètre de portefeuille (300 €/j·h dans les maquettes), qui sert à valoriser la charge d'un lot (charge × coût moyen) et d'estimation quand le build n'est pas saisi. La somme des lots d'une initiative égale son build.
- **Enveloppe** : par exercice, `capex` et `opex` par portefeuille, plus `capex`, `opex` et `revex` globaux. Dépassement = planifié − enveloppe, ligne par ligne (un dépassement de capex ne se compense pas avec une marge d'opex).
- **Capacité** : besoin mensuel d'un portefeuille = Σ charge ÷ durée en mois ÷ jours productifs d'un développeur par mois (55 j par trimestre × focalisation 0,8 ÷ 3). Capacité = nombre de développeurs des squads de l'enveloppe du portefeuille (extension Capacité, L5-E01).
- Tous les calculs au **mois** ; l'affichage budget reste trimestriel, la vue capacitaire est mensuelle.
- Pas de nouveau type d'objet : paramétrage (`parametrage/portefeuilles.yaml` et un fichier d'exercice et d'enveloppes), champs facultatifs omis du fichier tant qu'ils sont vides, aucune migration.

| Feature | Titre | État |
| --- | --- | --- |
| UX-E03-F01 | Planification au mois (placements, migration, grille) | à faire |
| UX-E03-F02 | Exercice fiscal et enveloppes (paramétrage) | à faire |
| UX-E03-F03 | Coûts d'initiative et de lot (capex, opex, bulles, tableaux j·h et coût) | à faire |
| UX-E03-F04 | Budget de portefeuille et de roadmap : bandeau, agrégats, dépassements | à faire |
| UX-E03-F05 | Vue capacitaire graphique de la roadmap (bouton « Capacité ») | à faire |
| UX-E03-F06 | Budget et capacité calculés sur le brouillon | à faire |

Ordre : F01 (mois) → F02 → F03 → F04, avec F05 en parallèle de F03 et F04 une fois F02 fait → F06.

## Hors périmètre

- Affectation de squads ou de personnes à une initiative ; prêts de squads entre portefeuilles (exception, déjà modélisée par `prete_par`, non affichée ici).
- Suivi du réalisé (consommé, facturé) : le budget montré est un planifié.
- Compétences rares (data, sécurité) : pas de dimension « compétence » dans la capacité.
- Multi-devises (devise unique par référentiel).

## Questions ouvertes

- **Entre 1 et 9 mois** : le verdict est « à arbitrer » ; l'arbitrage est manuel. Les seuils (1 et 9 mois) sont paramétrables.
- **Extension `budget` bloquante ou non** : à décider plus tard (le mécanisme `CADRE_EXTENSIONS` s'applique tel quel).
- **Restriction de lecture** : quels rôles verront les montants demain ? La permission `lireBudget` est prévue, accordée à tous aujourd'hui.
- **Build partiellement activé** (part du build passée en opex) : non couvert ; un champ « part capex » si le besoin apparaît.
- **Migration au mois** : à valider sur un référentiel réel avant la fin de l'epic ; hors périmètre si des exports pptx figés dépendent de la durée en trimestres.
