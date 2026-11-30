# L4-E06-F01 · Export complet du référentiel

**Epic** : L4-E06 · Réversibilité  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Fonctions transverses › Export du référentiel  
**Maquette** : —

## Story

En tant qu'administrateur, je veux exporter en un clic tout le référentiel dans une archive zip, afin de garantir la réversibilité.

## Critères d'acceptation

- [ ] Archive : tous les `.md`, l'historique, les pièces jointes, le paramétrage et un manifeste (date, version, nombre d'objets par type)
- [ ] Relisible sans l'outil ; réservé aux administrateurs ; export journalisé

## Règles métier

Règles citées : RG-TRV-02. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Les clichés sont inclus (hypothèse).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E06-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
