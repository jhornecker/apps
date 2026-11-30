# L4-E02-F03 · Affichage « dépend de / requis par » et bloc du Flash

**Epic** : L4-E02 · Dépendances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Dépendances déclarées › Affichage  
**Maquette** : `docs/maquettes/01_flash.png` (MVP)

## Story

En tant que lecteur, je veux voir sur la fiche et dans l'onglet Lots ce dont un élément dépend et ce qui en dépend, et retrouver dans le Flash les dépendances non tenues.

## Critères d'acceptation

- [ ] Fiche initiative et onglet Lots : sections « dépend de » et « requis par », clic vers la cible
- [ ] Flash : bloc « dépendances non tenues », trié par criticité puis date de début, filtrable par portefeuille et origine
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
