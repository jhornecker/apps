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
| Seuils | Au **trimestre** : 1 trimestre au-dessus de l'enveloppe → **allonger** ; 3 trimestres ou plus → **staffer ou supprimer** ; entre les deux (2) → à arbitrer |
| Arbitrage | **Manuel**, en modifiant la roadmap (brouillon UX-E02). La vue est une **aide à la décision**, elle ne modifie rien |
| Granularité | **Le trimestre**, comme aujourd'hui : on ne touche pas au modèle de placement (décision du porteur, 3 décembre 2026) ; le passage au mois est envisagé plus tard |
| Extension | Le budget est une **extension** (`budget`), comme la Capacité ; son caractère bloquant ou non sera tranché plus tard. Extension inactive : aucune trace à l'écran |
| Visibilité | **Tout le monde voit tout** aujourd'hui ; demain la lecture sera restreinte (permission `lireBudget`, prévue dès maintenant) |
| Non alloué | **Rien** : pas de ligne « non alloué » entre enveloppe globale et enveloppes de portefeuille, les équipes s'arrangeront |
| Bouton Budget | **Supprimé** : les montants sont toujours affichés (extension active) ; seul un bouton **Capacité** bascule vers la vue capacitaire |

## Modèle retenu

- **Capex** d'une initiative = son `build` (`valeur.cout`), réparti **linéairement** sur sa période. **Opex** = son `runAnnuel`, compté à partir du trimestre qui suit la fin de l'initiative, au prorata sur l'exercice. **Revex** = montant global par exercice.
- **Coût moyen du j·h** : paramètre de portefeuille (700 €/j·h (coût journalier d'une squad, F06) dans les maquettes), qui sert à valoriser la charge d'un lot (charge × coût moyen) et d'estimation quand le build n'est pas saisi. La somme des lots d'une initiative égale son build.
- **Enveloppe** : par exercice, `capex` et `opex` par portefeuille, plus `capex`, `opex` et `revex` globaux. Dépassement = planifié − enveloppe, ligne par ligne (un dépassement de capex ne se compense pas avec une marge d'opex).
- **Capacité** : besoin trimestriel d'un portefeuille = Σ charge ÷ durée en trimestres ÷ jours productifs d'un développeur par trimestre (55 j × focalisation 0,8 = 44 j). Capacité = nombre de développeurs des squads de l'enveloppe du portefeuille (extension Capacité, L5-E01).
- Tous les calculs au **trimestre**, comme les placements actuels.
- Pas de nouveau type d'objet : paramétrage (`parametrage/portefeuilles.yaml` et un fichier d'exercice et d'enveloppes), champs facultatifs omis du fichier tant qu'ils sont vides, aucune migration.

| Feature | Titre | État |
| --- | --- | --- |
| UX-E03-F01 | Exercice fiscal et enveloppes (paramétrage) | à faire |
| UX-E03-F02 | Coûts d'initiative et de lot (capex, opex, bulles, tableaux j·h et coût) | à faire |
| UX-E03-F03 | Budget de portefeuille et de roadmap : bandeau, agrégats, dépassements | à faire |
| UX-E03-F04 | Vue capacitaire graphique de la roadmap (bouton « Capacité ») | à faire |
| UX-E03-F05 | Budget et capacité calculés sur le brouillon | fait (à relire) |
| UX-E03-F06 | Chiffrage en développeurs par trimestre des initiatives et des lots (coût = dev × 1,8 × jours × coût journalier) | fait (à relire) |
| UX-E03-F07 | Brouillon identique à la roadmap : base figée au clic, mêmes options, onglets capacitaires | fait (à relire) |
| UX-E03-F08 | Tableau des initiatives : priorité modifiable, charge, budget, démarrage décidé, tri et sélection multiple | à faire |

Ordre : F01 → F02 → F03, avec F04 en parallèle de F02 et F03 une fois F01 fait → F05.

## Hors périmètre

- Affectation de squads ou de personnes à une initiative ; prêts de squads entre portefeuilles (exception, déjà modélisée par `prete_par`, non affichée ici).
- Suivi du réalisé (consommé, facturé) : le budget montré est un planifié.
- Compétences rares (data, sécurité) : pas de dimension « compétence » dans la capacité.
- Multi-devises (devise unique par référentiel).

## Questions ouvertes

- **Entre 1 et 3 trimestres** : le verdict est « à arbitrer » ; l'arbitrage est manuel. Les seuils (1 et 3 trimestres) sont paramétrables.
- **Extension `budget` bloquante ou non** : à décider plus tard (le mécanisme `CADRE_EXTENSIONS` s'applique tel quel).
- **Restriction de lecture** : quels rôles verront les montants demain ? La permission `lireBudget` est prévue, accordée à tous aujourd'hui.
- **Build partiellement activé** (part du build passée en opex) : non couvert ; un champ « part capex » si le besoin apparaît.
- **Passage au mois** : reporté (non touché pour l'instant) ; la vue capacitaire pourra s'affiner au mois plus tard.
