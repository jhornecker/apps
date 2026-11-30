# L5-E01-F01 · Gabarits de squad, paramètres de dimensionnement, % d'accompagnement

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Gabarits de squad ; Faire et faire faire  
**Maquette** : —

## Story

En tant qu'administrateur, je veux paramétrer les gabarits de squad et les règles de dimensionnement par portefeuille.

## Critères d'acceptation

- [ ] Activation de l'extension par paramétrage ; désactivation sans perte de données
- [ ] `parametres_caf` (dev nominal 3, max 5, engagement 12 mois, seuil 0,7, jours productifs, focalisation, tailles en j/h) globaux et surchargeables par gabarit
- [ ] Gabarits par portefeuille : composition nominale, coût annuel, coût par personne d'extension ; `enveloppe_squads`
- [ ] `accompagnement_pct` par initiative, défaut par portefeuille

## Règles métier

À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md`.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L5-E01-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
