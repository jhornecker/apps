# UX-E04-F06 · Étaler et réduire

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget ; domaine, application, API, front  
**Spec** : § 4.3, § 4.4 ; décision du porteur : appliqué au total et aux sous-enveloppes au prorata  
**Dépend de** : F02, F03  
**Maquette** : `img/reduction-cout-global.png` (la mention « brouillon unique » est périmée : écriture directe)

![Réduction du coût global](img/reduction-cout-global.png)

## Story

En tant qu'architecte, je veux distinguer étaler (décaler une part sur l'exercice suivant) et réduire (couper le périmètre), pour que l'arbitrage soit explicite et tracé.

## Critères d'acceptation

### Étaler (Build ✎, le seul montant modifiable dans la grille)
- [ ] Baisser le build de l'exercice **étale** : le coût total ne bouge pas, la différence part en **report N+1**, le rythme baisse, la durée s'allonge (« 4 → 5 T · étalé »)
- [ ] Impossible de financer dans l'exercice plus que le rythme nominal (plafond affiché « nominal 730 K€ »)
- [ ] **Durée modifiée à la main** = change le rythme, sans report (annule l'étalement)
- [ ] La Roadmap montre le bloc allongé ; la capacité de l'exercice baisse d'autant

### Réduire (✎ sur le coût total, onglet Réduire de la fiche)
- [ ] Saisie du nouveau coût total, **impact affiché avant d'acter** (coût total, report, build, durée)
- [ ] Imputée **d'abord sur le report N+1**, puis seulement sur le build de l'exercice si elle dépasse le report
- [ ] **Motif obligatoire** ; une hausse n'est pas une réduction (refus : nouvelle demande)
- [ ] Dans la grille, la coupe reste visible : coût total barré + pastille « −200 K€ · −20 % »

### Commun
- [ ] Étaler et réduire s'appliquent **au coût total et à chaque sous-enveloppe, au prorata** de leur montant (arrondi à l'euro, reliquat d'arrondi sur la plus grosse) ; les projets réaffinent ensuite leurs sous-enveloppes
- [ ] Chaque geste est tracé dans l'historique de l'initiative (F03) ; en mode édition seulement
- [ ] Fonctions pures dans le domaine, testées sur les exemples de la spec

## Critères Étant donné / Quand / Alors

- Étant donné INI-009 (730 K€, 4 T, nominal 730 K€ sur l'exercice), quand je saisis 584 K€, alors le report vaut 146 K€, la durée 5 T et le coût total reste 730 K€.
- Étant donné INI-021 (1 000 K€, build 750, report 250), quand je réduis à 800 K€, alors le report passe à 50 K€ et le build reste 750 K€.
- Étant donné une réduction à 700 K€ sur la même initiative, alors le report passe à 0 et le build à 700 K€.
- Étant donné deux sous-enveloppes 600 interne / 400 externe et une réduction de 1 000 à 800, alors elles passent à 480 / 320.
