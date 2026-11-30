# L4-E01-F02 · Lots dans l'initiative, index des lots, cycle de vie

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Lots d'initiative ; Modèle de données › Initiative : champs ajoutés et lots  
**Maquette** : —

## Story

En tant que porteur ou architecte, je veux découper une initiative en lots adressables (`INI-009-L1`), afin de rendre les dépendances précises sans multiplier les initiatives.

## Critères d'acceptation

- [ ] Liste `lots` dans le fichier de l'initiative : `id`, `titre`, `statut`, `livrables`, `liens` (`touche`, `depend_de`)
- [ ] ID `<ID initiative>-L<n>` attribué par l'outil, jamais réutilisé après suppression (compteur conservé dans l'initiative)
- [ ] Index : chaque lot est un objet de type `lot` (parent = initiative), avec ses liens dans la table `liens`
- [ ] Cycle de vie : `a_planifier` → `planifie` → `en_cours` → `livre` ; `abandonne` depuis tout statut sauf `livre` ; transitions refusées sinon
- [ ] Initiative sans lot = lot implicite unique ; créer le premier lot transforme ce lot implicite en L1
- [ ] Alerte (non bloquante) quand un lot passe `en_cours` alors que l'initiative n'a pas franchi la porte B (RG-LOT-03 ; active dès que L4-E10 est livré)
- [ ] Les lots ne portent aucune période : le placement vit dans le scénario (L4-E08)

## Règles métier

Règles citées : RG-LOT-01, RG-LOT-02, RG-LOT-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Statut `planifie` avant L4-E08 : hypothèse, positionnable à la main tant que les scénarios n'existent pas.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E01-F02.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
