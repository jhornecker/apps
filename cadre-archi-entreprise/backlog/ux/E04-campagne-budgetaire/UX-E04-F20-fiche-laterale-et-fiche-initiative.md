# UX-E04-F20 · Fiche latérale de campagne et fiche initiative (stylo, Ajuster le reste à faire, sous-enveloppes)

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; front (commandes de F12 et F14), onglet Budget de la fiche initiative  
**Sources** : prérequis C12, C13 ; RV5, RV6, RV8, RV11, RV30 ; maquette figée `parcours/fiche.js` (fiche latérale), `parcours/initiative.html` (repère de la fiche complète)  
**Dépend de** : F12, F14, F17 ; F07 (fiche commune), L6 (onglet Ajuster)  
**LLD** : non ; la maquette figée en tient lieu (les règles sont dans F12 et F14)

## Contexte

La fiche commune de F07 (tiroir à droite de la grille et de la Roadmap) suit la refonte : un **stylo ✎** permet de modifier une seule initiative sans passer toute la page en édition ; l'ID ouvre la fiche complète **dans un nouvel onglet** ; l'onglet **Ajuster** sert à revoir le reste à faire à tout moment (RV30). Sur la fiche initiative, la carte « Sous-enveloppes » devient un tableau lisible (RV6) et une initiative sans budget l'annonce (RV5).

## Story

En tant qu'architecte, je veux corriger une initiative depuis la grille ou la Roadmap sans tout passer en édition, et revoir son reste à faire quand je l'apprends, pour que l'arbitrage suive la vie des projets.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VFI-01 | **En-tête** : ID (lien, nouvel onglet, `target="_blank"` avec `rel="noopener"`), titre, portefeuille, priorité, état « retenue / projetée / ni retenue ni projetée » ; stylo ✎ (masqué quand la page est déjà en édition) ; fermeture ✕, Échap, clic sur le voile. | RV11, `fiche.js` |
| RG-VFI-02 | **Stylo** : active la modification de **cette** initiative seule ; hors édition et sans stylo, les champs sont grisés avec l'invite « Clique sur ✎ en haut de la fiche pour modifier cette initiative seule ». Le stylo ne vaut que pour la fiche ouverte et se relâche à sa fermeture. | RV8, `fiche.js` |
| RG-VFI-03 | **Onglet Arbitrer** : « Retenue dans la campagne de période » (case), « Projetée dans l'annuelle » (case, cochée et grisée quand retenue, RG-RET-03), priorité, démarrage (« À placer (souhait Tn) » ou un trimestre), build de l'exercice (étaler, F06), report (calculé), atterrissage projeté de l'exercice, annotation d'arbitrage (F07). | `fiche.js`, F12 |
| RG-VFI-04 | **Onglet Détail** : coût total demandé, coût total alloué, build de l'exercice, report ; lien « Ouvrir la fiche complète ↗ » (nouvel onglet). | `fiche.js` |
| RG-VFI-05 | **Onglet Ajuster** : revue du reste à faire (F14) : phrase « reste à faire, revu à tout moment… passé arrêté à fin Tn » ; coût total, passé, reste au budget ; features livrées (%), reste à faire, durée restante (défaut, +1, +2), motif (« facultatif, conseillé ») ; coût total revu (« inchangé » ou « avant → après (écart) ») et montant par trimestre ; en cas de hausse, alerte « tracée comme un ajustement… une campagne déjà close ne bouge pas ». Initiative non datée : « Pas encore datée : rien à revoir ». | RV30, `fiche.js` |
| RG-VFI-06 | **Fiche initiative, onglet Budget** : tableau des sous-enveloppes, colonnes Total, dont exercice, dont report ; lignes Capex, Opex, « Total par nature », Interne, Externe, « Total par réalisation », « dont accompagnement ». Chaque découpage retombe sur le coût total. **L'accompagnement suit la règle de l'epic : 15 % de l'externe, ajouté au coût et compté en interne** (`accompagnementExternePct`, RG-BUD-02 et 05). Plus aucun chiffre sans libellé. Affichage seul. | C13, RV6 |
| RG-VFI-07 | **Sans budget** : en tête de la fiche initiative, « Sans budget : cette initiative n'entre dans aucune campagne tant qu'elle n'a pas de montant », avec le geste « Chiffrer » (ouvre la saisie des sous-enveloppes de F02). | RV5, C12 |

## Critères d'acceptation

- [ ] `FicheArbitrage` (F07) étendue : stylo, ID en nouvel onglet, cases retenue et projetée, onglet Ajuster refait pour le RAF ; état dans l'URL comme aujourd'hui (`?fiche=&onglet=`)
- [ ] Le stylo n'ouvre aucune permission : le serveur dit ce qui est modifiable (`modifiable`), comme pour le mode édition
- [ ] Tableau des sous-enveloppes calculé par le serveur (parts de l'exercice et du report par ligne), affiché par `Tableau`
- [ ] Aucun texte en dur ; accessibilité du tiroir conservée (focus, Échap)
- [ ] Playwright : depuis la grille en lecture, stylo, retenir une initiative ; revoir son RAF à la hausse et voir l'historique « ajustement »

## Tests

- Composants : stylo (grisé / actif, masqué en édition), onglet Ajuster (hausse, inchangé, non datée), tableau des sous-enveloppes (somme des lignes égale au total, accompagnement à 15 % de l'externe).

## Questions ouvertes

1. **Écart maquette / règle de l'epic** : la maquette affiche « dont accompagnement (8 %) » avec des répartitions fictives (70 / 30, 40 / 60) et le présente comme « fonctions transverses ». Fait foi la règle de l'epic : **15 % de l'externe**, accompagnement interne de l'externe (les fonctions transverses sont une autre notion, imputée en structure). Le libellé de la maquette n'est pas à reprendre.
2. **Écart avec L6** : l'onglet Ajuster de L6 ajuste le **coût total** (hausse ou baisse au prorata, `acterAjustement`) ; dans la maquette, il devient la revue du **reste à faire**, et le coût total « se change dans l'onglet Détail de la fiche complète ». Où se fait désormais l'ajustement L6 : supprimé de la fiche latérale, déplacé dans Détail, ou gardé à côté du RAF ?
3. **Colonne « dont report »** : la maquette l'intitule « dont 2028 (report) » ; le report peut aller au-delà de N+1, et une initiative démarrée avant l'exercice a une part antérieure. Ajouter une colonne « antérieur » quand elle n'est pas nulle ?
4. Le stylo vaut-il aussi dans la Roadmap (glisser un bloc d'une seule initiative), ou seulement dans la fiche ?
