# L4-E01-F04 · Gabarit d'import enrichi (portefeuille, origine, date souhaitée, lots)

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Origine des initiatives et roadmap unique › Import  
**Maquette** : —

## Story

En tant qu'architecte, je veux importer portefeuille, origine, date souhaitée et lots depuis le gabarit xlsx, afin de reprendre les listes de projets des départements.

## Critères d'acceptation

- [ ] Le gabarit xlsx gagne les colonnes `portefeuille`, `origine`, `date_souhaitee` et un onglet `lots`
- [ ] Un code inconnu est signalé à la revue d'import (MVP-E06-F02), sans bloquer les autres lignes
- [ ] Les lots importés reçoivent leurs ID par l'outil

## Règles métier

Règles citées : RG-PF-01. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
