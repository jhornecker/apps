# UX-E35 · Serveur du parcours des portes A et B

> **Demandé par le porteur le 15 décembre 2026** (« on peut lancer les serveurs qui manquent »). Maquette validée : branche `claude/project-thread-rmjozt` (4760de79), PNG du dossier projet `usabilite/porte-b-etapes/`. Conception détaillée : `docs/lld/parcours-portes-serveur.md`. Suite de UX-E29 (geste de décision, D1 à D6 déjà développés).

**Principe** : tout ce qui vaut pour la porte B vaut pour la porte A ; seul le budget validé à la clôture est propre à la porte B. Le code écrit, l'assistant propose. Aucune donnée client : jeux fictifs seulement.

## Features

| Feature | Objet | Étape LLD |
| --- | --- | --- |
| F01 | Séance : type de chaque point servi par le serveur, inscrire une décision sans valider l'ordre du jour, replanifier n'importe quel point, rendre une porte en séance démarrée | P1, P2 |
| F02 | Avancement du dossier d'une porte et bouton « Proposer » | P1, P3 |
| F03 | Dossier présenté : déposer un PPTX, dossier généré rattaché, téléchargement après la clôture | P3 |
| F04 | Initialiser le dossier : scénarios proposés depuis un PPTX ou un échange avec l'assistant | P4 |
| F05 | Rouvrir une porte tranchée : nouvelle décision qui remplace l'ancienne | P1, P5 |
| F06 | Front branché, mentions « Simulé » retirées, relecture Opus | P6 |

## Déjà réel (rien à développer)

Durée par point et capacité de séance, options modifiables (stylo, durée en trimestres, résumé multiligne), budget validé à la clôture (écrit par `rendreDecisionRevue` dans l'instantané de la revue).

## Décisions

- Q1 (avancement d'une porte, 15 déc.) : 100 % quand pièces attendues déposées, séance planifiée, au moins un scénario, architecture et sécurité traitées, Design Authority passée.
- Q2 (rouvrir, 15 déc.) : l'ancienne décision reste en vigueur jusqu'au rendu de la nouvelle, puis l'écart de budget s'applique et l'ancienne passe « remplacée ».
- Q3 (15 déc.) : tout s'enregistre au fil de l'eau : pas de bouton « Enregistrer », un seul bouton « Proposer » (`soumettreDecision`, brouillon → soumise) avec la mention « Les modifications s'enregistrent au fil de l'eau ».
- Maquette validée par le porteur, figée à 4760de79.

## Règles de travail

Développement après les réponses du porteur ; un seul travail serveur à la fois ; tests ciblés seulement ; branche poussée sans PR (le coordinateur réunit).
