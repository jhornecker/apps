# L6-E01-F01 · Comptage des contributeurs et palier

**Epic** : L6-E01 · Licence  
**Lot** : Lot 6 · Licence  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Fonctions transverses › Comptage des contributeurs  
**Maquette** : `docs/maquettes/12_parametrage.png` (MVP)

## Story

En tant qu'administrateur, je veux connaître le nombre de contributeurs actifs et le palier de licence.

## Critères d'acceptation

- [ ] Contributeur actif : a créé ou modifié au moins un objet sur 90 jours glissants ; commentaires et lecture exclus
- [ ] Paramétrage : nombre courant, palier, historique mensuel
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-TRV-01. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Bornes des paliers : à fournir.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
