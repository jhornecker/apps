# UX-E03-F03 · Budget de portefeuille et de roadmap

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, API, front)  
**Dépend de** : UX-E03-F01, UX-E03-F02  
**Maquettes** : `docs/maquettes/refonte/21_budget_roadmap.png`, `22_budget_portefeuille.png`

## Copies d'écran

![Budget de la roadmap](img/21_budget_roadmap.png)

![Budget d'un portefeuille](img/22_budget_portefeuille.png)

## Story

En tant qu'architecte ou décideur, je veux le budget agrégé par portefeuille et pour toute la roadmap, comparé aux enveloppes, pour repérer d'un coup d'œil les dépassements.

## Critères d'acceptation

- [ ] **Bandeau récapitulatif** (en haut de la roadmap et du portefeuille) : capex, opex, revex, total de l'exercice, charge, avec enveloppe et pourcentage consommé ; sélecteur d'exercice
- [ ] **En-tête de chaque portefeuille** dans la roadmap : capex / enveloppe (avec dépassement en rouge), opex / enveloppe, run annuel, charge
- [ ] **Lignes sous le planning** : capex par trimestre, opex par trimestre, revex par trimestre
- [ ] **Page portefeuille** : trois cartes (capex, opex, revex « non réparti ») avec jauge et dépassement ; tableau des initiatives avec charge, capex, run annuel, opex de l'exercice et coût sur 3 ans, total
- [ ] Le dépassement se calcule **ligne par ligne** (capex, opex) ; une marge d'opex ne compense pas un dépassement de capex
- [ ] **Pas de bouton « Budget »** : les montants s'affichent en permanence sur la roadmap dès que l'extension `budget` est active ; sans l'extension, aucune trace à l'écran
- [ ] Les squads de l'enveloppe du portefeuille sont rappelées dans son en-tête (« Squads 4 · 16 dev ») ; le détail du besoin est dans la vue Capacité (F04)
- [ ] Rien d'affiché si aucune enveloppe n'est saisie (hors coûts de l'initiative)
- [ ] Calcul dans le domaine, un seul point d'entrée `lireBudget` (requête) ; lecture via la permission `lireBudget` (tous les rôles aujourd'hui)

## Critères Étant donné / Quand / Alors

- Étant donné Digital avec 1,13 M€ de capex planifié sur FY27 et 1,0 M€ d'enveloppe, alors le portefeuille affiche « +132 k€ » en rouge et la jauge est à 113 %.
- Étant donné un portefeuille sans enveloppe, alors aucun dépassement ni jauge n'est affiché pour lui.
- Étant donné une initiative à cheval sur deux exercices, alors son capex se répartit sur les deux au prorata des trimestres.
