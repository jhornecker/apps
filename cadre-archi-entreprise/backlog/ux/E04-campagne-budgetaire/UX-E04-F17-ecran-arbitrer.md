# UX-E04-F17 · Écran « Arbitrer » : étapes, sélecteur de campagne, bandeau, grille de période

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; front, requête de grille par campagne (application, API)  
**Sources** : RV4, RV5, RV8, RV20, RV21 (option B), RV25, RV27 ; maquette figée `parcours/grille.html`, `donnees.js` (`etapesCampagne`, `selecteurCampagne`, `bandeauCampagne`, tri)  
**Dépend de** : F12, F13 ; F05 (grille), F08 (cadre commun)  
**LLD** : non pour l'écran (maquette figée) ; **LLD court** `docs/lld/UX-E04-F17.md` pour la requête de grille par campagne (paramètre `campagne`, groupes de RG-RET-08, cumul et flottaison sur la base de période)

## Contexte

La grille d'arbitrage (F05) devient l'étape **1 · Arbitrer** d'une campagne. La bascule Grille / Roadmap et le bouton de clôture sont remplacés par trois étapes (RV25). Une barre choisit la campagne parmi celles en cours ; le bandeau compare la base de la campagne à ce qui y est retenu et montre l'atterrissage. En campagne de période, chaque ligne pèse le build **qui tombe dans la période** (RV27).

## Story

En tant qu'architecte, je veux arbitrer une campagne de période en retenant des initiatives et en voyant tout de suite l'écart à la base et l'atterrissage, et projeter l'année dans l'annuelle, pour arbitrer en séance sans changer d'outil.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VAR-01 | **Étapes** communes aux trois pages de campagne : `1 · Arbitrer` (retenir ou projeter, montants, priorités), `2 · Planifier` (dates, budget par trimestre, capacité), `3 · Clôturer` (bilan, snapshot, décision ; pour l'annuelle tant que des périodes restent ouvertes : « en fin d'exercice », en attente). On va et vient librement. | RV25 |
| RG-VAR-02 | **Sélecteur de campagne** commun : les campagnes **en cours** (code court et portée, « projection » pour l'annuelle). La campagne choisie est dans l'URL. | `selecteurCampagne` |
| RG-VAR-03 | **Bandeau** commun (Arbitrer, Planifier, Clôturer) : base de travail de la campagne (mois, portée, « indicatif », formule si la période ne commence pas au premier trimestre) ou disponible (annuelle) ; retenu sur la période (nombre d'initiatives) ou retenu + projeté ; écart à la base (pastille « autorisé » si dépassement) ou reste à affecter ; atterrissage projeté et écart ; bandeau d'alerte qui explique l'atterrissage et l'écart par portefeuille, ou confirme qu'il est dans le disponible. | RV1, RV28, `bandeauCampagne` |
| RG-VAR-04 | **Sans budget** : au-dessus de la grille, « N initiatives sans budget dans <portée> », chacune avec un lien « chiffrer » qui ouvre sa fiche dans un nouvel onglet. | RV5, RG-RET-10 |
| RG-VAR-05 | **Colonnes** (en-tête sur deux lignes, RV4 : une teinte par groupe, pleine sur la ligne du groupe, pâle sur ses sous-colonnes, filets alignés, texte foncé sur fond clair) : Identité (Retenue ou Projetée, ID, Initiative, Portefeuille, Priorité), Planification (Démarrage), Budget de l'exercice (Build, Cumul). En campagne de période, sous le build d'une retenue : « dont <période> <montant> ». | RV4, `grille.html` |
| RG-VAR-06 | **Groupes de lignes** (servis par le serveur, RG-RET-08 et 09), séparés par une ligne titre avec leur nombre : engagées dans une campagne précédente (pastille de la campagne, pas de case) ; retenues dans la campagne ; **ligne de base** (« Base de travail <période> : x K€ (indicative, on peut dépasser) ») insérée où le cumul la dépasse, sinon en fin de retenues avec le reste ; lignes au-delà marquées ; à arbitrer d'abord ; autres non retenues. En campagne de période et affichage classique, ligne finale « Disponible de l'exercice · atterrissage projeté ». | RV21, RV27 |
| RG-VAR-07 | **Affichages** Classique et Par portefeuille (en-tête de bloc : base ou enveloppe, retenu, écart). | `grille.html` |
| RG-VAR-08 | **Édition** : en `✎ Édition`, retenir (ou projeter), priorité, démarrage et build se modifient dans la ligne (commandes existantes et celles de F12) ; le bandeau et l'atterrissage se recalculent. Hors édition, les champs sont grisés. | RV8, F03 |
| RG-VAR-09 | **Tri** de tous les tableaux (RV20) ; la grille se retrie **côté serveur** et recalcule cumul et ligne de base ; lignes de total et de séparation restent en place. Ordre par défaut : priorité puis démarrage. | RV20, RG-ARB-04 |
| RG-VAR-10 | Clic sur un ID : la fiche latérale (F20) s'ouvre à droite. | RV11 |

## Critères d'acceptation

- [ ] Fidèle à `grille.html` ; composants existants (`Tableau` avec `groupes` et `triExterne`, `BandeauCampagne`, `ChampSaisie`, `PastilleEditable`) étendus plutôt que doublés
- [ ] Étapes, sélecteur et bandeau sont des composants partagés, montés aussi par F18 et F19 ; la barre de vue actuelle (`BarreVue` Grille / Roadmap) est remplacée par les étapes
- [ ] Requête de grille par campagne : groupes, poids de période, cumul, ligne de base, au-delà, sans budget, gestes permis ; le front ne calcule rien
- [ ] Aucun texte en dur ; contrastes de l'en-tête vérifiés (`contraste-grille.test.ts` étendu)
- [ ] Playwright : retenir une initiative dans T1, voir le bandeau et l'atterrissage changer ; trier par build

## Tests

- Application : requête de grille sur l'exemple (T1 : 1 750 retenu, base 1 600, ordre par défaut INI-001, INI-006, INI-012, INI-015, INI-018 ; cumul 600, 1 300, 1 750 : la ligne de base se place avant INI-012, qui passe au-delà) ; annuelle.
- Composants : étapes (annuelle en attente), sélecteur, bandeau (les deux variantes).

## Questions ouvertes

1. ~~**Colonnes de F05 absentes de la maquette**~~ **Tranché (porteur, 6 décembre 2026)** : durée, coût total, report, charge ETP et statut budget **sortent de la grille de campagne** ; on les retrouve dans la fiche latérale (onglet Détail) et dans la vue Capacitaire (ETP). Les **alertes** restent en icône sur la ligne (dépendance, adhérence).
2. ~~**R2**~~ **Clos par RV2 (EPIC, préalables levés le 6 décembre 2026)** : la bascule « Arbitrage / Construction » disparaît avec les étapes ; seul reste le tri par colonne.
3. ~~Filtres de F05~~ **Tranché (porteur, 6 décembre 2026 : « si fidèle à la maquette, on valide »)** : retirés ; les blocs (retenues, projetées, autres) et le tri par colonne suffisent. À remettre seulement s'ils manquent à l'usage.
4. ~~Accès à la Roadmap~~ **Tranché (porteur, 6 décembre 2026 : « si fidèle à la maquette, on valide »)** : la Roadmap ne s'ouvre plus que par l'étape « 2 · Planifier » ; la barre de vue disparaît.