# UX-E33 — Outils manquants de l'assistant

Conception : [docs/lld/assistant-outils-manquants.md](../../../docs/lld/assistant-outils-manquants.md). Origine : banc des 50 questions du 14 décembre 2026.

Objectif : l'assistant (et les chats externes par le MCP, en lecture seule) lit des chiffres et des signaux **calculés par le serveur** au lieu de les recalculer.

| Lot | Features |
| --- | --- |
| L1 (priorité) | F01 totaux d'une initiative, F02 budget par portefeuille |
| L2 | F03 synonymes, F04 en retard, F05 adhérences, F06 fin de support |

## User stories

- **F01** — En tant qu'utilisateur de l'assistant, quand je demande le coût d'une initiative, je veux les totaux de Cadre (demandé, accordé, CAPEX, OPEX, run, accompagnement, unité, période), pour ne plus avoir une somme fausse (INI-012 : 361 k€, pas 340 k€).
- **F02** — En tant que manager de portefeuille, je veux demander « où en est le budget Finance ? » et obtenir enveloppe, arbitré, reste ou dépassement, équipes et initiatives par statut, en nommant le portefeuille par son libellé.
- **F03** — En tant qu'architecte, je veux déclarer les synonymes de mon client (« base client », « V360 » → CRM) dans `parametrage/assistant.md`, pour que la recherche les retrouve sans dépendre du modèle.
- **F04** — En tant que directeur, je veux la liste des initiatives en retard selon une règle du serveur, avec le motif.
- **F05** — En tant qu'architecte, je veux que la lecture d'une initiative donne ses adhérences avec les autres initiatives.
- **F06** — En tant qu'architecte, je veux lister les applications hors support ou en fin de support avant une date, en un appel.

## Critères de sortie

- Tests ciblés verts sur les fichiers touchés ; descriptions des tools mises à jour ; aucun fichier de consigne (`conversation*.md`) modifié.
- Une partie refusée sort `non_autorise` ; les réponses portent libellés et noms.
