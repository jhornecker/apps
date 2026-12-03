# Stockage et index

## Référentiel : un répertoire de fichiers `.md`

- Un fichier par objet : en-tête YAML (front matter) + corps markdown.
- Un dossier par type : `initiatives/`, `decisions/`, `regles/`, `gaps/`, `enjeux/`, `capacites/`, `applications/`, `nc/`, `instances/`, `scenarios/` (L4-E08), `compositions/` et `cliches/` (documents écrits une fois, jamais indexés ; ADR projet `docs/adr/ADR-PROJET-scenarios-compositions-et-cliches.md`) (avant L4-E07 : `adr/` et `revues/`, migrés par `pnpm migrer`, ID conservés ; voir `docs/adr/ADR-PROJET-id-decisions-et-instances.md`).
- `brouillons/roadmap.md` : le brouillon de roadmap (UX-E02), seul document modifiable hors objets : écriture atomique, version optimiste, versions remplacées dans `_historique/BROUILLON-ROADMAP/`, jamais indexé.
- `parametrage/portefeuilles.yaml` : portefeuilles, origines et, pour l'extension Budget (UX-E03), la clé `budget` (exercice fiscal, `cout_jour_squad` (700 € par défaut ; l'ancienne clé `cout_jh` reste lue), `coefficient_projet` (1,8), enveloppes globales dont le revex, seuils) et par portefeuille `cout_jour_squad` et `enveloppes` (capex, opex ; jamais de revex), champs facultatifs omis tant qu'ils sont vides, sans migration. UX-E03-F06 : `dev_par_trimestre` (développeurs par trimestre, initiative et lot) suit la règle de L5-E01 : champ facultatif omis du fichier tant qu'il est vide, aucune migration (décision du porteur : pas d'ADR). Seul le paramétrage du budget s'écrit depuis l'application (`definirParametrageBudget`, architecte) : le reste du fichier est conservé, l'écriture est atomique, validée avant d'être écrite, et la version remplacée est copiée dans `_historique/PARAMETRAGE-PORTEFEUILLES/<instant>-<auteur>.yaml`. Le budget de la roadmap (`GET /budget/roadmap`) n'est jamais stocké : il est recalculé à chaque lecture.
- `documents/<ID>/` pour les pièces jointes, `parametrage/` pour schémas d'affichage, thèmes, notifications, prompts.
- **Pas de Git** dans le référentiel.

## Écriture

- **Atomique** : écrire un fichier temporaire dans le même dossier, puis `rename`.
- Avant chaque écriture, copier la version courante dans `_historique/<ID>/<date ISO>-<utilisateur>.md`.
- Les fichiers modifiés hors application sont détectés par un observateur (`chokidar`) : l'index est mis à jour et l'historique marque la version « hors application ». En cas d'écritures simultanées, la dernière gagne ; l'autre reste dans l'historique.
- L'ordre des clés YAML est stable (ordre du schéma) pour des fichiers lisibles et comparables.

## Migration du référentiel

- `pnpm migrer <répertoire> [--a-blanc] [--index <fichier>]` fait passer un référentiel existant au modèle courant : idempotente, écriture atomique avec historique par le dépôt, index reconstruit à la fin. `--a-blanc` liste les changements sans rien écrire.
- Le journal de chaque passage est écrit dans `_migrations/<AAAA-MM-JJTHH-MM-SS>.json` (objets modifiés, renommés, ignorés, en erreur, à saisir ; jamais de contenu d'objet). `_migrations/` est ignoré par l'observateur et l'index.
- Les étapes sont un tableau ordonné (`ETAPES_MIGRATION`) : chaque epic ajoute la sienne (L4-E01 : initiatives ; L4-E07 : décisions et instances ; L4-E08 : scénarios « référence » (`scenarios_reference`) ; L4-E10 : cycle de validation (`validation`) ; L4-E02 : dépendances (`dependances`) ; L4-E03 n'ajoute aucune étape : aucun fichier existant ne porte de lien `adherence` ; L4-E05 : priorisation (`priorisation`, clés `priorite`, `rang`, `wsjf`)).
- L5-E01 (Capacité) n'ajoute **aucune étape** : tous ses champs (`taille`, `charge_jh`, `confiance`, `accompagnement_pct`, `charge_transverse` sur l'initiative et le lot ; `squads` sur le scénario) sont facultatifs et **omis du fichier tant qu'ils sont vides** ; ADR projet `docs/adr/ADR-PROJET-capacite.md`.
- À lancer API arrêtée : une écriture concurrente suit la règle « dernière gagnante, l'autre dans l'historique ».

## Export complet (L4-E06)

- Le référentiel s'exporte en une archive zip relisible sans l'outil (commande `exporterReferentiel`, architecte, journalisée) : même arborescence que le répertoire (types, `compositions/`, `cliches/`, `_historique/`, `_corbeille/`, `documents/`, `parametrage/`), `manifeste.yaml` (version, date, objets par type, SHA-256) et `LISEZMOI.md`. Restaurer = extraire et pointer `CADRE_REFERENTIEL` dessus.
- Exclus : index SQLite, conversations du chat, traces IA, zone de préparation, `_migrations/`, fichiers cachés et temporaires, liens symboliques.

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
