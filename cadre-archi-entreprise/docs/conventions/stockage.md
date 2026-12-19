# Stockage et index

## Référentiel : un répertoire de fichiers `.md`

- Un fichier par objet : en-tête YAML (front matter) + corps markdown.
- Un dossier par type : `initiatives/`, `decisions/`, `regles/`, `gaps/`, `enjeux/`, `capacites/`, `applications/`, `nc/`, `instances/`, `exercices/` (extension Budget, UX-E04 : un fichier `EXE-AAAA.md` par exercice, aucune migration, champs budget des initiatives omis tant que vides), `cliches/` (snapshots d'exercice budgétaire, documents écrits une fois, jamais indexés ; depuis UX-E12-L3, plus de `scenarios/` ni de `compositions/` : un tel dossier resté dans un référentiel n'est ni lu, ni exporté, ni supprimé par le code ; ADR projet historique `docs/adr/ADR-PROJET-scenarios-compositions-et-cliches.md`) (avant L4-E07 : `adr/` et `revues/`, migrés par `pnpm migrer`, ID conservés ; voir `docs/adr/ADR-PROJET-id-decisions-et-instances.md`).
- `documents/<ID>/` pour les pièces jointes, `parametrage/` pour schémas d'affichage, thèmes, notifications, prompts.
- **Pas de Git** dans le référentiel.

## Écriture

- **Atomique** : écrire un fichier temporaire dans le même dossier, puis `rename`.
- Avant chaque écriture, copier la version courante dans `_historique/<ID>/<date ISO>-<utilisateur>.md`.
- **Note d'écriture (UX-E04-F03)** : une écriture peut porter une note `{ action, motif, snapshot }` (use case qui écrit, motif libre, snapshot restauré : renseigné seulement par les anciennes restaurations, retirées par RV33). Elle est rangée avec la version archivée dans un **fichier compagnon** `_historique/<ID>/<ref>.note.yaml` (création exclusive, même verrou, mêmes contrôles de liens symboliques), jamais dans le fichier de l'objet. Pas d'archive (doublon de contenu) : pas de note. Compagnon illisible ou invalide : `note: null`, jamais d'erreur. Une version « hors application » n'a jamais de note. L'export complet emporte les compagnons.
- Fichiers modifiés hors application : l'adaptateur fournit un observateur (`chokidar`, `ObservateurFichiers`), **pas encore branché au démarrage** (constat de l'audit global du 4 décembre 2026). En attendant, l'index n'est reconstruit qu'au démarrage, et la version « hors application » est marquée dans l'historique à la prochaine écriture du même objet. En cas d'écritures simultanées, la dernière gagne ; l'autre reste dans l'historique.
- L'ordre des clés YAML est stable (ordre du schéma) pour des fichiers lisibles et comparables.

## Migration du référentiel

- `pnpm migrer <répertoire> [--a-blanc] [--index <fichier>]` fait passer un référentiel existant au modèle courant : idempotente, écriture atomique avec historique par le dépôt, index reconstruit à la fin. `--a-blanc` liste les changements sans rien écrire.
- Le journal de chaque passage est écrit dans `_migrations/<AAAA-MM-JJTHH-MM-SS>.json` (objets modifiés, renommés, ignorés, en erreur, à saisir ; jamais de contenu d'objet). `_migrations/` est ignoré par l'observateur et l'index.
- Les étapes sont un tableau ordonné (`ETAPES_MIGRATION`) : chaque epic ajoute la sienne (L4-E01 : initiatives ; L4-E07 : décisions et instances ; L4-E08 : scénarios « référence » (`scenarios_reference`, étape retirée par UX-E12-L3 avec les scénarios) ; L4-E10 : cycle de validation (`validation`) ; L4-E02 : dépendances (`dependances`) ; L4-E03 n'ajoute aucune étape : aucun fichier existant ne porte de lien `adherence` ; L4-E05 : priorisation (`priorisation`, étape retirée par UX-E12-L4 : aucune migration, une initiative qui porte `rang:` est refusée à la lecture par le schéma strict et le référentiel doit être régénéré ou corrigé à la main) ; UX-E08 : notes sur 5 (`valeur_sur_5`, section « Valeur des initiatives ») ; suppression des dérogations (`sans_derogation`, section ci-dessous)).
- L5-E01 (Capacité) n'ajoute **aucune étape** : tous ses champs (`taille`, `charge_jh`, `confiance`, `accompagnement_pct`, `charge_transverse` sur l'initiative et le lot ; `squads` sur le scénario, retiré avec lui par UX-E12-L3 ; ces champs restent dans les fichiers, sans écran ni calcul depuis UX-E12-L3 : la page Capacité et la capacité calculée sur scénario sont retirées) sont facultatifs et **omis du fichier tant qu'ils sont vides** ; ADR projet `docs/adr/ADR-PROJET-capacite.md`.
- À lancer API arrêtée : une écriture concurrente suit la règle « dernière gagnante, l'autre dans l'historique ».

## Export complet (L4-E06)

- Le référentiel s'exporte en une archive zip relisible sans l'outil (commande `exporterReferentiel`, architecte, journalisée) : même arborescence que le répertoire (types, `cliches/`, `_historique/`, `_corbeille/`, `documents/`, `parametrage/`), `manifeste.yaml` (version, date, objets par type, SHA-256) et `LISEZMOI.md`. Restaurer = extraire et pointer `CADRE_REFERENTIEL` dessus.
- Exclus : index SQLite, conversations du chat, traces IA, zone de préparation, `_migrations/`, fichiers cachés et temporaires, liens symboliques.

## Snapshots de la campagne budgétaire (UX-E04-F04)

- Un snapshot est un **cliché** (`cliches/`, document écrit une fois). Aucune migration : les champs ajoutés ont des défauts, un cliché d'avant reste valide. **Depuis UX-E12-L3, un cliché n'est plus que le snapshot d'un exercice budgétaire** : la partie « roadmap » (`composition`, `etat`, `simules`, `non_arbitres`, `portefeuilles`, `initiatives`, `verdicts`) est retirée et `budget` est requis ; un fichier d'avant qui porte encore cette partie est rejeté par le schéma strict, sans exception (pas de migration, les seeds sont régénérés).
- Champs ajoutés au cliché (en `snake_case`) : `horodatage` (instant ISO de la prise ; nul pour un cliché d'avant, `date` fait foi), `nature` (`manuel`, `ouverture_exercice`, `avant_restauration` (ancien, lu seulement), `cloture_exercice`, `cloture_campagne`, `projection_periode` (F15) ; `manuel` par défaut), `officiel` (snapshot d'ouverture ou de clôture d'exercice), `restaure` (snapshot restauré, pour un ancien snapshot `avant_restauration`) et `budget` (**contenu budget** : enveloppes et champs budget des initiatives ; requis).
- **Snapshots automatiques** : pris sans geste de l'utilisateur à l'ouverture d'un exercice (cliché officiel).
- **Restauration retirée (RV33, lot L7)** : plus de commande `restaurerSnapshot` ni de snapshot « avant restauration ». Les anciens clichés `avant_restauration` et les notes `restaurerSnapshot` restent lisibles, sans migration.
- **« Acté » est déduit, jamais stocké dans le cliché** : un snapshot est acté quand une décision de type `arbitrage_budgetaire` le référence (`arbitrage_budgetaire.snapshot`). Le champ `arbitrage_budgetaire` de la décision est omis du fichier tant qu'il est nul.
- **Purge non implémentée** : les snapshots sont conservés sans limite ; la règle de purge (ni officiels ni actés) reste à fixer. L'écran l'annonce.

## Étalement, ajustement et annotation d'arbitrage (UX-E04-F06, F07, L6)

- Aucune migration. Étaler écrit `etalement` (`{ exercice, build }`, euros entiers) ; ajuster (L6, hausse ou baisse, commande `acterAjustement`) écrit `coutTotalAlloue` (entier, sans plafond : il peut dépasser le demandé) et `etalement.build` quand l'initiative est étalée ; le coût demandé et les sous-enveloppes ne sont jamais touchés. L'écart s'impute **au prorata** du build de l'exercice et du report (la part antérieure reste figée) ; le report est le reste, il n'est jamais stocké, pas plus que le rythme et la durée effective. Les anciennes notes d'écriture `acterReduction` restent lisibles.
- Nouvelle clé de l'initiative : `annotation_arbitrage` (texte brut, 500 caractères au plus), placée après `transverses_pct`, **omise du fichier tant qu'elle est vide**. Tracée par l'historique (`CHAMPS_SUIVIS`), masquée avec l'extension Budget (`CLES_BUDGET_INITIATIVE`), non figée dans les snapshots (le snapshot fige montants et priorités).

## Liens, commentaires, pièces jointes

- Les liens sont dans l'en-tête de l'objet **source**, sous `liens`.
- Les commentaires sont dans l'en-tête de l'objet, sous `commentaires`.
- Les pièces jointes restent sur disque ; l'objet les référence sous `pieces_jointes`.

## Index SQLite (dérivé, jetable)

```sql
CREATE TABLE objets (id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL, path TEXT NOT NULL, maj TEXT NOT NULL);
CREATE TABLE liens (source TEXT NOT NULL, cible TEXT NOT NULL, type TEXT NOT NULL, data BLOB,
                    PRIMARY KEY (source, cible, type));
CREATE INDEX liens_cible ON liens(cible, type);
ALTER TABLE objets ADD COLUMN statut TEXT GENERATED ALWAYS AS (data ->> '$.statut') VIRTUAL;
CREATE INDEX objets_type_statut ON objets(type, statut);
CREATE VIRTUAL TABLE recherche USING fts5(id, titre, corps);
```

- `data` en **JSONB** (SQLite ≥ 3.45) : tout l'en-tête sauf `liens`.
- Un champ filtré souvent devient une colonne générée, sans migration des données.
- L'index se reconstruit entièrement au démarrage et via la commande `Reindexer` ; il n'est jamais la source de vérité.
- Navigation : fiche = objet + voisins directs (liens sortants et entrants) ; parcours longs uniquement dans des vues nommées (Flash, matrice des gaps, ADR en attente).

## TJM interne et externe dans le Paramétrage (UX-E34, LLD `docs/lld/tjm-parametrage.md`)

- `parametrage/portefeuilles.yaml` gagne la clé `tjm: { interne, externe }` (interne 700 par défaut, externe omis tant qu'il n'est pas saisi) et, sur chaque entrée de `portefeuilles` et d'`equipes`, `tjm_interne` et `tjm_externe` (**omis tant qu'ils sont nuls** : la valeur vide hérite). Même file d'écriture que les portefeuilles et les équipes ; port `EcrivainTjm` (valeur nulle : clé retirée du fichier, reste du fichier intact). Pas d'historique de version (règle de `parametrage/`).
- `exercices/EXE-AAAA.md` : `tj_interne` et `portefeuilles[].tj` n'existent plus ; la clé `tjm_fige` (`{ global, portefeuilles, equipes, le, raison }`, omise tant qu'elle est nulle) s'écrit après `cout_integration_etp_jours`. Elle est posée par la clôture de l'exercice (`raison: cloture`, dans la même écriture) et par la conversion (`raison: conversion`) ; N+1 naît sans elle et hérite du Paramétrage. Historique : `tjmFige` est un champ suivi (`CHAMPS_SUIVIS`). Note d'écriture `heriterTjmExercice` (retire la photo d'un exercice ouvert).
- Lecture tolérante et étape de migration `tjm_parametrage` : lots suivants (adaptateur fichiers).

## Passage d'exercice (UX-E04-F10)

- Aucune migration. `exercice.reprise` (`{ depuis, runExistantReconduit, runBascule[] }`) est nul par défaut et **omis du fichier** ; il trace l'exercice d'origine et le run basculé. Il est suivi par l'historique.
- Nature de cliché ajoutée : `cloture_exercice` (cliché officiel pris sur N avant le passage). Le libellé se compose à l'écran (`budget.snapshot.nom_cloture`).
- Les engagés reconduits ne sont pas copiés : ils se calculent (RG-BUD-18). Un étalement posé sur un exercice antérieur est conservé et figé (RG-PAS-06).

## Campagnes de l'exercice et retenue par campagne (UX-E04-F11, F12)

- Aucune migration. Clés de l'exercice **omises tant qu'elles sont vides** : `campagnes` (liste vide), `portefeuilles` d'une campagne (vide : l'annuelle n'en porte jamais). La clé `cadence` d'une ligne de `portefeuilles` (lot L7) est retirée en L9 : **ignorée à la lecture** d'un fichier qui la porte encore, jamais réécrite. Une campagne s'écrit `{ periode, portefeuilles, etat }`, rangée dans l'ordre des périodes (annuelle, T1 à T4, S1, S2).
- Clé de l'initiative `campagne_retenue` (`EXE-2027-T1`), placée après `annotation_arbitrage`, omise tant qu'elle est nulle (règle des clés budget vides), masquée avec l'extension Budget, suivie par l'historique. Elle est **figée dans le snapshot** (lecture et comparaison) et omise du cliché quand elle est nulle : un snapshot d'avant reste identique.
- Notes d'écriture : `ouvrirCampagne`, `ajouterPortefeuilleACampagne`, `annulerOuvertureCampagne`, `rouvrirCampagne` (avec le motif facultatif) sur l'exercice ; `retenirDansCampagne`, `retirerDeCampagne`, `reprendreEngagees` sur l'initiative.
- L'historique déplie `campagnes` par période (`etat`, `portefeuilles`).

## Reste à faire (UX-E04-F14)

- Aucune migration. Clé de l'initiative `reste_a_faire` (`{ exercice, arrete, passe: [{ trimestre, montant }], features_livrees_pct }`), placée après `campagne_retenue`, **omise tant qu'elle est nulle**, masquée avec l'extension Budget, suivie par l'historique (résumée par son trimestre d'arrêt). Seul le passé figé est écrit ; le reste à faire se déduit du coût total alloué et de la durée.
- Une revue écrit en une fois `reste_a_faire`, `duree_trimestres`, `etalement` (annulé) et, si le coût revu diffère du coût alloué d'au moins un euro, `cout_total_alloue`. Note d'écriture `reviserResteAFaire` avec le motif facultatif.
- Figée dans le snapshot depuis F15 (`reste_a_faire` d'une initiative figée, omis tant qu'il est nul). Les calculs de période (F13) ne stockent rien.

## Notation des applications (UX-E10-L1)

- Aucune migration. Clés de l'application **omises tant qu'elles sont vides** (`sansNotationVide`) : `criteres` (seuls les critères renseignés), `nombre_utilisateurs`, `retenue_sante`, `retenue_adequation`, `revue_notation_le`. Clés de l'initiative et du lot omises tant que nulles : `livree_le`, `livre_le`. Une application notée avant l'epic prend la date de dernière modification de sa fiche comme date de revue (EPIC Q4), sans migration : cette date est figée dans `revue_notation_le` à la première écriture de l'application qui ne la pose pas elle-même.
- Notes d'écriture : `renseignerCriteres`, `retenirNotes` (avec les motifs), `marquerNotationRevue` sur l'application. Aucune commande n'écrit un autre objet pour un signal « à revoir » : les signaux sont calculés à la lecture.
- `parametrage/notation.yaml` : seuils de la notation (un seuil manquant ou un fichier absent vaut le défaut du domaine ; un fichier invalide ou illisible rend les défauts et une erreur, jamais d'exception, et n'est jamais écrasé : `yaml_invalide`) et `modifications` (instant, auteur, motif, seuils posés ; 50 au plus, la plus récente en tête). Écrit par `modifierSeuilsNotation` (architecte) : partiel fusionné dans la file d'écriture, écriture atomique.

## Clôture de campagne (UX-E04-F15)

- Aucune migration. Clé `cloture` d'une campagne (`{ le, par, snapshot, projection, decision, seance, bilan }`, bilan en euros entiers), **omise tant qu'elle est nulle** : posée par `cloturerCampagne` ou `cloturerExercice`, retirée par `rouvrirCampagne` (l'ancienne reste dans `_historique/`). Une campagne clôturée avant L9 n'en a pas : sa base se calcule.
- Cliché : `budget.campagne` (`{ campagne, bilan }`) et `reste_a_faire` d'une initiative figée, omis tant qu'ils sont nuls. Deux clichés par clôture de période (`cloture_campagne`, `projection_periode`, même photo) ; un cliché officiel `cloture_exercice` à la clôture de l'annuelle, que le passage d'exercice réutilise (jamais de second cliché de clôture).
- Décision : `arbitrage_budgetaire.campagne` et `ecart_atterrissage` omis tant qu'ils sont nuls ; le motif de l'écart est dans le corps (`## Motif de l'écart`).
- Notes d'écriture `cloturerCampagne`, `cloturerExercice` (avec le motif facultatif) sur l'exercice. L'historique déplie `cloture` par période, résumée par l'ID de la décision.
- Écriture composite : décision, exercice, snapshot final, projection ; un échec défait l'exercice (réécrit seulement s'il a changé sur disque : aucune version d'historique en trop) puis la décision (retirée même si seule son indexation a échoué) ; un cliché déjà écrit (non acté, même photo) est réutilisé en rejouant.

## Référentiel des technologies et endoflife.date (UX-E10-L2)

- Aucune migration. Dossier `technologies/`, un fichier `TEC-NNN.md` (exporté avec les autres types). Clés : `categorie`, `produit_endoflife` (omis si nul), `versions` ; dans une version, les clés nulles ou fausses sont omises (`sortie`, `fin_support_actif`, `fin_securite`, `support_etendu`, `lts`, `derniere_version`, `sans_calendrier`, `fin_atteinte`, `support_actif_termine`, `support_etendu_termine`, `motif`, `position`, `valeur_source`, `synchronisee_le`, `fin_modifiee_le`). Lien de l'application : `{ type: utilise, cible: TEC-001, versions: ['22'] }`.
- Notes d'écriture : `modifierTechnologie`, `enregistrerVersion` (avec le motif), `positionnerVersion`, `retirerVersion`, `synchroniserTechnologies`. Aucune écriture croisée : une fin modifiée est datée sur la version (`fin_modifiee_le`), le signal des applications est calculé à la lecture.
- `parametrage/notation.yaml` gagne `synchronisation_auto` (booléen, vrai par défaut, clé sœur des seuils ; écrit et tracé par `modifierSeuilsNotation`).
- `parametrage/synchronisation-technologies.yaml` : les 20 derniers passages (instant, auteur, produits lus ou en erreur, changements avec les applications concernées, nouvelles versions signalées), le plus récent en tête. Fichier invalide : `journal_invalide` (signalé par le planificateur, aucun passage), jamais d'exception, jamais écrasé. Écriture atomique, sérialisée.
- UX-E10-F15 : clé `suivi_endoflife: manuel` de la technologie, **omise tant qu'elle est nulle** (aucune migration). « Non rattachée » est calculé à la lecture. Note d'écriture `rattacherTechnologie`. La liste officielle des produits n'est jamais écrite : cache en mémoire de l'adaptateur.

## Adéquation de l'application (UX-E19)

- Aucune migration (Q3) : le dossier `evaluations/` n'est plus lu ni exporté ; les jeux de démo et les fixtures ont été réécrits au nouveau format.
- Clés de l'application, **omises tant qu'elles sont vides** : `conformite` (`verdicts`, `familles`, `globale`, `graphe`, `propositions_verdicts`), `avis_fonctionnel`, `avis_technique` (`{ texte, par, le }`), `revue_fonctionnel_le`, `revue_technique_le`.
- Schéma C1/C2 propre à l'application (UX-E22-F08) : pièce jointe `schema-<niveau>-<APP>.source.md`, même format que la source d'un schéma d'initiative (bloc `json` d'une `SourceSchema`, avec `fluxReferentiel` : empreintes des flux du référentiel connus à la dernière écriture) ; aucun pptx stocké ; aucune migration. Ce nom est refusé à un dépôt manuel sur une application.
- Notes d'écriture sur l'application : `noterAdequationFonctionnelle`, `noterAdequationTechnique` (une écriture par onglet ; rien de changé, avis compris : aucune écriture et la date ne bouge pas), `modifierGrapheApplication`, `importerGrapheMarkdownApplication`, `trancherContradictionApplication`, `validerGrapheApplication`, `ouvrirNcDepuisVerdict`, `proposerVerdictsApplication`, `retenirVerdictsProposesApplication`, `ecarterVerdictProposeApplication`.

## Note d'architecture et évaluation datée (UX-E10-L3) — retiré par UX-E19

> Section historique : plus de dossier `evaluations/` ni de lien `cite` (voir la section UX-E19 ci-dessus).


- Aucune migration. L'ancienne clé `architecture` de l'application (note de l'architecte, avis par famille) est retirée : la conformité à l'architecture vit dans `conformite` (UX-E19), omise tant qu'elle est vide.
- Dossier `evaluations/`, un fichier `EVA-NNN.md` (exporté avec les autres types). Lien `{ type: porte_sur, cible: APP-… }` posé à la création ; clés omises tant qu'elles sont nulles : `graphe_valide_le`, `graphe_valide_par`, `validee_le`, `validee_par`, et dans les éléments, échanges, contradictions et verdicts toute clé nulle. L'ADR des points à trancher porte `{ type: cite, cible: EVA-… }`. Une NC créée depuis une évaluation porte `source: evaluation`.
- Notes d'écriture : `noterArchitecture`, `evaluerFamilles` sur l'application (et `noterApplication`, ci-dessous) ; `modifierGraphe`, `importerGrapheMarkdown`, `trancherContradiction`, `validerGraphe`, `enregistrerVerdict`, `creerNcDepuisEvaluation`, `validerEvaluation` sur l'évaluation. Aucune écriture croisée : la note de niveau 3 et le signal `revue_architecture` se calculent à la lecture. Une évaluation validée ne change plus, sauf l'ID d'une NC créée depuis un écart, noté après chaque NC (une relance ne crée pas de doublon).

## Onglet Notation : écriture composite (UX-E10-L4)

- `noterApplication` (architecte) écrit **en une seule version** ce que l'onglet Notation enregistre : criticité, nombre d'utilisateurs, critères, note de l'architecte, avis des familles et choix de retenue des deux axes. Tout est revalidé avant l'écriture ; un refus n'écrit rien. La proposée se calcule sur les critères envoyés. Note d'écriture `noterApplication` (motif d'une note forcée). Rien de changé : aucune écriture.
- Les commandes unitaires (`renseignerCriteres`, `retenirNotes`, `noterArchitecture`, `evaluerFamilles`) restent pour le parc et la fiche.

## Valeur des initiatives (UX-E08-L1)

- Étape de migration **`valeur_sur_5`** (en fin d'`ETAPES_MIGRATION`) : dans `wsjf`, `valeur_metier`, `urgence` et `reduction_risque` passent de 1, 2, 3, 5, 8 à 1..5 (5 → 4, 8 → 5), la taille n'est pas touchée, `effet_levier: null` est ajouté. Décision et journal sur l'**en-tête brut** (`valeur_metier:8>5 … effet_levier:ajoute`) ; `ignore` (`sans_wsjf`, `deja_migree`), `erreur` (`note_hors_echelle`, fichier intact). Idempotente : la clé `effet_levier` présente dit « déjà sur 5 », jamais de second remappage.
- **Lecture tolérante** (`format.ts`) : un `wsjf` sans `effet_levier` est lu sur 5 (même correspondance), pour qu'une version archivée ou un référentiel non migré reste lisible ; le fichier est réécrit par la migration, ou sur 5 par toute écriture suivante (l'API doit tourner sur un référentiel migré). Une note hors de l'ancienne échelle (un 4 sans `effet_levier`) est refusée à la lecture (`fichier_invalide`), comme par la migration (`note_hors_echelle`). Une étape antérieure qui réécrit une initiative d'avant (cas d'un référentiel d'avant L4-E05) la passe donc aussi sur 5, sous son propre code de journal.
- Note d'écriture `noterValeur` (onglet Valeur : quatre notes, natures, valeur attendue, en une version). `noterWsjf` reste sans note.

## Propositions de l'assistant et import du parc (UX-E10-L6)

- Aucune migration. Clé de l'application `propositions_notation` et clé de l'évaluation `propositions_verdicts`, **omises tant qu'elles sont nulles** ; une nouvelle demande remplace le bloc (l'ancien reste dans `_historique/`). Une valeur retenue porte `provenance: assistant` ; une valeur importée `provenance: importe`.
- Notes d'écriture : `demanderPropositionsNotation`, `retenirPropositionsNotation`, `ecarterPropositionNotation`, `importerNotation` (une écriture par application) sur l'application ; `proposerVerdicts`, `retenirVerdictsProposes`, `ecarterVerdictPropose` sur l'évaluation. Le classeur importé n'est jamais stocké.

## Collecte en masse (UX-E11-L1)

- Aucune migration. Note d'écriture `importerCollecte` sur chaque objet créé ou mis à jour (initiative, application, lot via son initiative).
- Portefeuilles écrits par `creerPortefeuille` (paramétrage), jamais modifiés par l'import.
- Rien de changé dans une ligne : aucune écriture, aucune version d'historique (comparaison stable avant `enregistrer`).
- Le classeur déposé dans le chat reste avec la conversation (`F<n>`, comme tout fichier du chat) ; il est relu à la confirmation.

## Date de démarrage et lots datés (UX-E12-L1)

- Aucune migration : un fichier existant se relit sans changement. `demarrage` de l'initiative, `demarrage` et `equipe` d'un lot sont **omis du fichier tant qu'ils sont nuls** (`sansDatesVides`, comme `sansBudgetVide`) ; `demarrage` de l'initiative sort de la liste des clés Budget et s'écrit en tête de ses champs de planning.
- Note d'écriture `definirDemarrage` inchangée ; les lots décalés avec l'initiative sont écrits dans la même version.

## Saisie par l'assistant (UX-E13-L1 : F03)

- Aucune migration. La note d'écriture (fichier compagnon `.note.yaml`) gagne deux clés **facultatives**, **omises tant qu'elles sont nulles** : `canal` (`assistant`) et `saisie` (repère `<conversation>.<PRO-n>` de la proposition confirmée). Une note d'avant se relit sans changement (`canal` et `saisie` nuls). Posées par le code à chaque écriture d'une saisie confirmée (modification : chaque commande ; création : la version qui suit la création) ; l'auteur reste l'utilisateur.
- Les conversations et leurs propositions (dont `modification`) restent hors du référentiel et hors de l'export.

## Valeurs sans correspondance et création alignée (UX-E13-L2)

- Aucune migration. Les correspondances, les préalables et la carte de création vivent dans la conversation (hors référentiel, hors export) : une conversation d'avant se relit (`correspondances: []`, `prealables: []`, `creation: null`). Une correspondance n'écrit **rien** dans le référentiel ni dans le paramétrage.
- Un portefeuille créé par l'assistant l'est, à la confirmation, par `creerPortefeuille` dans `parametrage/portefeuilles.yaml`, comme à la main (le paramétrage n'a pas d'historique de version) ; aucune origine ne se crée par le chat. Les objets créés et complétés (priorité, démarrage) portent la note `canal: assistant` et le repère de la saisie dans chacune de leurs versions.

## Remplir depuis une source (UX-E13-L3)

- Aucune migration. La note d'écriture (fichier compagnon `.note.yaml`) gagne une clé **facultative**, **omise tant qu'elle est nulle** : `source` (`{ genre, nom }`, `nom` omis s'il est nul). Elle ne contient jamais le texte de la source. Une note d'avant se relit `source: null`.
- Les lectures (`SRC-n`), leurs extraits et la source des propositions vivent dans la conversation (hors référentiel, hors export). Le texte d'une source n'est jamais écrit dans le référentiel : seul un document déposé reste avec la conversation (`F<n>`), comme tout fichier du chat.
- Lecteur `txt` : UTF-8 strict, octet nul refusé, un passage par paragraphe (repère `§ n`). Un fichier d'un autre encodage est refusé (`illisible`), jamais deviné.

## Masse par segment (UX-E13-L4)

- Aucune migration, aucun nouveau fichier du référentiel. La masse (lignes figées, empreintes, valeurs cibles, bilan par ligne) vit dans la conversation, hors référentiel et hors export ; elle y est enregistrée par paquets de 100 lignes pendant l'application.
- Chaque objet écrit porte, dans sa note d'écriture, `canal: assistant` et `saisie: <conversation>.<PRO-n>` (le même repère pour tout le lot) ; pas de `source` pour un segment. Une version par objet et par application.
- Une application interrompue passe en `echec` (`masse_interrompue`) et peut être reprise 30 minutes, sur les mêmes valeurs cibles : un objet déjà à sa valeur cible est `inchangee`. Arrêtée par l'utilisateur (`arreterMasse`), elle passe en `echec` (`masse_arretee`), même reprise ; une masse `en_cours` sans progrès depuis 5 minutes (`progresLe` de la masse, daté à chaque paquet) est reprenable aussi.

## Suppression de la notion de dérogation (étape `sans_derogation`)

- Étape de migration **`sans_derogation`** (en fin d'`ETAPES_MIGRATION`), sur l'**en-tête brut** des décisions : R1 option d'arbitrage `deroger` → `assumer` ; R2 pour une décision `derogation` acceptée, les dépendances bloquantes de sa source passent `souhaitable` (justification `Écart assumé par <ID>.` si absente) ; R3 type `derogation` → `arbitrage`, lien `deroge` → `decide_pour` vers l'initiative de la source ; R4 `agit_sur` d'action `deroge` retiré ; R5 `a_saisir` quand la règle n'est pas déjà couverte par une NC acceptée (`ecart_a_relier`) ; R6 `a_saisir` `accepte_hors_adr` (lien `accepte` sur une décision qui n'est pas un ADR). Idempotente, à blanc possible, journal par codes et ID seulement ; un fichier sans trace ancienne n'est ni écrit ni journalisé.
- **Lecture tolérante** (`format.ts`, `conversations.ts`) : une version archivée ou un référentiel non migré se lit au modèle courant (type `arbitrage`, `decide_pour`, option `assumer`) ; une proposition de conversation d'avant perd ses règles `deroge`. Un ADR du MVP (`type: adr`) passe aussi par cette lecture ; l'étape `decisions_et_instances` journalise alors le retrait de son `agit_sur` `deroge` (`agit_sur_deroge_retire`, `ecart_a_relier`). La requalification des dépendances n'est faite que par la migration : l'API doit tourner sur un référentiel migré.
- Références du jeu de démonstration : `ADR-003` prépare l'acceptation de `NC-001`, `ADR-009` accepte `NC-004`.

## Enjeux en OKR (étape `enjeux_okr`)

- Étape de migration `enjeux_okr`, idempotente, à blanc possible : un enjeu sans `niveau` devient `operationnel`, non rattaché (aucun `repond_a`) ; son `indicateur` devient un résultat clé `KR-1` en mode `saisi`, sans valeur ni cible (`a_saisir` : `cible`), jamais un chiffre inventé. Un enjeu qui porte déjà `niveau` est ignoré (`deja_migre`).
- Dans les fichiers : `echeance` d'un gap omise tant qu'elle est nulle, `resultats_cles` d'un enjeu omis tant qu'il est vide.
- `parametrage/enjeux.yaml` (`max_strategiques`) est relu à chaque lecture ; absent : le défaut (4) ; invalide : le dernier paramétrage valide reste servi.

## « Déprécié » est un statut (étape `deprecie_statut`, UX-E42-F06)

- Un enjeu déprécié s'écrit `statut: deprecie` avec le bloc `depreciation` (`le`, `par`, `motif`, `cascade`, `avant`) ; un résultat clé déprécié porte `statut: deprecie` et son bloc `depreciation` (sans `avant`). `statut: actif` d'un résultat clé et `depreciation: null` sont omis du fichier. Un fichier qui contredit l'invariant (statut `deprecie` sans bloc, ou l'inverse) est refusé à l'écriture et illisible à la lecture (`fichier_invalide`).
- **Lecture tolérante** (`format.ts`, `deprecieEnStatut`) : un fichier d'avant (bloc `depreciation` à côté d'un statut `propose` ou `valide`) se lit `statut: deprecie`, `avant` = l'ancien statut ; un résultat clé qui porte un bloc se lit `deprecie`. Un ancien `abandonne` se lit `deprecie`, `avant: valide`.
- Étape **`deprecie_statut`** (en fin d'`ETAPES_MIGRATION`), idempotente, à blanc possible : `modifie` / `statut_deprecie` ; `ignore` / `deja_migre`. Un fichier sans dépréciation n'est ni écrit ni journalisé. La note d'écriture `deprecierEnjeu` / `retablirEnjeu` ne change pas ; l'historique montre aussi le changement de statut.

## Capacité staffée par les équipes (étape `capacite_equipes`)

- Une ligne de `portefeuilles` d'un exercice ne porte plus `capacite_etp` : la capacité en ETP d'un portefeuille se déduit, trimestre par trimestre, des `personnes` de ses équipes actives dans `parametrage/portefeuilles.yaml` (section `equipes`). Les fonctions `transverses` gardent leur `capacite_etp`.
- **Lecture tolérante** (`format.ts`) : l'ancienne clé est ignorée et disparaît à la prochaine écriture de l'exercice.
- Étape de migration `capacite_equipes` (en fin d'`ETAPES_MIGRATION`), idempotente, à blanc possible, exercices lus du plus récent au plus ancien : la clé est retirée ; un portefeuille sans équipe reçoit une « Équipe par défaut » (`<portefeuille>_defaut`, `_2`… si le code est pris ; `personnes` = ancienne valeur arrondie au supérieur ; sans coût ni période), journalisée `equipe_par_defaut` ; un portefeuille qui a déjà des équipes est seulement journalisé (`capacite_etp_ignoree`, avec l'écart) ; un portefeuille inconnu du paramétrage est `a_saisir`. Paramétrage illisible : rien n'est touché (`parametrage_invalide`).

## Périmètres du Flash (`parametrage/perimetres.yaml`, LLD `docs/lld/flash-profil.md`, lot F2)

- `parametrage/perimetres.yaml` : `utilisateurs: [{ id, portefeuilles: [code], directions: [texte] }]`, un `id` (identifiant de l'IdP) une seule fois. Une personne n'a qu'un périmètre ; la direction d'une initiative est son `sponsor`, comparé aux directions par égalité sans casse ni accents (`cleTag`). Le périmètre filtre seulement le Flash : il ne donne ni ne retire aucun droit de lecture.
- Aucune migration. Absent ou vide : le défaut (aucun périmètre, profils architecte, gouvernance, manager sans portefeuille et lecteur transverse). Relu à chaque lecture ; invalide : le dernier fichier valide reste servi et `erreur` porte un code neutre (`yaml_invalide:<ligne>`, `<chemin> : <message>`, `fichier_trop_gros`), jamais le contenu ; un fichier invalide n'est jamais écrasé (`yaml_invalide`). Au plus 1000 personnes, 20 portefeuilles et 20 directions chacune, 512 Ko.
- Écrit seulement par le code (`definirPerimetre`, architecte ; `PUT /parametrage/perimetres/:utilisateur`) : lecture-modification dans la file d'écriture du processus, fichier temporaire puis `rename` ; un périmètre vide retire la personne. Pas d'historique de version (comme les autres fichiers de `parametrage/`). V1 sans écran : le fichier se remplit par le seed, l'import ou la route.

## Idées : durée de vie (`parametrage/ideation.yaml`, LLD `docs/lld/ideation.md` § 5 bis, UX-E17-F06)

- `parametrage/ideation.yaml` : `duree_vie_jours` (30 à 730, ou 0 = sans limite ; 180 par défaut) et `rappel_jours` (1 à 60 ; 14 par défaut). Relu à chaque lecture ; absent : les défauts ; invalide : le dernier fichier valide reste servi, `erreur` porte un code neutre et le fichier n'est jamais écrasé (`yaml_invalide`). Écrit par `modifierParametrageIdees` (architecte) : fichier temporaire puis `rename`, file d'écriture du processus.
- `repriseLe` d'une idée, omis du fichier tant que nul. L'échéance (dépôt ou reprise, plus la durée) n'est **jamais stockée** : elle se calcule à la lecture.
- Supprimer une idée (`supprimerIdee`) la déplace dans `_corbeille/idees/` ; ses soutiens et ses « Pas pour moi » sont retirés de `ideation/reactions.json` et `parametrage/idees-passees.json`.
- `parametrage/correspondance-personnes.json` (LLD `docs/lld/noms-personnes.md`) : `{ "<sub>": "<oid>" }`, deux identifiants opaques par personne, écrits par le code au fil des gestes d'idéation seulement quand la valeur change. Sert à retrouver le nom dans l'annuaire. Privé : exclu de l'export ; invalide : lu vide, jamais écrasé.

## Dernière visite du Flash (`parametrage/visites.json`, LLD `docs/lld/flash-profil.md`, lot F3)

- `parametrage/visites.json` : `{ "<id de l'IdP>": { "precedente": "AAAA-MM-JJ" | null, "courante": "AAAA-MM-JJ" } }`. Donnée personnelle minimale : un identifiant et deux dates, rien d'autre. Fichier absent : aucune visite (« dernière visite » = aujourd'hui − 7 jours).
- Écrit seulement par le code (`noterVisite`, tout rôle reconnu ; `POST /flash-profil/visite`, appelé par le front une fois le Flash affiché) : si `courante < jour`, `precedente ← courante` et `courante ← jour`, sinon rien (règle pure `noterVisite` du domaine). `GET /flash-profil` ne fait que lire. Lecture-modification dans la file d'écriture du processus, fichier temporaire puis `rename` ; pas d'historique de version.
- Fichier illisible ou invalide : lecture et écriture en erreur (code neutre `visites_invalide`), le fichier n'est jamais écrasé ; le Flash retombe sur aujourd'hui − 7 jours.
- **Exclu de l'export du référentiel** (`FICHIERS_NON_EXPORTES` du domaine, appliqué par `cheminExportValide`) et jamais lu ni transmis à l'assistant.

- UX-E16 (mises en production, `docs/lld/mises-en-production.md`) n'ajoute **aucune migration** : `documents_gouvernance` (HLD, sécurité, conformité : lien https, auteur, date), `releases` (ID `INI-001-R1`, passages au comité) et `compteur_releases` sont embarqués dans le fichier de l'initiative et **omis tant qu'ils sont vides** (`sansMepVide`). Les passages portent séance, décision, `inscrit_par`/`le`, `decide_par`/`le`, `nc`. L'état d'une release est calculé, jamais stocké. Les séances du comité sont des `instances` de type `comite_mep` (sans extension). Les NC du comité sont des `nc` avec `source: comite_mep`, `bloquante`, `motif`, `release` ; `bloquante`, `motif` et `release` sont omis tant qu'ils sont par défaut.

## Personnes désignées (TECH-E02-F09, LLD `docs/lld/annuaire-partout.md` § 4)

- Dans le fichier `.md`, un porteur ou un responsable s'écrit `porteur: Inès Roux` (texte libre, comme avant) ou `porteur: { annuaire: u-ines }` (bloc YAML, qui se réécrit `porteur:` puis `annuaire: u-ines` sur la ligne suivante). **Aucune migration** : les textes existants restent valides ; une forme invalide rend le fichier illisible (comme toute valeur hors schéma).
- Champs concernés : `porteur` (initiative, enjeu), `responsable` (NC, action d'une revue, tâche d'une décision), `responsable_metier` (capacité, application), `responsable_it` (application), `decideur` (décision), `membres` (instance : liste dont chaque élément est un texte ou un bloc `{ annuaire }`). **Inchangés** : le sponsor (texte, c'est une direction) et le propriétaire d'un portefeuille (`parametrage/portefeuilles.yaml`, texte).
- Le nom n'est **jamais stocké** : il vient de l'annuaire à la lecture (il suit les changements de l'annuaire). L'index SQLite (dérivé) garde l'en-tête en JSON : la forme objet y passe telle quelle, et la recherche plein texte (FTS5, identifiant, titre, description) ne porte pas sur ces champs.
- L'export du référentiel (archive) copie les fichiers tels quels : un `{ annuaire }` y reste une référence, relisible sans l'outil à condition d'avoir l'annuaire du client.

## Calendrier et coût uniques de l'initiative (étape `calendrier_initiative`, UX-E20, LLD `docs/lld/fiche-initiative-serveur.md` § 3)

- Étape **placée en tête** de `ETAPES_MIGRATION` (`VERSION_MODELE` 9) : elle journalise avant que les autres étapes réécrivent le fichier ; la lecture tolérante (`format.ts`, `calendrier-ancien.ts`) lit déjà un fichier d'avant au modèle courant.
- `echeance` n'existe plus : la fin est **calculée** (`finCalendrier`), jamais stockée. Début connu et durée nulle : la durée devient le nombre de trimestres jusqu'à l'échéance (`modifie`, `echeance_vers_duree:N`) ; début inconnu : le trimestre de l'échéance devient `date_souhaitee`, durée 1 (`a_saisir`, `calendrier`) ; échéance et durée sans début : début = fin − durée + 1 (`modifie`, `echeance_vers_debut`) ; début et durée déjà là : échéance retirée (`modifie`, `echeance_retiree`, ou `ignore`, `echeance_redondante` si elle différait de la fin calculée). Rien n'est inventé quand le calcul est impossible (`a_saisir`, `calendrier`).
- `valeur.cout` est vidé : le coût de build devient l'unique sous-enveloppe par défaut (capex, interne) quand l'initiative n'en a pas (`cout_vers_sous_enveloppe`), le run annuel devient `run` (`cout_vers_run`) ; si un budget existe, il fait foi (`ignore`, `cout_valeur_different` quand les montants différaient). Devise autre que `EUR` : montants gardés, `a_saisir`, `devise`. `valeur.cout` reste accepté par le schéma (ses derniers lecteurs sont ceux de la revue d'engagement) mais n'est plus écrit quand il est nul.
- `taille`, `charge_jh` et `accompagnement_pct` de l'initiative sont retirés (`ignore`, `champ_calcule:…`) ; les lots gardent leurs champs. Idempotente, à blanc rien n'est écrit, écriture par le dépôt (atomique, historique, auteur `migration`).

## Revues d'engagement (UX-E21-R2b)

- Aucune migration. Clés de l'initiative `revues` et `compteur_revues`, **omises du fichier tant qu'elles sont vides** (`sansRevuesVides`) : un fichier d'avant se relit et se réécrit à l'identique. Une revue posée s'écrit en entier (clés nulles comprises) ; sa compaction viendra avec la réécriture des seeds (R3).
- `parametrage/portefeuilles.yaml` gagne `revues.intermediaire` (absente : valeurs par défaut) ; les instances par défaut des portes A et B et de la revue intermédiaire sont le comité d'investissement.

## Séance du comité de mise en production (UX-E37)

- Aucune migration. `parametrage/checklist-mep.yaml` (`version`, `points`) : modèle du client, relu à chaque lecture, écrit de façon atomique par l'adaptateur ; absent, c'est le modèle Cadre (`MODELE_CADRE`), invalide, le dernier modèle valide reste servi. Les seeds fictifs en portent une copie (`generer-seeds.ts`).
- Les clés `reponses`, `ajouts` et `figee` du passage sont omises tant qu'elles sont vides ; un fichier d'avant se relit et se réécrit à l'identique. `figee` est écrite une fois au verdict (ou à la clôture qui reporte les versions sans verdict).
- Le verdict sous réserve écrit l'instance (actions) puis l'initiative, avec retour arrière de l'instance si la seconde écriture échoue.

## Wizards du porteur (UX-E40, 18 décembre 2026)

- Aucune migration. Clé `budget` d'un lot (euros entiers), **omise tant qu'elle est nulle**, masquée avec l'extension Budget. `limite_inscription` d'une instance, `note_cadrage` de l'initiative et `piece` d'un document de gouvernance : omises tant que nulles.
- `parametrage/directions.yaml` (`directions: [{ code, libelle, active }]`) : absent = liste vide ; invalide = dernière liste valide servie, erreur neutre, jamais écrasé ; écrit par `definirDirections` (admin), fichier temporaire puis `rename`, sans historique de version.
- `parametrage/depassement.yaml` (`seuilAjustementPct`, entier 0 à 100) : absent = 10 ; invalide = dernière valeur valide servie, erreur neutre, jamais écrasé ; écrit par `definirSeuilDepassement` (admin), fichier temporaire puis `rename`.
- `joursProductifsEtpAn` : défaut 210 pour un nouvel exercice ; un exercice écrit garde sa valeur. `parametres_caf.jours_productifs_trimestre` : ignorée à la lecture, plus écrite.
