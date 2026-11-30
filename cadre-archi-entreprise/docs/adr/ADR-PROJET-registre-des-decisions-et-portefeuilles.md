# ADR projet · Registre des décisions, instances, portefeuilles et origine

**Statut** : accepté (spec roadmap du 30 novembre 2026, `docs/spec-roadmap.md`)

**Contexte** : Cadre passe d'un outil de décision d'architecture à un outil de pilotage de la roadmap. Le MVP ne connaît qu'un type de décision (l'ADR), qu'une instance (la revue d'architecture) et range les initiatives par « roadmaps » (métier, archi…), alors qu'il n'existe qu'une roadmap. `CLAUDE.md` interdit de changer `docs/spec.md` ou le schéma d'un type sans ADR projet : cet ADR couvre les changements du lot 4.

**Décision** :

- `adr` devient `decision`, avec un champ `type` : `priorisation`, `arbitrage`, `derogation`, `planification`, `porte`, `avis_architecture`, `adr`. Le type `adr` n'existe qu'avec l'extension Architecture. Cycle : brouillon → soumise → acceptee | rejetee ; remplacee. Une décision acceptée ne se modifie plus (RG-DEC-01). La trace et les tâches (`ADR-PROJET-adr-trace-et-taches.md`) s'appliquent à tous les types.
- `revue` devient `instance` (comité de portefeuille, comité DSI, `revue_architecture` avec l'extension).
- `roadmaps` est remplacé par `portefeuille` (un seul, paramétré dans `parametrage/portefeuilles.yaml`) et `origine` (`metier`, `architecture`, `technique`, `modernisation`, `reglementaire`, liste paramétrable).
- Le statut d'instruction est remplacé par le cycle de validation (`idee`, `avant_projet`, `en_realisation`, `livree`, `ajournee`, `abandonnee`) et les portes A et B.
- Les périodes quittent l'initiative : elles sont portées par les placements d'un `scenario`.
- Nouveaux types : `scenario`, `composition`, `cliche` ; entité adressable `lot` rangée dans l'initiative ; liens `depend_de`, `adherence`, `priorise`.
- `docs/spec-roadmap.md` complète `docs/spec.md` et l'emporte en cas d'écart.

**Migration** : commande idempotente et journalisée (L4-E01-F05), une étape par epic concerné (L4-E01, L4-E07, L4-E08, L4-E10). Les fichiers existants restent lisibles jusqu'à la migration.

**Points laissés au LLD** (questions ouvertes des features) : conservation des ID `ADR-NNN`, correspondance des statuts ADR et des statuts d'instruction avec les nouveaux cycles.

**Conséquences** : schémas zod, routes, libellés, menu et seeds à aligner (L4-E07-F01) ; `typage.md` et `stockage.md` à compléter pour les dossiers `decisions/`, `instances/`, `scenarios/`, `compositions/`, `cliches/` ; maquettes de référence dans `docs/maquettes/roadmap/`.
