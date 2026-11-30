# L4-E01-F03 · Consolidation aux deux niveaux, onglet Lots

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Lots d'initiative › Consolidation aux deux niveaux ; Écran  
**Maquette** : —

## Story

En tant que lecteur, je veux voir sur l'initiative sa période, son avancement, son état d'exécution et sa pire alerte, calculés à partir de ses lots, et gérer les lots dans un onglet dédié.

## Critères d'acceptation

- [ ] Période, avancement (lots livrés / lots non abandonnés), état d'exécution (`non_demarree`, `en_cours`, `livree`) et pire alerte calculés, jamais saisis, sur les lots non abandonnés du scénario affiché
- [ ] Calcul en code pur dans le domaine, testé avec des jeux de lots
- [ ] Onglet « Lots » de la fiche initiative : tableau éditable (titre, périodes, statut, dépendances, charge si extension Capacité) et mini-frise
- [ ] Cycle de validation et état d'exécution affichés séparément
- [ ] Interrupteur « initiatives / lots » disponible comme composant partagé pour les vues de pilotage

## Règles métier

1. **RG-LOT-04** : période, avancement et état d'exécution de l'initiative sont calculés à partir de ses lots **non abandonnés**, dans le scénario affiché ; jamais saisis [Lots d'initiative › Consolidation aux deux niveaux].
2. **Période** : du début le plus tôt à la fin la plus tardive des lots non abandonnés **placés** (unité : le trimestre ; un placement `{ debut, duree }` finit `duree - 1` trimestres après son début). Un lot non placé n'a pas de période ; sans aucun placement, la période est vide : elle n'est jamais inventée.
3. **Avancement** : nombre de lots livrés sur nombre de lots non abandonnés.
4. **État d'exécution** : `non_demarree` si aucun lot non abandonné n'est en cours ou livré ; `livree` si tous les lots non abandonnés sont livrés (et qu'il y en a au moins un) ; `en_cours` sinon.
5. **Alerte** : la pire alerte des lots non abandonnés (`rouge` avant `orange`). Les alertes viennent de contrôles tiers (dépendance non tenue : L4-E02 ; conflit non tranché : L4-E03 ; RG-LOT-03 : porte B, L4-E10) fournis à la fonction ; seule l'alerte RG-LOT-03 existe ici, inactive.
6. **Lot implicite** : une initiative sans lot est un lot unique dont le statut est dérivé de l'étape de l'initiative, la période et l'alerte étant indexées par l'ID de l'initiative [RG-LOT-02].
7. **Distinct du cycle de validation** : l'étape de l'initiative (cycle MVP, puis cycle de validation de L4-E10) et l'état d'exécution calculé sont affichés **séparément** [Lots › Consolidation].
8. **Écran** : onglet « Lots » de la fiche initiative : tableau (titre, statut, livrables, dépendances, périodes), mini-frise, consolidation. Les colonnes et champs de charge n'existent qu'avec l'extension Capacité : aucune trace sans elle [Périmètres produit].
9. **Interrupteur « initiatives / lots »** : composant partagé (`InterrupteurNiveau`) ; il équipe la liste des initiatives ; les futures vues de pilotage le réutilisent [Lots › Écran].
10. **Droits** : lecture pour tout rôle ; les gestes (ajout, modification, statut, suppression) sont ceux de F02 (architecte, porteur de l'initiative) ; le serveur annonce `modifiable`.

## Critères d'acceptation

- [x] Étant donné trois lots (livré, en cours, à planifier) et un abandonné, quand on consolide, alors l'avancement est 1 sur 3 et l'état `en_cours`.
- [x] Étant donné des lots tous `a_planifier` ou `planifie`, alors l'état est `non_demarree` ; tous livrés (hors abandonnés), `livree` ; tous abandonnés, `non_demarree` avec avancement 0 sur 0.
- [x] Étant donné des placements `L1 : 2027-T3 sur 2 trimestres` et `L2 : 2028-T1 sur 1`, alors la période consolidée est `2027-T3` à `2028-T1` ; un lot abandonné n'y compte pas.
- [x] Étant donné aucun placement, alors la période est vide et l'écran le dit (« Aucun lot n'est placé dans un scénario »).
- [x] Étant donné des alertes orange et rouge sur des lots non abandonnés, alors la pire est rouge ; une alerte sur un lot abandonné ne compte pas.
- [x] Étant donné une initiative sans lot en réalisation, alors la consolidation porte un lot implicite `en_cours`, avancement 0 sur 1.
- [x] Étant donné un architecte sur la fiche, quand il ouvre l'onglet Lots, alors il voit la consolidation, la frise, le tableau, et peut ajouter, modifier, faire avancer et supprimer ; un lecteur voit tout sans geste.
- [x] Étant donné l'étape `en_instruction` et l'état `en_cours`, alors les deux apparaissent dans deux lignes distinctes.
- [x] Étant donné l'extension Capacité inactive (seul cas existant), alors aucun texte « charge », « squad » ou « jh » n'apparaît dans l'onglet.
- [x] Étant donné la liste des initiatives, quand on bascule l'interrupteur sur « Lots », alors la liste de tous les lots s'affiche (ID, titre, initiative, statut) ; au clavier, les flèches changent de choix.

## Cas limites

- Initiative terminée (`cloturee`, `abandonnee`) : onglet en lecture seule (`modifiable: false`).
- Transition refusée par le cycle de vie : message de refus, le tableau reste affiché.
- Mode dégradé sans IA : sans objet.
- Lots indexés mais initiative absente de l'index : `objet_introuvable`.
- Dépendance vers une initiative sans lot : permise (cible = initiative entière).
- Application touchée inconnue ou lot cible inconnu : refus du serveur, affiché dans le formulaire, rien n'est perdu.

## Dépendances

L4-E01-F02 (lots, index). Prépare L4-E02 (affichage « dépend de / requis par »), L4-E04 et L4-E09 (placements, périodes), L4-E08 (scénario affiché).

## Questions ouvertes

1. Avant L4-E08, « scénario affiché » : le modèle MVP ne porte que `echeance` (une échéance, pas une période). **Retenu : aucune période avant L4-E08**, la fonction reçoit les placements en entrée et les rendra à L4-E08.
2. « Requis par » (liens entrants de lot) : reporté à L4-E02-F03.
3. Édition des périodes dans le tableau : impossible par construction (« les lots ne portent aucune période ») ; le placement se fera dans le scénario (L4-E04).
4. La mini-frise ne dessine pas d'échelle de temps tant que les lots ne sont pas placés.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
