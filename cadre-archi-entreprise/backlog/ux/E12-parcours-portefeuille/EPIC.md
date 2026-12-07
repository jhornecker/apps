# UX-E12 · Parcours portefeuille simplifié

> **Décidé par le porteur le 7 décembre 2026**, à partir de l'analyse des doublons Roadmap / Planification / Priorisation et Budget / Arbitrage. Raffinage et maquette en L0 (branche `lot/UX-E12-L0`, à partir de `epic/UX-E05-refonte-adherences`). **Maquette validée par le porteur le 7 décembre 2026 (« je valide tout »)**, y compris la proposition sur la source de la vue Capacitaire (Q17). **Rien n'est développé** (0 feature sur 8).

**Méthode** : pas d'ADR, les décisions sont écrites ici et dans les features ; maquette HTML validée avant tout écran ; une idée nouvelle se note en une ligne ; on construit le nouveau avant de retirer l'ancien.
**Maquette** : `docs/maquettes/parcours-portefeuille/index.html` (7 écrans), captures dans `docs/maquettes/parcours-portefeuille/captures/`.
**Source** : analyse « Doublons Roadmap / Planification / Priorisation et Budget / Arbitrage » du 7 décembre 2026 (document de discussion, hors dépôt) ; `backlog/ux/vision-pilotage-portefeuille.md` ; `backlog/ux/E04-campagne-budgetaire/EPIC.md`.

## Constat

Les deux parcours ont évolué séparément. Le vrai danger : **une initiative peut avoir deux dates de démarrage**. La Planification place les lots au trimestre dans un scénario ; l'Arbitrage enregistre `demarrage`, que le budget utilise ; rien ne relie les deux. Autres doublons : deux vues de capacité qui ne calculent pas pareil (jours-homme par squad, ETP tirés du budget) ; la priorité modifiable à deux endroits mais le rang seulement dans la Priorisation ; trois façons de dire « c'est dans le plan » (P1 classée, scénario élu, retenue en campagne) ; trois décisions de comité (`priorise`, `elit`, `arbitrage_budgetaire`) ; deux listes de photos (clichés de roadmap et snapshots de budget).

## Décisions du porteur (7 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Priorisation | **La page Priorisation est supprimée.** Prioriser, c'est le travail de l'Arbitrage. Sans l'extension Budget, tout se saisit dans la fiche de l'initiative, priorité comprise. |
| D2 | Rang et classement | **Le rang et le classement des P1, et la décision de comité `priorise`, sont supprimés, sans migration.** Il n'y a aucun historique : les seeds sont régénérés. La notation WSJF reste dans l'onglet Valeur. |
| D3 | Date | **Une initiative a une seule date de démarrage.** Fixer l'initiative dans la campagne, c'est fixer la date de l'initiative. On peut toujours la décaler, depuis la campagne ou depuis la fiche : c'est la même donnée. |
| D4 | Planification et scénarios | **Les pages Planification et Scénarios sont supprimées, ainsi que le vote d'un scénario (`elit`).** Les scénarios sont à reconsidérer plus tard, sous une autre forme, si le besoin revient. Le découpage en lots se fait dans la fiche de l'initiative : un trimestre par lot, une équipe facultative. Un lot placé avant le démarrage de l'initiative déclenche une alerte, sans blocage. |
| D5 | Capacité par squad | La vue de capacité en jours-homme par squad sort du parcours de décision : le « ça rentre » se fait en ETP dans Planifier. Elle reviendra peut-être plus tard, pour voir comment les équipes se répartissent le travail. |
| D6 | Roadmap | **La Roadmap devient une vue en lecture seule**, résultat des travaux en amont, pour consulter. Vision simple (une barre par initiative, depuis sa date de démarrage) et vision détaillée (les lots par trimestre). Sans Budget, elle montre les initiatives par priorité. |
| D7 | Snapshots | Un snapshot sert à **figer un exercice budgétaire**. On garde une seule liste, celle du budget ; les clichés de roadmap sont supprimés. |
| D8 | Campagne | Le parcours de campagne reste **Arbitrer → Planifier → Clôturer**. Il n'y a pas d'étape « Répartir » : le découpage se fait dans les initiatives. |

### Réponses du porteur à la revue de la maquette (7 décembre 2026)

| N° | Question | Réponse |
| --- | --- | --- |
| R1 | Vues « Dépendances (métro) » et « Capacitaire » de la Roadmap (Q7) | **Gardées, en lecture seule** : « le travail se fait dans la vue budget ou dans les initiatives ; vue en lecture seule du travail en amont ». L'interrupteur devient Simple / Détaillée / Dépendances / Capacitaire. |
| R2 | Décaler une initiative (Q3) | **Oui**, ses lots datés se décalent du même nombre de trimestres. |
| R3 | Lot sans trimestre (Q4) | **Oui**, il se place juste après le lot précédent. |
| R4 | Export pptx (Q8) | **Gardé, vision simple seulement** pour le moment. |
| R5 | Taille du WSJF (Q14) | **Oui**, saisissable dans l'onglet Valeur. |
| R6 | Anciennes adresses (Q12) | **Supprimées, sans redirection** : rien n'a encore été livré. |
| R7 | Équipe d'un lot (Q5) | **Texte court, avec en suggestion les équipes déjà saisies** (« oui, faisons simple »). |
| R8 | Source du Capacitaire (Q17) et maquette | **« Je valide tout »** : les ETP issus de Planifier, sans recalcul, plus les lots par équipe. |

## Ce qui est supprimé

Relevé dans le code de `epic/UX-E05-refonte-adherences` (chemins relatifs à `packages/`).

| Quoi | Où | Feature |
| --- | --- | --- |
| Entrées de menu Planification, Priorisation, Scénarios, Capacité | `front/utils/menu.ts:18, 19, 24, 34` ; type `scenario` dans `RUBRIQUE_PAR_TYPE` (l. 48) | F08 |
| Page Priorisation (509 lignes) | `front/pages/priorisation.vue` | F07 |
| Page Planification (607 lignes) | `front/pages/planification.vue` | F05 |
| Page Scénarios et fiches de scénario | `front/pages/scenarios.vue` | F05 |
| Page Capacité (paramètres et charge des squads) | `front/pages/capacite.vue` | F05 |
| Classement des P1 : brouillon, validation, proposition et rédaction par l'assistant | `application/src/securite/permissions.ts:64-68` (`lirePriorisation`, `enregistrerBrouillonPriorisation`, `validerBrouillonPriorisation`, `proposerClassement`, `redigerPriorisation`) ; `application/src/commandes/priorisation.ts`, `priorisation-effet.ts` ; `application/src/requetes/priorisation.ts` | F07 |
| Champ `rang` de l'initiative | `domaine/src/objets/initiative.ts:117` ; tri de la grille par rang (`domaine/src/budget-arbitrage.ts:181-182`) ; règle « une P1 classée ne descend que par décision » (`application/src/commandes/priorite.ts:57-59`) | F07 |
| Lien `priorise`, type de décision `priorisation` | `domaine/src/liens.ts:62`, `couples.ts:34`, `decisions.ts:23, 49, 157-159`, `objets/decision.ts:14` | F07 |
| Scénarios : objet, placements, statuts, élection | `domaine/src/objets/scenario.ts`, `scenarios.ts`, `compositions.ts` ; `permissions.ts:77-81` (`creerScenario`, `placerLot`, `retirerPlacement`, `changerStatutScenario`, `proposerElection`) ; `application/src/commandes/scenarios.ts`, `scenarios-sync.ts`, `compositions.ts` ; `requetes/scenarios.ts`, `compositions.ts`, `planification.ts` | F05 |
| Lien `elit`, type de décision `planification` | `domaine/src/liens.ts:47`, `couples.ts:33`, `decisions.ts:52, 126-127` | F05 |
| Création d'un scénario par le chat | `application/src/chat/creation.ts:133` | F05 |
| Capacité calculée sur un scénario (verdict, lissage, comparaison, import et export xlsx des charges) | `domaine/src/capacite-moteur.ts`, `capacite-squads.ts`, `capacite.ts:53` (`CLES_CAPACITE_SCENARIO`) ; `application/src/requetes/capacitaire.ts`, `capacite-contexte.ts`, `capacite.ts` ; `commandes/capacite.ts`, `capacite-echanges.ts`, `lissage.ts` | F05 |
| Clichés de roadmap | `permissions.ts:87-90` (`creerCliche`, `listerCliches`, `lireCliche`, `comparerAvecCliche`) ; `application/src/commandes/cliches.ts`, `requetes/cliches.ts` ; `domaine/src/cliches.ts:78-87` (contenu roadmap) ; geste de `front/pages/roadmap.vue:167` | F06 |
| Étape de migration `scenarios_reference` | `adaptateurs/fichiers/src/migration.ts:240-242, 528` | F05 |
| Seeds | `seeds/referentiel/scenarios/` (11 scénarios), `decisions/DEC-011.md` (priorisation, liens `priorise`), `decisions/DEC-013.md` (planification, lien `elit`), le champ `rang` de 10 initiatives | F05 (scénarios, `DEC-013`), F08 (le reste). **Correction (L3, V1) : `cliches/CLI-2026-01.md` est un snapshot de budget (ouverture 2027), pas un cliché de roadmap : il est gardé et régénéré sans partie roadmap (F06), et n'est plus à supprimer en F08.** |

**Ce qui en dépend** : les routes de l'API et les droits (`permissions.ts`) ; l'export pptx de la roadmap (`application/src/requetes/exporter-roadmap.ts`, service `services/rendu-python/rendu/roadmap.py`) ; les tests de ces écrans et commandes ; les seeds. Le serveur MCP n'a aucun outil propre à ces écrans : il perd seulement le type `scenario`.

**Point important.** Aujourd'hui, les dépendances, les adhérences, les portes et l'onglet Lots lisent les dates des lots dans le **scénario élu** du portefeuille (`application/src/requetes/validation.ts:133`, `requetes/lire-lots.ts:81`, `requetes/roadmap-vues.ts:55`). **F02 les remplace par des dates lues sur l'initiative et ses lots.** C'est pour ça qu'elle passe en premier, avant tout retrait.

## Ce qui est gardé

- La campagne Arbitrer → Planifier → Clôturer et ses vues (simplifiée, budget, capacitaire en ETP, lissage), inchangées.
- Les snapshots de budget (une seule liste) et la décision `arbitrage_budgetaire`.
- La priorité (`priorite`, P1 à P4) et le WSJF (`wsjf`), désormais saisis dans l'Arbitrage, l'onglet Valeur et la fiche.
- L'onglet Planning de la fiche, qui modifie les mêmes dates (Q15).
- La date souhaitée (`dateSouhaitee`), comme demande avant arbitrage (Q2).
- L'alerte du Flash sur le nombre de P1 (Q11).

## Features et lots

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E12-F01](UX-E12-F01-date-unique-de-demarrage.md) | Une seule date de démarrage, fixée par la campagne ou la fiche | domaine, application, API, front (fiche, campagne) |
| [UX-E12-F02](UX-E12-F02-lots-dates-dans-l-initiative.md) | Lots datés dans l'initiative (trimestre, équipe facultative, à la suite, décalage, alerte) ; dépendances, adhérences et portes lues sur l'initiative | domaine, application, API |
| [UX-E12-F03](UX-E12-F03-roadmap-en-lecture-seule.md) | Écran : Roadmap en lecture seule (Simple, Détaillée, Dépendances, Capacitaire ; sans Budget, par priorité ; export pptx de la vision simple) | application, API, rendu, front |
| [UX-E12-F04](UX-E12-F04-onglet-lots-de-la-fiche.md) | Écran : onglet Lots de la fiche initiative (trimestre, équipe, alerte) | front |
| [UX-E12-F05](UX-E12-F05-retrait-des-scenarios-et-de-la-planification.md) | Retrait des scénarios, de la Planification, de la page Capacité et du vote `elit` | domaine, application, API, front, fichiers |
| [UX-E12-F06](UX-E12-F06-retrait-des-cliches-de-roadmap.md) | Retrait des clichés de roadmap : une seule liste, les snapshots du budget | domaine, application, API, front |
| [UX-E12-F07](UX-E12-F07-retrait-de-la-priorisation.md) | Retrait de la Priorisation, du rang, du classement et de `priorise` ; taille WSJF dans l'onglet Valeur | domaine, application, API, front |
| [UX-E12-F08](UX-E12-F08-menu-et-adresses.md) | Menu simplifié, anciennes adresses supprimées sans redirection, seeds régénérés | front, seeds |

### Lotissement

| Lot | Features | LLD | Contenu et pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | F01, F02 | **oui** : [`UX-E12-L1-LLD.md`](UX-E12-L1-LLD.md) (types, règles pures, use cases, lecteurs de dates, tests), commun à F01 et F02 | La date unique et les lots datés : le contrat commun, en séquence. Les lecteurs du scénario élu basculent sur l'initiative. Les scénarios, la Planification et la Priorisation restent en place et compilent. |
| L2 | F03, F04 | **oui** : [`UX-E12-L2-LLD.md`](UX-E12-L2-LLD.md) (requête de la Roadmap, sortie zod, export, onglet Lots), commun à F03 et F04 | Les deux écrans sur le contrat de L1 : la nouvelle Roadmap et l'onglet Lots. Avancement : back (d23d61f, 1a37560, 6403b9e), front Roadmap (5620491), onglets Lots et Planning (e5e667e) faits ; reste la capture comparée à la maquette et l'audit. |
| L3 | F05, F06 | **oui** : [`UX-E12-L3-LLD.md`](UX-E12-L3-LLD.md) (il remplace et corrige la liste de retrait ci-dessus : déplacements, ordre des retraits, contrats, tests) | Retrait des scénarios, de la Planification, de la page Capacité et de la capacité sur scénario, des clichés de roadmap et du lien `elit`. Menu : Planification, Scénarios, Capacité et le groupe Capacité sortent (la Priorisation reste jusqu'à L4) ; seeds régénérés pour ce que L3 retire. Avancement : **L3 fait** (back : 6b43671, f0018f3, 04fb1e9, 7cd399d ; front : pages, menu et textes, types d'objet et de décision, documentation). Écarts à l'EPIC : seeds et menu avancés de L4 à L3 (C7, C8). Reste en une ligne, hors lot : `estSnapshot`, `ClicheBudget` et `snapshot_sans_budget` deviennent toujours vrais / jamais émis (V3). |
| L4 | F07, F08 | non | Retrait de la Priorisation, menu final, régénération des seeds. |

On construit le nouveau (L1, L2) avant de retirer l'ancien (L3, L4). Un lot à la fois sur la branche d'épique ; chaque commit passe seul `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`.

## Questions

Les questions répondues par le porteur portent sa réponse (R1 à R8). Les autres gardent la proposition, **par défaut, à confirmer**.

1. **Champ de la date** (par défaut, à confirmer) : `demarrage` fait aujourd'hui partie des champs Budget (`domaine/src/budget.ts:138`, `CLES_BUDGET_INITIATIVE` l. 153). Il passe dans les champs de base de l'initiative, avec le même nom et la même clé de fichier, sans migration (F01).
2. **Date souhaitée** (par défaut, à confirmer) : `dateSouhaitee` reste, comme demande. Une initiative sans démarrage s'affiche « À dater » sous la Roadmap.
3. **Décaler une initiative** : **R2**, ses lots datés se décalent du même nombre de trimestres.
4. **Lot sans trimestre** : **R3**, juste après le lot précédent (« à la suite »).
5. **Équipe d'un lot** : **R7**, texte court, avec en suggestion les équipes déjà saisies dans le portefeuille.
6. **Roadmap avec Budget** (par défaut, à confirmer) : les initiatives retenues et projetées de l'exercice, rangées par portefeuille ; une case « afficher les non retenues ».
7. **Vues Dépendances et Capacitaire** : **R1**, gardées en lecture seule. Une dépendance non tenue reste aussi signalée par un badge dans les visions Simple et Détaillée.
8. **Export pptx** : **R4**, vision simple seulement.
9. **Page Capacité** (par défaut, à confirmer) : retirée. L'extension Capacité ne sert plus qu'à la vue en ETP de Planifier et au Capacitaire de la Roadmap ; ses données restent dans les fichiers.
10. **Types de décision** (par défaut, à confirmer) : `priorisation` et `planification` sont supprimés de `TypeDecision`.
11. **Alerte du Flash sur le nombre de P1** (par défaut, à confirmer) : gardée ; son lien mène à l'Arbitrage, ou à la liste des initiatives sans Budget.
12. **Anciennes adresses** : **R6**, supprimées, sans redirection.
13. **Priorité sans Budget** (par défaut, à confirmer) : elle se change dans l'en-tête de la fiche initiative.
14. **Taille du WSJF** : **R5**, saisissable dans l'onglet Valeur.
15. **Onglet Planning de la fiche** (par défaut, à confirmer) : gardé ; il modifie les mêmes dates.
16. **Ancien référentiel** (décision D2) : aucun code ne reprend un ancien référentiel ; on régénère les seeds.
17. **Source du Capacitaire** : **R8**, validé. Il lit les ETP de Planifier pour la campagne annuelle de l'exercice affiché, sans nouveau calcul (même lecture que `front/components/budget/roadmap/CampagneCapacitaire.vue:32`), et montre dessous un tableau du nombre de lots par équipe et par trimestre, sans charge. Sans Budget ou sans extension Capacité, il ne montre que ce tableau.

## Ce que l'epic ne prend pas

- Les scénarios sous une autre forme : à reconsidérer plus tard, si le besoin revient.
- La répartition du travail entre équipes en jours-homme (ancienne charge des squads) : peut-être plus tard (D5).
- L'export pptx des visions Détaillée, Dépendances et Capacitaire (R4).

## Conventions à mettre à jour au fil des lots

- L1 : `typage.md` (`demarrage` dans les champs de base, `demarrage` et `equipe` du lot, alerte `lot_avant_demarrage`), `stockage.md` (aucune migration, clés omises tant que nulles).
- L2 : `front-nuxt.md` (Roadmap en lecture seule, onglet Lots).
- L3 : `stockage.md` (dossiers `scenarios/` et `compositions/` retirés, cliché = snapshot d'exercice, étape `scenarios_reference` retirée), `typage.md` (types d'objet et de décision, lien `elit`, `Cliche`), `front-nuxt.md` (menu, anciennes adresses en 404) ; `architecture.md` : vérifié, aucune liste de ports ni de requêtes retirés à corriger.
- L4 : `typage.md` (`rang`, `priorise`, types de décision retirés), `front-nuxt.md` (menu), `seeds/README.md`.
