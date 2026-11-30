# L4-E10-F01 · Complexité, cycle de validation, portes A et B paramétrables, décisions de porte et avis d'architecture

**Epic** : L4-E10 · Validation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Validation des initiatives : portes A et B  
**Maquette** : —

## Story

En tant qu'architecte, je veux que chaque initiative suive un cycle de validation à deux portes, tracées par des décisions.

## Critères d'acceptation

- [ ] Champ `validation` : idee → avant_projet → en_realisation → livree ; ajournee et abandonnee possibles à chaque porte
- [ ] Champ `portes` (décisions A et B, date prévue, instance, avis) ; décisions de type `porte` (issues A : go, ajourné, no-go ; B : go, go avec réserves, ajourné, no-go) et `avis_architecture` (favorable, avec réserves, défavorable)
- [ ] Noms, attendus et issues paramétrables dans `portefeuilles.yaml` ; le principe des deux portes ne l'est pas
- [ ] Champ `complexite` (simple, moyenne, complexe, liste paramétrable), proposée par l'IA, prise en compte après validation humaine
- [ ] Ordre non respecté : alerte, jamais blocage
- [ ] Étape de migration des statuts d'instruction

## Règles métier

Règles citées : RG-GAT-01, RG-GAT-04. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Qui franchit : défaut retenu, porte A au comité du portefeuille, porte B au comité DSI, paramétrable.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E10-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
