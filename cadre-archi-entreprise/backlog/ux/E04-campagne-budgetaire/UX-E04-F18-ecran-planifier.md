# UX-E04-F18 · Écran « Planifier » : Roadmap de campagne par portefeuille

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget (Capacitaire : extension Capacité) ; front, requêtes Roadmap par campagne  
**Sources** : RV8, RV11, RV18, RV19, RV20, RV23, RV24, RV25 ; maquette figée `parcours/roadmap.html`  
**Dépend de** : F12, F13, F17 (étapes, sélecteur, bandeau) ; F09 et L6 (vues, `PisteTrimestres`, `BarresEmpilees`, panneau à droite)  
**LLD** : non pour l'écran (maquette figée) ; **LLD court** `docs/lld/UX-E04-F18.md` pour les requêtes Roadmap par campagne (périmètre, en-tête de portefeuille, ETP arrondis)

## Contexte

Les trois vues Roadmap de F09 deviennent l'étape **2 · Planifier**. La vue Simplifiée regroupe les initiatives par portefeuille avec un en-tête de pilotage (RV18) ; les vues Budget et Capacitaire gardent le panneau de détail à droite (RV19, L6) et les tableaux sous le graphe (RV23) ; les ETP s'arrondissent à la demi-unité supérieure (RV24). La Roadmap reste éditable dans toute campagne (RV8).

## Story

En tant qu'architecte, je veux dater les initiatives et voir le budget et la capacité par trimestre et par portefeuille pendant la campagne, pour planifier sans quitter l'arbitrage.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VPL-01 | Étapes, sélecteur de campagne et bandeau de F17 ; trois vues : Simplifiée, Budget, Capacitaire. | RV25 |
| RG-VPL-02 | **Simplifiée** : initiatives regroupées **par portefeuille** ; en-tête de groupe : nom, cadence, nombre d'initiatives, enveloppe, engagé de l'exercice (build des retenues), projeté, atterrissage (et écart). Blocs : plein = retenue, contour = projetée, pointillé = à placer (à son trimestre souhaité) ; libellé « priorité · build », « projetée », « à placer ». Les trimestres de la campagne choisie sont mis en évidence ; une campagne de période ne montre que ses portefeuilles. | RV18, `roadmap.html` |
| RG-VPL-03 | **Édition** : en `✎ Édition`, glisser un bloc vers un autre trimestre change son démarrage ; glisser un « à placer » le date ; au clavier, ← → sur un bloc sélectionné. Dater ne retient pas (RG-RET-04). | RV8, F09 |
| RG-VPL-04 | Clic sur un bloc : la fiche latérale (F20) s'ouvre à droite, sans quitter la Roadmap. | RV11 |
| RG-VPL-05 | **Budget** : barres par trimestre empilées par portefeuille (couleur du portefeuille, légende), ligne de base du trimestre ; **panneau à droite** (sous le graphe en largeur étroite) : montant par portefeuille, total, base du trimestre, écart, initiatives du trimestre cliquables vers leur fiche ; trimestre affiché au départ : le premier de la campagne choisie. **Tableau** portefeuille × trimestre (référence trimestrielle, total) ; en rouge, ce qui dépasse la référence. | RV19, RV23, L6 |
| RG-VPL-06 | **Capacitaire** : même structure en ETP face à la capacité ; panneau : besoin / capacité par portefeuille (dépassement en pastille), total, alerte « surcharge sans compensation dans le portefeuille » ; **tableau** portefeuille × trimestre (rouge au-dessus de la capacité) et **tableau des pools transverses** (part, ETP par trimestre). ETP affichés **arrondis à la demi-unité supérieure en gras, valeur calculée en petit** ; total = somme des arrondis ; le graphe reste en valeur calculée (RG-PER-12). | RV23, RV24 |
| RG-VPL-07 | Horizon : huit trimestres dans l'application (reports de l'exercice suivant compris) ; la maquette s'arrête à l'exercice. | RV23 |
| RG-VPL-08 | Tous les tableaux sont triables (RV20). | RV20 |

## Critères d'acceptation

- [ ] Fidèle à `roadmap.html` ; `PisteTrimestres` gagne les en-têtes de portefeuille ; `BarresEmpilees` et `InfobulleTrimestre` (panneau) réutilisés
- [ ] Requêtes Roadmap paramétrées par campagne ; ETP arrondis et calculés servis par le domaine (F13)
- [ ] Le front ne somme rien ; aucun texte en dur ; glisser-déposer accessible au clavier
- [ ] Playwright : dater un « à placer » par glisser, voir l'atterrissage changer ; ouvrir la fiche depuis le panneau — **non fait en L11** (dette de l'epic, voir EPIC.md)

## Tests

- Composants : en-tête de portefeuille de la piste, cellule ETP (arrondi en gras, calculé en petit, rouge au-dessus de la capacité).
- Application : requêtes sur l'exemple (T1 : Digital 17,5 ETP contre 16 en rouge, avec la convention fictive de la maquette de 60 K€ par ETP et par trimestre).

## Questions ouvertes

1. ~~**Écart avec F09**~~ **Tranché (porteur, 6 décembre 2026 : « si fidèle à la maquette, on valide »)** : la Simplifiée montre retenues (pleines), projetées (contour) et à placer (pointillé, au trimestre souhaité).
2. ~~Périmètre et repère des vues Budget et Capacitaire~~ **Tranché par F13 Q3 et Q6 (6 décembre 2026)** : repère = base du trimestre + reliquats ; retenues en plein, projetées en segment clair dans l'annuelle seulement.
3. ~~Lissage par l'IA~~ **Tranché (porteur, 6 décembre 2026)** : **gardé tel quel** (bouton « Lisser » dans la vue Capacitaire de l'étape Planifier, même dialogue, `appliquerLissageCampagne`) ; les décalages ne portent que sur les initiatives de la campagne choisie.
4. ~~Indicateurs de F09~~ **Tranché (porteur, 6 décembre 2026)** : on garde **pic, moyenne et déjà engagé sur l'exercice suivant**, dans la ligne de texte sous le graphe des vues Budget (K€) et Capacitaire (ETP) ; coût du pic et tendance sortent. Maquette corrigée.
