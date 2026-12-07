# UX-E12-F03 · Écran : Roadmap en lecture seule

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : application, API, rendu pptx, front  
**Sources** : décisions D5, D6 ; réponses R1, R4, R8 ; questions Q2, Q6, Q7, Q8, Q17 ; maquette validée le 7 décembre 2026, `docs/maquettes/parcours-portefeuille/index.html`, écrans 2, 3, 3b, 3c et 5  
**Dépend de** : F01, F02  
**LLD** : court, `docs/lld/UX-E12-F03.md` (requête, sortie zod, export)

## Contexte

`/roadmap` (`front/pages/roadmap.vue`, 542 lignes) choisit un scénario par portefeuille, affiche les vues simplifiée, dépendances et capacitaire (squads en jours-homme), prend des clichés et exporte. Elle devient la **photo en lecture seule** du travail fait en amont (campagne et fiches).

## Story

En tant que tout rôle, je veux consulter la roadmap qui résulte des arbitrages et des lots datés, en simple ou en détail, sans pouvoir la modifier ici.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-RMP-01 | **Aucun geste d'écriture** sur la page : ni placement, ni cliché, ni élection, ni choix de scénario. Chaque ligne mène à la fiche de l'initiative (où l'on modifie). Un lien « Modifier dans la campagne » mène à l'Arbitrage si Budget est actif. | D6 |
| RG-RMP-02 | Interrupteur **Simple / Détaillée / Dépendances / Capacitaire** (`InterrupteurChoix`), choix dans l'URL (`?vue=`). | R1 |
| RG-RMP-03 | **Simple** : une barre par initiative, de son démarrage sur sa durée, groupée par portefeuille ; retenues en plein, projetées en hachuré ; badge sur une dépendance non tenue. | D6, Q7 |
| RG-RMP-04 | **Détaillée** : sous chaque initiative, ses lots à leur trimestre effectif (F02 RG-LOT-02), avec l'équipe quand elle est saisie ; un lot « à la suite » est marqué ; l'alerte `lot_avant_demarrage` se voit. | D6 |
| RG-RMP-05 | **Dépendances** (métro) : la vue existante, en lecture seule, nourrie par les dates de F02. | R1 |
| RG-RMP-06 | **Capacitaire** : les **ETP de Planifier** pour la campagne annuelle de l'exercice affiché, **sans nouveau calcul** (même lecture que `budget/exercices/:id/roadmap-capacitaire`, `CampagneCapacitaire.vue:32`) ; dessous, un tableau du **nombre de lots par équipe et par trimestre**, sans charge. Sans Budget ou sans extension Capacité : le tableau seul. | R8, Q17 |
| RG-RMP-07 | **Avec Budget** : les initiatives retenues et projetées de l'exercice, rangées par portefeuille ; case « afficher les non retenues ». | Q6 (par défaut, à confirmer) |
| RG-RMP-08 | **Sans Budget** : les initiatives rangées **par priorité** (P1 à P4), puis par démarrage ; la priorité vient de la fiche. | D6, Q13 |
| RG-RMP-09 | Sous la piste, la liste **« À dater »** : les initiatives sans démarrage (avec leur date souhaitée si elle existe). | Q2 |
| RG-RMP-10 | **Export pptx** : vision Simple seulement (`exporterRoadmap`, service `rendu/roadmap.py`), sur les mêmes lignes que l'écran. | R4 |
| RG-RMP-11 | Le front ne calcule rien : lignes, positions, alertes et compteurs viennent du serveur. | `front-nuxt.md` |

## Critères d'acceptation

- [ ] Fidèle aux écrans 2, 3, 3b, 3c et 5 de la maquette (sans les encadrés « Ce qui change »).
- [x] Aucun bouton d'écriture, pour aucun rôle (test de composant).
- [ ] La même initiative montre la même date dans la grille de la campagne et sur la Roadmap.
- [ ] Sans Budget : ordre par priorité, aucune trace de l'extension. Sans Capacité : Capacitaire réduit au tableau des équipes.
- [ ] Export pptx de la vision simple : pytest qui vérifie les titres et le nombre de barres.
- [ ] 390 px sans défilement horizontal de la page (la piste défile dans son conteneur) ; tableau équivalent pour chaque graphique.

## Fichiers touchés (indicatif)

`packages/application/src/requetes/roadmap-vues.ts`, `exporter-roadmap.ts` ; `packages/front/pages/roadmap.vue` (allégée, sous 250 lignes par composant), `components/roadmap/` ; `services/rendu-python/rendu/roadmap.py` ; `locales/fr/roadmap.json`.
