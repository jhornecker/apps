# L4-E10-F03 · Dossier de porte pptx rédigé par l'IA, losanges de porte sur la roadmap

**Epic** : L4-E10 · Validation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E10-F02, L4-E09-F01  
**Référence spec** : `docs/spec-roadmap.md` › Validation des initiatives › Écran ; Confiance du chiffrage  
**Maquette** : `docs/maquettes/roadmap/10_validation.png`, `docs/maquettes/roadmap/07_roadmap_simplifiee.png`

## Story

En tant que porteur, je veux faire rédiger le dossier de porte et voir les portes sur la roadmap.

## Critères d'acceptation

- [ ] « Préparer le dossier de porte » : pptx rédigé par l'IA à partir des attendus et des alertes, brouillon à valider
- [ ] Losange plein si la porte est franchie, vide si prévue ; filtre de la roadmap sur la maturité du chiffrage
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md`.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
