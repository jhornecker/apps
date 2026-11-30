# L5-E01-F02 · Tailles et charges, besoin en dev, moteur nominal → extension → nouvelle squad

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L5-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Règles de dimensionnement ; Estimation macro  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux que le besoin en dev soit calculé à partir des tailles et absorbé selon les règles de dimensionnement.

## Critères d'acceptation

- [ ] `taille` (XS à XL) ou `charge_jh` et `confiance` sur l'initiative ou le lot ; lot sans taille exclu et compté non chiffré
- [ ] Conversion en dev par trimestre (jours productifs × focalisation)
- [ ] Absorption : nominal des squads engagées, puis extension jusqu'à 5 dev, puis nouvelle squad engagée 12 mois minimum et proposée seulement au-delà du seuil de 70 %
- [ ] Squads d'un portefeuille non arbitré « proposées » ; engagement après décision de planification
- [ ] Engagements de squads portés par le scénario (`squads`) ; emprunt inter-portefeuilles compté chez le prêteur et tracé (RG-PF-02)
- [ ] Calcul déterministe en code pur, testé

## Règles métier

Règles citées : RG-CAP-01 à RG-CAP-04, RG-CAP-06. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L5-E01-F02.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
