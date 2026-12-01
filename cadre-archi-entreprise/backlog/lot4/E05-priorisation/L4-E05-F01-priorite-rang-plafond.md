# L4-E05-F01 · Priorité, rang et plafond par portefeuille

**Epic** : L4-E05 · Priorisation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Priorisation des P1  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux une priorité sur chaque initiative, un rang unique parmi les P1 et une alerte au-delà du plafond.

## Critères d'acceptation

- [x] `priorite` (p1, p2, p3) et `rang` (entier unique parmi les P1 du portefeuille)
- [x] Le rang ne se modifie que par une décision de priorisation acceptée (pas de saisie directe)
- [x] Plafond de P1 par portefeuille ; au-delà, alerte permanente dans le Flash et l'écran d'arbitrage, sans blocage
- [x] P2 et P3 classées librement par le propriétaire, sans décision
- [x] Pastilles P1, P2, P3, filtre « Priorité » et insight « N P1 dont M démarrent » de la roadmap ; pastilles, bac trié et « P1 toutes démarrées » de la planification ; tri, filtre de priorités et réduction aux P1 de la matrice des adhérences (livrés ici, reportés par L4-E09, L4-E04 et L4-E03)

## Règles métier

Règles citées : RG-PRI-01 (le rang n'existe que pour les P1 d'un portefeuille, unique, modifié uniquement par une décision de priorisation acceptée), RG-PRI-02 (au-delà du plafond, alerte permanente, rien n'est bloqué).

- `priorite` vaut `p3` par défaut (un fichier d'avant n'invente aucune P1) ; `rang` est nul hors P1.
- Plafond : celui du portefeuille, sinon le plafond global du paramétrage (10) ; seules les P1 non closes et non abandonnées comptent.
- `definirPriorite` : P2 et P3 librement ; promouvoir en P1 ne donne pas de rang ; une P1 qui porte un rang ne change de priorité que par une décision (`priorite_par_decision`).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

- Fichier sans priorité : `p3`, migré explicitement (étape `priorisation`).
- Rang sur une non-P1 ou partagé entre deux P1 : alertes `rang_hors_p1` et `rang_en_double`, jamais un refus.
- Plafond à 0 : toute P1 le dépasse ; initiative close ou abandonnée : hors plafond et hors classement.
- Porteur d'une initiative qui n'est pas la sienne : refus de rôle ; notes du WSJF hors échelle : refus.

## Questions ouvertes

1. Défaut du plafond : la spec dit 10, le paramétrage d'exemple met 5 pour Digital ; hypothèse retenue, 10 globalement, surchargeable par portefeuille.
2. Une P1 classée peut-elle être déclassée hors décision ? Retenu : non (`priorite_par_decision`), le rang étant décidé ; à confirmer.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E05-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
