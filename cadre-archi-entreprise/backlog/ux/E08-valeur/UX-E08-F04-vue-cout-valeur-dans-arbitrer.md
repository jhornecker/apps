# UX-E08-F04 · Vue « Coût × valeur » dans l'étape Arbitrer

**Epic** : UX-E08 · Valeur  
**Périmètre** : application (requête de la vue), API, front (interrupteur et nuage de points dans l'étape Arbitrer)  
**Sources** : décision V5 ; EPIC Q4 (forme et quadrants tranchés par le porteur le 6 décembre 2026) ; maquettes `docs/maquettes/valeur/index.html` écran 3 (validé) et `docs/maquettes/valeur/arbitrer.html` écran 4 (interrupteur dans l'étape Arbitrer, à montrer au porteur)  
**Dépend de** : F01 (valeur) ; UX-E04-L10 (étape Arbitrer, `GrilleCampagne`, fiche latérale) et L11 (`EnteteCampagne`, `EtapeArbitrer`)  
**LLD** : court, `docs/lld/UX-E08-F04.md` (requête et sortie zod de la vue) ; écran : maquette

## Contexte

L'étape « 1 · Arbitrer » de la campagne (UX-E04-F17) montre la grille d'une campagne (`GrilleCampagne`, composant à part entière, prévu pour recevoir « Coût × valeur »). Le porteur veut lire la valeur **à côté du coût pour arbitrer** (V5), dans cette étape (EPIC Q4) : un interrupteur « Grille / Coût × valeur » au-dessus de la vue ; mêmes campagne, filtres et fiche latérale.

## Story

En tant que décideur en comité d'arbitrage, je veux voir les initiatives de la campagne placées par coût et par valeur, repérer les quick wins et celles à questionner, et ouvrir la fiche d'une initiative d'un clic.

## Règles de gestion et d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-CXV-01 | **Interrupteur « Grille / Coût × valeur »** (`InterrupteurChoix`) en haut de l'étape Arbitrer, sous le bandeau de la campagne et les initiatives sans budget, au-dessus de la vue. Grille par défaut. Le choix est dans l'URL (défaut proposé : `?presentation=cout_valeur`, absent = grille ; `vue=grille` ne change pas, l'étape reste Arbitrer). | EPIC Q4, maquette écran 4 |
| RG-CXV-02 | **Même cadre** : en-tête, étapes, sélecteur de campagne, bandeau, bascule Lecture / Édition et fiche latérale restent ceux de la page (`pages/arbitrage.vue`) ; changer de campagne garde la vue choisie. | EPIC Q4 |
| RG-CXV-03 | **Initiatives affichées** : celles de la grille de la campagne choisie (même périmètre : portefeuilles de la campagne, mêmes groupes), sans les initiatives sans budget (déjà signalées au-dessus). | EPIC Q4 |
| RG-CXV-04 | **Filtre portefeuille** de la vue : « Tous » puis chaque portefeuille de la campagne (segments, maquette écran 3) ; il borne les points, la médiane et le tableau. Défaut proposé : propre à la vue et gardé dans l'URL (la grille n'a pas de filtre portefeuille depuis L11) ; l'affichage « Classique / Par portefeuille » de la grille ne s'y applique pas. | EPIC Q4 (« mêmes filtres »), défaut |
| RG-CXV-05 | **Axes** : abscisse = **coût total** de l'initiative en k€ (coût total alloué, sinon demandé, comme l'onglet Détail de la fiche) ; ordonnée = **valeur** sur 5 (F01 RG-VAL-04), graduée de 1 à 5. | maquette écran 3 |
| RG-CXV-06 | **Quadrants**, coupures en pointillé : valeur **≥ 3** = forte ; coût **≤ coût médian des initiatives placées affichées** = bas. **Quick wins** (forte, bas, zone teintée), **Projets majeurs** (forte, haut), **Petits gains** (faible, bas), **À questionner** (faible, haut). Chaque nom de quadrant porte son effectif ; la médiane est écrite (« coût médian 900 k€ ») et suit le filtre. | porteur, EPIC Q4 |
| RG-CXV-07 | **Médiane** : défaut proposé, à confirmer : médiane basse (pour un nombre pair, la plus petite des deux valeurs du milieu, comme la maquette) : c'est toujours le coût d'une initiative affichée. | maquette écran 3 |
| RG-CXV-08 | **Plein ou creux** : un point est **plein** quand l'initiative compte dans la campagne (`dedans` de la grille : retenue ou engagée avant ; dans l'annuelle, retenue ou projetée, comme « Retenu + projeté » du bandeau) ; **creux** sinon. Teinte et forme par portefeuille (`teintePortefeuille` ; forme par rang : rond, carré, triangle, losange…). Légende : portefeuilles, puis « plein : retenue · creux : non retenue ». | porteur, EPIC Q4 |
| RG-CXV-09 | **Clic** (ou Entrée) sur un point : ouvre la **fiche latérale** de l'initiative (`useFicheArbitrage`, onglet Arbitrer). Survol et focus : infobulle (`Infobulle`) « ID · titre », quadrant, portefeuille · coût, valeur et ses quatre notes, retenue ou non. | porteur, EPIC Q4 |
| RG-CXV-10 | **Non placées** : une initiative sans aucune note de valeur n'a pas de point ; elle est listée sous le graphique (« Non placées (aucune note) : … », chaque ID ouvre la fiche). | maquette écran 3 |
| RG-CXV-11 | **Calculs au serveur** : valeur, médiane, quadrant de chaque initiative et effectifs sont rendus par la requête ; le front ne fait que la géométrie (coordonnées, place des étiquettes). | `front-nuxt.md` |
| RG-CXV-12 | **Accessibilité** : SVG décrit (`role="img"`, titre), points focalisables avec un libellé complet, **tableau équivalent** dépliable (initiative, portefeuille, coût, valeur, quadrant, notes, retenue). | maquette écran 3, `front-nuxt.md` |
| RG-CXV-13 | **Lecture seule** : la vue ne modifie rien ; en Édition, on retient ou non depuis la fiche latérale (ses cases) et le point passe de creux à plein après la relecture. | défaut proposé |
| RG-CXV-14 | **Fiche latérale, onglet Détail** : une ligne « Valeur 3,5 / 5 (4 notes sur 4) » sous les montants. | une ligne, défaut proposé |

## Critères d'acceptation

- [ ] Requête `lireCoutValeurCampagne(campagne, portefeuille?)` et route `GET /budget/campagnes/:id/cout-valeur` : points (`initiative`, `titre`, `portefeuille`, `cout`, `valeur`, `notes`, `dedans`, `quadrant`), `nonPlacees`, `medianeCout`, `seuilValeur` (3), `effectifs` par quadrant ; sortie zod (`satisfies z.ZodType`) ; mêmes rôles que la grille
- [ ] Fonctions pures du domaine : `medianeBasse`, `quadrantCoutValeur(valeur, cout, mediane)` ; périmètre partagé avec `grilleCampagne` (une seule fonction de sélection)
- [ ] `EtapeArbitrer` monte l'interrupteur et `GrilleCampagne` ou `CoutValeurCampagne` ; `GrilleCampagne` n'est pas modifiée au-delà de son montage
- [ ] Fidèle à l'écran 4 de `docs/maquettes/valeur/arbitrer.html` ; quatre thèmes (variables `--cout-valeur-*` définies partout, contrastes vérifiés) ; 390 px : graphique dans un conteneur défilant
- [ ] Aucun texte en dur (`locales/fr/valeur.json`) ; aucun composant au-delà de 250 lignes
- [ ] Playwright : basculer sur Coût × valeur, filtrer un portefeuille et voir la médiane changer, cliquer un point et voir la fiche s'ouvrir ; recharger l'URL et retrouver la vue

## Critères Étant donné / Quand / Alors

Données fictives.

- Étant donné cinq initiatives placées de coûts 210, 400, 520, 1 400 et 3 100 k€, alors la médiane vaut 520 k€.
- Étant donné une initiative de valeur 3,0 et de coût égal à la médiane, alors elle est « Quick wins ».
- Étant donné une initiative de valeur 2,8 et de coût 3 100 k€, alors elle est « À questionner ».
- Étant donné une initiative sans note, alors elle est listée en « Non placées » et n'a pas de point.
- Étant donné le filtre « Data », alors seuls les points Data restent et la médiane se recalcule sur eux.

## Fichiers touchés

`packages/domaine/src/budget-cout-valeur.ts` (nouveau), `packages/domaine/src/index.ts`, `packages/application/src/requetes/cout-valeur-campagne.ts` (nouveau), `packages/application/src/requetes/grille-campagne.ts` (périmètre partagé), `packages/application/src/securite/permissions.ts`, `packages/application/src/composition.ts`, `packages/api/src/routes.ts`, `packages/api/src/sorties-budget.ts`, `packages/front/components/budget/campagne/EtapeArbitrer.vue`, `packages/front/components/budget/campagne/CoutValeurCampagne.vue`, `CoutValeurSvg.vue`, `CoutValeurTableau.vue` (nouveaux), `packages/front/utils/cout-valeur.ts` (géométrie), `packages/front/utils/grille-campagne.ts` (critère `presentation`), `packages/front/pages/arbitrage.vue` (URL), `packages/front/components/budget/fiche/OngletDetail.vue` (RG-CXV-14), `packages/front/assets/themes/*.css`, `packages/front/locales/fr/valeur.json`, `docs/conventions/front-nuxt.md`, `docs/conventions/typage.md` (sortie).

## Tests

- Domaine : médiane basse (pair, impair, un seul point, aucun) ; quadrants aux bornes (valeur 3, coût = médiane) ; non placées.
- Application (adaptateurs en mémoire) : même périmètre que la grille ; filtre portefeuille ; `dedans` en campagne de période et dans l'annuelle ; refus hors rôle ; campagne inconnue.
- Front : géométrie (`cout-valeur.test.ts`), contrastes (`contraste-grille.test.ts` étendu), composant (plein et creux, clic qui émet `ouvrir`, tableau équivalent).
- Playwright : parcours ci-dessus ; capture comparée à l'écran 4.

## Questions

1. ~~Où placer la vue~~ **Tranché (porteur, EPIC Q4)** : dans l'étape Arbitrer, derrière l'interrupteur.
2. ~~Quadrants et seuils~~ **Tranché (porteur, EPIC Q4)** : quatre quadrants nommés ; valeur 3 sur 5, coût médian des initiatives affichées.
3. **Coût en abscisse** : défaut proposé, à confirmer : le coût total de l'initiative (la valeur porte sur toute l'initiative), pas le build de l'exercice ni la part de la période que pèse la grille.
4. **Colonne « Valeur » dans la grille** (proposition initiale de l'EPIC Q4, maquette écran 3) : défaut proposé, à confirmer : non, la vue Coût × valeur et l'onglet Détail de la fiche suffisent ; la grille garde ses colonnes.
5. **Mix d'investissement** : plus tard, hors epic (EPIC Q5).
