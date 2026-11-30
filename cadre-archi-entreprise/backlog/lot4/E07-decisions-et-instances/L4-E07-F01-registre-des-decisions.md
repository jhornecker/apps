# L4-E07-F01 · Registre des décisions typées et instances (renommage adr → decision, revue → instance)

**Epic** : L4-E07 · Décisions et instances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (type adr et revue d'architecture : extension Architecture)  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Registre des décisions et instances ; Mise en œuvre  
**Maquette** : —

## Story

En tant qu'architecte ou propriétaire de portefeuille, je veux un registre unique des décisions typées, prises par des instances, afin de tracer priorisations, arbitrages, dérogations, planifications, portes, avis et ADR.

## Critères d'acceptation

- [ ] Type `decision` (ID `DEC-NNN`, dossier `decisions/`) avec `type` : `priorisation`, `arbitrage`, `derogation`, `planification`, `porte`, `avis_architecture`, `adr`
- [ ] Type `instance` (ID `INS-NN`, dossier `instances/`) : comité de portefeuille, comité DSI, revue d'architecture ; agenda de séances
- [ ] Renommage des schémas zod, routes, libellés, écrans ; les ADR deviennent des décisions de type `adr`, les revues des instances de type `revue_architecture` (étape de migration L4-E01-F05)
- [ ] Cycle : brouillon → soumise → acceptee | rejetee ; remplacee si supplantée ; une décision acceptée ne se modifie plus (le texte reste éditable comme MVP-E12-F06, à confirmer)
- [ ] Une décision soumise est inscrite à la prochaine séance de son instance
- [ ] `adr` et `revue_architecture` n'existent qu'avec l'extension Architecture ; menu : Flash, Roadmap, Planification, Initiatives, Adhérences, Décisions, Instances, Applications, extensions en bas
- [ ] Trace et tâches de l'ADR (ADR projet existant) conservées pour toutes les décisions

## Règles métier

Règles citées : RG-DEC-01, RG-DEC-02. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Compatibilité des ID : les ADR existants gardent-ils `ADR-NNN` ou passent-ils en `DEC-NNN` ? Hypothèse : ID conservé, préfixe `ADR` toléré pour le type `adr`.
2. Correspondance des statuts ADR du MVP (propose, accepte, reporte, deprecie…) avec le nouveau cycle : à trancher en LLD.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E07-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
