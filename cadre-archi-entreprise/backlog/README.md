# Backlog

- `mvp/` : 12 epics, 58 features. Le MVP couvre la boucle de décision : instruire une initiative, la faire trancher en revue, tracer.
- `lot2/` : 6 epics, 11 features, **réalisés** (bilan : `docs/epics/LOT2-BILAN.md`). Enrichir : capacités, vue TIME, import par IA, C1/C2 et dossier complet, transcription, jurisprudence.
- `lot3/` : 1 epic, 4 features, réalisé (en attente de fusion dans `develop-cadre`). **L3-E01 Assistant IA** (spec : `docs/epics/L3-E01.md`) : chat assistant en bas de l'application (F01 socle conversationnel, F02 dépôt de fichiers, F03 création d'objets par conversation avec synthèse et confirmation), puis F04 premier serveur MCP sur les initiatives et les ADR (en lecture seule). F01 à F04 réalisées.
- `lot4/` : 10 epics, 30 features. **Le lot 4 est entièrement traité : L4-E01, L4-E07, L4-E08, L4-E10, L4-E02, L4-E03, L4-E04, L4-E09, L4-E05 et L4-E06 réalisés** (L4-E06 : export complet du référentiel en zip relisible sans l'outil, `docs/epics/L4-E06.md` ; **L4-E04-F03** et **L4-E09-F03** (vues capacitaires) et la bande transverse de L4-E10 ont été livrées par **L5-E01b** (`docs/epics/L5-E01b-vues-capacitaires.md`, après L5-E01) ; reste reportée la note générale du bandeau de L4-E03 ; spec : `docs/epics/L4-E05.md`, `docs/epics/L4-E01.md`, `docs/epics/L4-E07.md`, `docs/epics/L4-E08.md`, `docs/epics/L4-E10.md`, `docs/epics/L4-E02.md`, `docs/epics/L4-E03.md`, `docs/epics/L4-E04.md`, `docs/epics/L4-E09.md` ; L4-E09 et L4-E04 sont complets depuis L5-E01b (F03 : vues capacitaires) ; L4-E03 est partiel : la note générale du bandeau est reportée (filtre de priorités et réduction aux P1 livrés par L4-E05) ; L4-E10 : la bande transverse est livrée par L5-E01b (losanges et filtre de maturité livrés par L4-E09 ; l'attendu de porte `charge_transverse` reste déclaratif) ; les alertes de dépendances sont livrées par L4-E02). **Roadmap** (spec : `docs/spec-roadmap.md`, maquettes `docs/maquettes/roadmap/`) : portefeuilles et lots, dépendances, adhérences, planification, priorisation, réversibilité, décisions et instances, scénarios, roadmap, validation (portes A et B). Ordre : L4-E01 → L4-E07 → L4-E08 → L4-E10 → L4-E02, L4-E03 et L4-E04 (faits) → L4-E09 (fait) → L4-E05 (fait) → L4-E06 (fait).
- `lot5/` : 3 epics, 7 features. L5-E01 extension Capacité (CAF en squads, verdict, recrutement, lissage, équipes transverses) **réalisé** ; **L5-E01b vues capacitaires** (planification par squad, roadmap par portefeuille, export pptx, bande transverse : livre L4-E04-F03 et L4-E09-F03, `docs/epics/L5-E01b-vues-capacitaires.md`) **réalisé** ; **L5-E02 observabilité** (journaux structurés sans secret, mesures des requêtes, appels IA, générations pptx et reconstruction de l'index, page de santé réservée à l'administrateur : `docs/epics/L5-E02.md`) **réalisé**.
- `lot6/` : 1 epic, 1 feature. **L6-E01 Licence** (comptage des contributeurs actifs sur 90 jours glissants, palier et historique mensuel dans le paramétrage : `docs/epics/L6-E01.md`) **réalisé** ; bornes des paliers par défaut en attente du métier (paramétrables).
- `ux/` : 4 epics, 20 features (specs d'epic dans `backlog/ux/<EPIC>/EPIC.md`). **UX-E01 Refonte de l'affichage** : réalisée, fusionnée. **UX-E02 Roadmap en brouillon** : abandonnée, remplacée par UX-E04. **UX-E04 Campagne budgétaire** : réalisée (F01 à F10), en attente de validation et d’arbitrages. **UX-E05 Refonte des adhérences** : réalisée, en attente de validation. UX-E03 (budget et capacité) n'a pas de fiche : non fusionnée, remplacée par UX-E04.
- `technique/` : 1 epic, 8 features, **à faire**. **TECH-E01 Qualité, dette technique et mise au point** (`backlog/technique/E01-qualite-et-mise-au-point/` ; complexité cognitive et imbrication Sonar, sémantique ARIA du front, montée Nuxt 4, recette sur la stack complète, journal des anomalies à l'écran, pilotage des passes Sonar vers la note A, dette de l'audit et alignements documentaires). Hors lots fonctionnels.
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
