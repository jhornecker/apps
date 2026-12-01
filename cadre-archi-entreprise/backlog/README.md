# Backlog

- `mvp/` : 11 epics, 46 features. Le MVP couvre la boucle de décision : instruire une initiative, la faire trancher en revue, tracer.
- `lot2/` : 6 epics, 11 features, **réalisés** (bilan : `docs/epics/LOT2-BILAN.md`). Enrichir : capacités, vue TIME, import par IA, C1/C2 et dossier complet, transcription, jurisprudence.
- `lot3/` : 1 epic, 4 features, réalisé (en attente de fusion dans `develop-cadre`). **L3-E01 Assistant IA** (spec : `docs/epics/L3-E01.md`) : chat assistant en bas de l'application (F01 socle conversationnel, F02 dépôt de fichiers, F03 création d'objets par conversation avec synthèse et confirmation), puis F04 premier serveur MCP sur les initiatives et les ADR (en lecture seule). F01 à F04 réalisées.
- `lot4/` : 10 epics, 30 features. **Le lot 4 est entièrement traité : L4-E01, L4-E07, L4-E08, L4-E10, L4-E02, L4-E03, L4-E04, L4-E09, L4-E05 et L4-E06 réalisés** (L4-E06 : export complet du référentiel en zip relisible sans l'outil, `docs/epics/L4-E06.md` ; reste reporté au lot 5 : **L4-E04-F03** et **L4-E09-F03** (vues capacitaires, après L5-E01-F02), la charge transverse de L4-E10 (L5-E01-F06) et la note générale du bandeau de L4-E03 ; spec : `docs/epics/L4-E05.md`, `docs/epics/L4-E01.md`, `docs/epics/L4-E07.md`, `docs/epics/L4-E08.md`, `docs/epics/L4-E10.md`, `docs/epics/L4-E02.md`, `docs/epics/L4-E03.md`, `docs/epics/L4-E04.md`, `docs/epics/L4-E09.md` ; L4-E09 est partiel : F03 (vue capacitaire agrégée) **reportée au lot 5, après L5-E01-F02** ; L4-E04 est partiel : F03 (vue capacitaire par squad) reportée au lot 5, après L5-E01-F02 ; L4-E03 est partiel : la note générale du bandeau est reportée (filtre de priorités et réduction aux P1 livrés par L4-E05) ; L4-E10 est partiel : charge transverse reportée à L5-E01-F06 (losanges et filtre de maturité livrés par L4-E09) ; les alertes de dépendances sont livrées par L4-E02). **Roadmap** (spec : `docs/spec-roadmap.md`, maquettes `docs/maquettes/roadmap/`) : portefeuilles et lots, dépendances, adhérences, planification, priorisation, réversibilité, décisions et instances, scénarios, roadmap, validation (portes A et B). Ordre : L4-E01 → L4-E07 → L4-E08 → L4-E10 → L4-E02, L4-E03 et L4-E04 (faits) → L4-E09 (fait) → L4-E05 (fait) → L4-E06 (fait).
- `lot5/` : 2 epics, 7 features. L5-E01 extension Capacité (CAF en squads, verdict, recrutement, lissage, équipes transverses), L5-E02 observabilité.
- `lot6/` : 1 epic, 1 feature. L6-E01 comptage des contributeurs pour la licence.
- Correspondance avec la numérotation de la spec 2 d'origine : E12 à E21 → L4-E01 à L4-E10, L2-E07 → L5-E01, L2-E08 → L5-E02, L3-E01 → L6-E01.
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

- ID de feature : `MVP-E02-F03`, `L2-E05-F01`, `L4-E01-F02`.
- Une feature n'est terminée qu'après un audit « fusion possible ».
- Toute nouvelle question de périmètre va dans « Questions ouvertes » de la feature, jamais tranchée par un agent.
