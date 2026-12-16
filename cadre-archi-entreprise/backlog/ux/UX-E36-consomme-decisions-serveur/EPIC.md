# UX-E36 · Serveur du consommé, de la décision unique, de la porte B et du rattachement

> **Demandé par le porteur le 15 décembre 2026** (« Va y lance », sur la proposition d'une conception détaillée qui couvre les quatre morceaux encore simulés). Maquettes : consommé et dépassements (`143f31f9` → `e2bb4cac`, PNG du dossier projet `consomme-depassement/`), fiche décision unique (`99b05cf7` → `112b979b`), porte B explicite (`5985ec96`). Base : `lot/corrections-15dec` (e5410fc7). Conception détaillée : `docs/lld/consomme-decisions-serveur.md`. Suite de UX-E29 (geste de décision) et UX-E35 (parcours des portes).

**Principe** : le code calcule et écrit, l'assistant propose. Un dépassement s'ajoute à l'atterrissage et n'est jamais absorbé tout seul ; toute redistribution est un geste de la personne. Aucune donnée client : jeux fictifs seulement.

## Features

| Feature | Objet | Étape LLD |
| --- | --- | --- |
| F01 | Relever le consommé d'un trimestre et voir l'atterrissage | C1, C2 |
| F02 | Moduler les trimestres restants (« Étaler ») | C1, C2 |
| F03 | Demander une rallonge au comité, la rendre, la retirer | C3 |
| F04 | Formulaire de décision unique : critères libres, deux options au moins, décision figée une fois rendue, « Rouvrir » | B1 |
| F05 | ADR et arbitrage : initialisation depuis un PPTX ou un échange (pas de lignes calculées pour l'ADR, Q3) | B2 |
| F06 | Porte B : formulaire conformité ; rattacher une porte existante à sa revue | D1 |
| F07 | Front branché, mentions « Simulé » retirées, signal dans l'exercice, relecture Opus | F |

## Déjà réel (rien à développer)

Porte B : documents de gouvernance cochés dès que leur lien existe, Design Authority cochée à l'avis rendu (rouge si sa séance est après le comité), macro chiffrage coché quand montant et durée sont saisis (`attendusDeriveRevue`, `avisPrealable.position`). Options modifiables tant que la décision n'est pas rendue (`definirOptionsDecision`).

## Décisions

- Règles du porteur (15 déc.) : dépassement ajouté à l'atterrissage (100 sur 4 × 25, un trimestre à 40 → 115) ; sous-consommation symétrique ; consommé saisi à la main en V1, import GTA plus tard ; deux sorties : « Étaler » (trimestres restants seulement, total constant) ou rallonge justifiée ; formulaire unique pour l'ADR et l'arbitrage, portes A et B inchangées ; critères libres en plus des lignes calculées ; au moins deux options ; modifiable tant que non rendue, ensuite seulement « Rouvrir ».
- Q1 : une rallonge accordée augmente l'enveloppe de l'initiative ; l'engagé d'un trimestre reste figé sauf changement à la main. Q2 : dépassement projeté en signal par portefeuille dans « Clôture et suivi ». Q3 : pas de lignes Cadre pour un ADR, critères libres seulement. Q4 : rattachement des portes non rendues seulement, plus de porte sans revue. Q5 : « Étaler » ne change que l'atterrissage ; c'est une proposition dont le projet modifie durée et répartition. LLD close (15 déc.).

## Règles de travail

Développement après les réponses du porteur ; un seul travail serveur à la fois ; tests ciblés seulement ; branche poussée sans PR (le coordinateur réunit).
