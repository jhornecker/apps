# Backlog

- `mvp/` : 11 epics, 46 features. Le MVP couvre la boucle de décision : instruire une initiative, la faire trancher en revue, tracer.
- `lot2/` : 6 epics, 11 features, **réalisés** (bilan : `docs/epics/LOT2-BILAN.md`). Enrichir : capacités, vue TIME, import par IA, C1/C2 et dossier complet, transcription, jurisprudence.
- `lot3/` : 1 epic, 4 features, réalisé (en attente de fusion dans `develop-cadre`). **L3-E01 Assistant IA** (spec : `docs/epics/L3-E01.md`) : chat assistant en bas de l'application (F01 socle conversationnel, F02 dépôt de fichiers, F03 création d'objets par conversation avec synthèse et confirmation), puis F04 premier serveur MCP sur les initiatives et les ADR (en lecture seule). F01 à F04 réalisées.
- Lot 3 (suite, non découpé) : LeanIX et autres sources d'applications, Confluence et OneDrive, thèmes client, traduction anglaise, extension du serveur MCP.

Chaque epic a un `EPIC.md` (objectif, ordonnancement, tableau des features). Chaque feature a son fichier, que l'agent `refinement` complète avant le LLD.

## Ordonnancement du MVP

Le domaine et les ports se font en séquence ; les adaptateurs et les écrans se parallélisent (2 ou 3 agents au plus avec un abonnement plafonné).

| Vague | En séquence | En parallèle |
| --- | --- | --- |
| 1. Socle | E01-F01 | E01-F02, E01-F03, E01-F04, E04-F04 |
| 2. Domaine (contrat commun) | E02-F01 → F02 → F03 → F04 | — |
| 3. Infrastructure | E05-F01 après E03-F03 et E04-F01 | E03-F01 + F02, E03-F03, E04-F01 → F02 → F03 |
| 4. Use cases | — | E05-F02, F03, F05, F06, F07 ; puis E05-F04 ; E03-F04 |
| 5. Front socle | E07-F01 → F02 → F03 | E06-F01, E10-F01, E11-F01, E09-F01 |
| 6. Écrans et fonctions | — | E08-F01 à F10 (une rubrique par agent), E06-F02, E09-F02, F03, E10-F02, F03, E11-F02 |

## Conventions

- ID de feature : `MVP-E02-F03`, `L2-E05-F01`.
- Une feature n'est terminée qu'après un audit « fusion possible ».
- Toute nouvelle question de périmètre va dans « Questions ouvertes » de la feature, jamais tranchée par un agent.
