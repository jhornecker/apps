# L4-E03-F02 · Qualification (humaine et proposée par l'IA)

**Epic** : L4-E03 · Adhérences  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E03-F01, L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Adhérences détectées › Qualification  
**Maquette** : —

## Story

En tant qu'architecte, je veux qualifier une adhérence (dépendance, conflit, doublon, voisinage), aidé d'une proposition de l'IA.

## Critères d'acceptation

- [ ] `dependance` crée un `depend_de` (sens et nature choisis) ; `conflit` crée un brouillon de décision d'arbitrage inscrit à la prochaine séance ; `doublon` propose fusion ou abandon ; `voisinage` ne fait rien
- [ ] Lien `adherence` dans le fichier de l'initiative de plus petit ID : signaux, score, `qualifie_par`, date
- [ ] IA via le port `Assistant` : qualification proposée et justification de 2 ou 3 phrases, tracées ; elle ne crée rien
- [ ] Sans IA : qualification manuelle seule

## Règles métier

Règles citées : RG-ADH-04. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Qui qualifie : défaut retenu, les architectes et les porteurs des deux initiatives.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
