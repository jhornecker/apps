# Audit indépendant — lots 4, 5 et 6

Branche `chore/bilan-global-audit-pnpm` (base `develop-cadre`), audit du 1er décembre 2026. Périmètre : L4-E01 à L4-E10, L5-E01, L5-E01b, L5-E02, L6-E01 (de `5e858c9^` à `7d55453` : 517 fichiers touchés sous `packages/`). L'auditeur n'a écrit aucun des lots et n'a modifié aucun code. Méthode : `.claude/agents/audit.md`, autorité fonctionnelle : `docs/spec-roadmap.md`.

## 1. Résumé exécutif

Le code livré est de bonne tenue. Les contrôles automatiques passent (lint, typecheck, 4 304 tests, depcruise à 0 violation). La matrice de rôles est complète et vérifiée par un test de garde. Les entrées des routes sont validées par zod. Les chemins de fichiers dérivent d'ID validés. L'import xlsx lit les données seules. Le front n'a ni couleur ni texte en dur, et un seul `v-html`.

Trois écarts majeurs ressortent :

1. L'extension Capacité inactive **fuit par le serveur MCP et le chat** : le masquage « aucune trace » n'existe que dans la couche API.
2. La règle **RG-DEC-01** de la spec (« une décision acceptée ne se modifie plus ») n'est pas respectée : son texte reste modifiable, et deux ADR se contredisent sur ce point.
3. La **nouvelle squad n'est jamais proposée** quand le pic soutenu tombe en fin de fenêtre annuelle. Le verdict, le recrutement et le coût sont sous-estimés (preuve exécutée).

S'y ajoute un risque accepté à tracer : 11 alertes `pnpm audit` toutes liées à Nuxt 3, sans correctif sur la branche 3.

## 2. Verdict global

**À reprendre sur des points ciblés, puis fusion possible.** Aucun constat bloquant. Trois majeurs sont à corriger avant de présenter le produit comme conforme à la spec, et un quatrième, relevant de la gouvernance du risque, demande une décision écrite.

| Gravité | Nombre |
|---|---|
| Bloquant | 0 |
| Majeur | 4 |
| Mineur | 9 |
| Info | 5 |

## 3. Résultats d'exécution

| Commande | Résultat |
|---|---|
| `pnpm lint` (`--max-warnings 0`) | OK, sortie 0 |
| `pnpm typecheck` (tous les paquets) | OK, sortie 0 |
| `pnpm test` (vitest depuis la racine) | OK : 209 fichiers, 4 304 tests, 50 s. Chiffres identiques au bilan |
| `pnpm depcruise` | OK : 1 003 modules, 3 183 dépendances, aucune violation |
| `pnpm audit` | 11 alertes (3 faibles, 8 modérées), toutes Nuxt 3, aucune version corrigée sur la branche 3. Conforme au bilan |

Contrôles complémentaires exécutés :

- Une sonde jetable a appelé l'outil MCP `lire_fiche` (voir M1). Une autre a exécuté des fonctions du domaine (voir M3 et §7). Les deux ont été supprimées, l'arbre de travail est resté propre.
- Les règles depcruise n'excluent que `.nuxt`, `.output`, `dist` et les fixtures d'outillage. Les tests du domaine sont exemptés de `domaine-pur`, ceux de l'application de `application-sans-node`. Ce sont des exemptions raisonnables, pas des contournements.
- Rapprochement `composition.ts` / `PERMISSIONS` fait par script : 0 use case sans permission, 0 permission sans use case. Le test de garde `controle-acces.test.ts:376-382` impose le même invariant.
- Aucun `any`, `@ts-ignore` ni `@ts-expect-error` dans le code livré. Les `as unknown as` figurent dans les constats Mineurs.

## 4. Constats

### Majeur

#### M1 — Extension Capacité inactive : les données de capacité fuient par le MCP et le chat

- **Où** : `packages/application/src/requetes/fiche.ts:74` (renvoie l'objet brut), `packages/api/src/routes-aide.ts:38` (seul appel de `masquerCapacite`), `packages/mcp/src/composition.ts:32`, `packages/domaine/src/capacite.ts:231`. Le chat passe par le même registre d'outils.
- **Preuve** : sonde exécutée sur le serveur MCP avec les extensions par défaut (`['architecture']`, `domaine/src/decisions.ts:13`). Une initiative avec `taille: 'L'`, `chargeJh: 777`, `accompagnementPct: 33` est servie par `lire_fiche` avec `"taille":"L","chargeJh":…` dans le résultat. `grep masquerCapacite` ne donne aucune occurrence hors de l'API.
- **Contexte** : le bilan (§4) classe ce point en « dette ». La spec (« Principes non négociables ») et RG-CAP-05 en font une exigence. Le scénario réel est une extension activée puis désactivée : « désactiver ne supprime aucune donnée ».
- **Risque** : fuite de budget et de charge à tout porteur ou lecteur MCP ou chat, contraire à « une extension inactive ne laisse aucune trace ». Aucun test MCP ne couvre ce cas (`packages/mcp/tests/extension.test.ts` ne traite que le périmètre de types).
- **Correction** : appliquer `masquerCapacite` selon `extensionsActives(deps)` en un point commun à toutes les sorties (le registre d'outils, ou dans `lireFiche`, `listerObjets` et `rechercher`). Ajouter un test MCP et un test chat, extension inactive avec données présentes.

#### M2 — RG-DEC-01 non respectée : le texte d'une décision acceptée reste modifiable

- **Où** : `packages/domaine/src/modifiable.ts:32-33` et `:48-50` (`CHAMPS_APRES_DECISION` = `titre`, `tags`, `corps`), `STATUTS_MODIFIABLES.decision` (inclut `acceptee`, `rejetee`, `remplacee`).
- **Preuve** : la spec dit « Une décision acceptée ne se modifie plus ; elle peut seulement être remplacée » (RG-DEC-01). `docs/adr/ADR-PROJET-registre-des-decisions-et-portefeuilles.md:9` répète « ne se modifie plus ». `docs/adr/ADR-PROJET-id-decisions-et-instances.md:12` dit l'inverse et le marque « point à confirmer ». Le code suit la seconde.
- **Risque** : un architecte peut réécrire le corps ou le titre d'une porte A/B, d'une priorisation ou d'une élection de scénario déjà actées. L'historique garde la trace, mais la décision opposable change.
- **Correction** : fermer l'édition dès `acceptee` (ou obtenir l'arbitrage métier écrit et corriger l'ADR du registre). Dans les deux cas, supprimer la contradiction entre les deux ADR.

#### M3 — Nouvelle squad jamais proposée en fin de fenêtre (RG-CAP-03)

- **Où** : `packages/domaine/src/capacite-moteur.ts:271-281` (`proposerNouvellesSquads` : `restant.slice(t, t + duree)` divisé par `duree * k * nominal`). Fenêtre d'une année civile (`fenetreDe(annee)`, `application/src/requetes/capacite-contexte.ts:90`).
- **Preuve** : sonde exécutée avec un excédent de 20 dev (nominal 5, étendu 7, engagement 12 mois, seuil 0,7) sur 8 trimestres :
  - excédent aux trimestres 3 à 6, soit en milieu de fenêtre : `[{ debut: '2027-T3', nombre: 5, occupation: 0.8 }]` ;
  - même excédent aux deux derniers trimestres : `[]`.
- **Cause** : les trimestres hors fenêtre comptent comme zéro excédent. Le taux d'occupation tombe à 0,5 par construction.
- **Risque** : sur la vue annuelle, un pic soutenu à partir du 3e trimestre ne déclenche aucune proposition de squad. Le besoin de recrutement et la projection de coût (`calculerCapacite`, `nouvellesInternes`) sont alors sous-estimés. L'outil retombe sur « décaler » alors que la spec demande d'ajouter une squad si la charge est soutenue.
- **Correction** : calculer l'occupation sur les seuls trimestres connus de la fenêtre, ou étendre le calcul aux trimestres suivants du scénario. Ajouter le cas limite en test (aucun test ne couvre la fin de fenêtre).

#### M4 — 11 alertes `pnpm audit` ouvertes (Nuxt 3), sans décision de risque écrite

- **Où** : `packages/front/package.json` (`nuxt ^3.21.11`).
- **Preuve** : `pnpm audit` : 8 modérées, 3 faibles, versions corrigées à partir de Nuxt 4. Dont « Nuxt exposes the message and data of unhandled errors » (divulgation à l'exécution) et des règles de routes côté serveur. Deux avis concernent le seul serveur de développement.
- **Risque** : `.claude/agents/audit.md` pose « tout échec `pnpm audit` est bloquant ». Il est ici classé Majeur parce qu'aucun correctif n'existe sur la branche 3 et que le bilan documente le problème. Il manque une acceptation de risque datée, la liste des avis applicables en production et un jalon de montée en Nuxt 4.
- **Correction** : écrire l'acceptation (ADR ou bilan) avec un plan, et limiter l'exposition d'erreurs côté BFF (pas de message d'erreur brut vers le navigateur).

### Mineur

#### m1 — `as unknown as` dans le code applicatif, avec un faux ID

- `packages/application/src/commandes/validation.ts:295` : `{ ...brouillon, id: 'DEC-000' as DecisionId } as unknown as Decision`. La convention `typage.md` l'interdit sauf justification validée en audit, et rien n'est justifié.
- **Correction** : faire accepter à `inscriptionProchaineSeance` un type structurel restreint (type de décision, type d'instance, portefeuille).
- Mêmes familles hors domaine, pour mémoire : `api/src/serveur.ts:78`, `adaptateurs/assistant/src/fabrique.ts:71,88`, `front/composables/useApi.ts:30`, `front/components/roadmap/CorrespondancesRoadmap.vue:34`. Le plus discutable est `useApi.ts:30` (`$fetch as unknown as Fetcher`).

#### m2 — Entrée non validée castée en ID avant le contrôle d'accès

- `packages/application/src/commandes/capacite.ts:80,155,167` et `commandes/dependances.ts:13`, `commandes/lots.ts:15` (`… as IniId`).
- **Preuve** : quand la validation échoue, la chaîne brute part dans `autoriser(..., objet)` donc dans le journal des refus, avant d'être rejetée. La route valide l'ID avec zod (`routes.ts`), donc ce n'est pas exploitable par l'API aujourd'hui. Mais les use cases ne se suffisent pas à eux-mêmes, ce que vise la convention (« contrôle dans chaque use case »).
- **Correction** : valider d'abord, journaliser l'objet seulement s'il est valide.

#### m3 — Porteur : aucun périmètre d'objet sur les scénarios, squads et lots

- `permissions.ts` : `creerScenario`, `placerLot`, `retirerPlacement`, `changerStatutScenario`, `ajouterSquadScenario`, `retirerSquadScenario` sont `ARCHITECTE_PORTEUR` (`packages/application/src/commandes/scenarios.ts:30-120`, `commandes/capacite.ts:89-109`). Aucun contrôle ne rattache le porteur au portefeuille.
- **Preuve** : un porteur peut placer des lots, ajouter des squads (donc le coût projeté) ou archiver un scénario brouillon ou soumis d'un autre portefeuille. L'élu et l'archive restent protégés (`placementsModifiables`).
- Le code reconnaît que le propriétaire de portefeuille est un libellé (`modifier-objet.ts:24`). C'est une limite du modèle, non un oubli, mais la spec (« visible par tous les contributeurs du portefeuille ») la laisse ouverte.
- **Correction** : à trancher avec le métier. Lier les rôles aux portefeuilles via les groupes de l'IdP, ou réserver l'archivage à l'architecte.

#### m4 — « Chiffrage non fermé » : la fenêtre de 2 trimestres n'est pas évaluée (RG-GAT-03)

- `packages/domaine/src/validation.ts:239` : l'alerte `chiffrage_non_ferme` se lève dès que la porte B est prévue et que l'attendu déclaré n'est pas `fourni`.
- **Preuve** : la spec parle d'un chiffrage non fermé « sur les 2 trimestres qui suivent la porte B ». L'attendu reste déclaratif alors que la taille et la charge existent depuis L5-E01. Écart documenté (`docs/epics/L4-E10.md:25`) mais non repris après L5-E01.
- **Risque** : alertes trop précoces, et « fermé » jamais calculé par le code (principe « tout chiffre est calculé »).
- **Correction** : dériver l'attendu de la charge des lots placés dans les 2 trimestres suivants, quand l'extension est active.

#### m5 — Surcharge transverse : la justification n'est pas obligatoire (RG-TRV-04)

- `packages/application/src/commandes/capacite.ts:142,157` : `justification` facultative, enregistrée vide, alerte à la lecture.
- **Preuve** : le commentaire du schéma (`domaine/src/capacite.ts:31`) affirme qu'une surcharge sans justification « est refusée par la commande ». Le code fait le contraire (cohérent avec « rien ne bloque »). La spec dit « demande une justification ».
- **Correction** : aligner le commentaire et le LLD sur le comportement, ou refuser.

#### m6 — Journaux restés hors du journal structuré et non assainis

- `packages/api/src/routes-aide.ts:13` (URL réelle, pas le motif de route, et `detail` zod brut), `api/src/chat.ts:96`, `api/src/serveur.ts:42` (`journalAccesJson`), `api/src/main.ts:111`, `mcp/src/main.ts:19`, `mcp/src/serveur.ts:43`.
- **Preuve** : ces `console.warn` ne passent pas par `assainirChampsJournal` (masquage des jetons, courriels et chaînes opaques). Le bilan en cite quatre. `journalAccesJson` et les journaux MCP ne sont pas cités. `main.ts:59` journalise `e.message` d'une erreur d'adaptateur, qui peut contenir un chemin disque (le masquage de chaîne opaque ne couvre pas un chemin court).
- **Risque** : faible aujourd'hui (pas de corps ni d'en-tête), mais la garantie « aucune donnée personnelle dans les journaux » ne tient que par discipline.
- **Correction** : un seul journal injecté partout, `assainirChampsJournal` en passage obligé.

#### m7 — Lecture de la licence : coût élevé, sans cache ni limite stricte

- `packages/application/src/requetes/licence.ts:57-70` : à chaque `GET /licence`, lecture de tous les objets et de toutes leurs versions d'historique (deux lectures de fichier par version).
- `packages/api/src/routes.ts` : la route n'a pas de `limiteStricte`, contrairement à l'export.
- **Risque** : architecte seul (donc faible), mais un rafraîchissement de page suffit à charger le disque sur un gros référentiel. Admis par le bilan (« jamais mesuré »).
- **Correction** : cache court en mémoire, limite de débit stricte, mesure sur un référentiel volumineux.

#### m8 — Export du référentiel : l'archive est assemblée en mémoire puis renvoyée en base64 JSON

- `packages/adaptateurs/fichiers/src/export-referentiel.ts:14` (plafond de lecture 256 Mo) et `api/src/routes.ts` (`contenuBase64`). Le BFF met la réponse en mémoire tampon (`front/server/bff/proxy.ts:63`).
- **Risque** : jusqu'à environ 340 Mo de réponse JSON. `bodyLimit` ne protège que les requêtes. Limité à l'architecte et à 3 appels par minute, donc surtout un risque de disponibilité.
- **Correction** : flux binaire (`Content-Disposition`) ou plafond plus bas avec message explicite.

#### m9 — Écritures d'observabilité : `detail` d'erreur d'adaptateur dans le journal

- `packages/api/src/main.ts:59` : `detail: e instanceof Error ? e.message : 'inconnue'`. Voir m6.
- Traité avec m6 : un message d'exception ne devrait jamais sortir tel quel (la règle est appliquée proprement dans `serveur.ts:96`).

### Info

- **i1** : `lisser` invente une durée (`min(8, ceil(charge / CAF d'une squad))`) pour les lots sans placement (`capacite-lissage.ts`, `dureeParDefaut`). Non spécifié ; à consigner dans la spec d'epic. `dimensionnementStable` essaie 1 à 30 squads, borne documentée.
- **i2** : `@types/nodemailer ^8.0.2` avec `nodemailer ^10.6.2` (`adaptateurs/notification/package.json`). Les types ne suivent pas la majeure.
- **i3** : LLD absents pour L4-E01-F03/F04, L4-E02-F03, L4-E03-F03, L4-E04-F03, L4-E07-F02, L4-E09-F03, L5-E01-F03. La convention les tolère quand la spec d'epic en tient lieu. Non vérifié epic par epic.
- **i4** : cohérence documentaire.
  - `README.md:19` ne liste que `backlog/mvp/` et `backlog/lot2/`.
  - `backlog/README.md` annonce « lot5 : 3 epics, 7 features », mais il n'y a que deux dossiers et sept fiches. L5-E01b n'a pas de fiche dans `backlog/`.
  - Fiches avec cases ouvertes déclarées : L4-E10-F02 (charge transverse, livrée ensuite), L4-E03-F03, L5-E01-F06, L5-E01-F03 (export pptx du scénario retenu). Les deux premières sont à cocher ou à rouvrir.
- **i5** : `front/components/chat/CarteSynthese.vue` et `fiches/PropositionsTranscription.vue` utilisent des `!` dans les templates (code antérieur au lot 4, hors périmètre, non bloqué par le lint).

## 5. Écarts entre déclaré et réel (bilan, backlog)

- Les chiffres du bilan (209 fichiers, 4 304 tests, 11 alertes, 0 violation depcruise) sont exacts.
- « Aucune trace d'une extension inactive » est affirmé dans les bilans d'epics pour l'API et le front. C'est exact pour ces deux couches (`routes-aide.ts:38`, `useExtensions`, `pages/capacite.vue`) et **faux pour le MCP et le chat** (M1).
- « Export pptx du scénario retenu reporté » : cohérent. La diapositive capacitaire de la roadmap existe (`exporter-roadmap.ts:112`) ; l'export dédié au scénario retenu non.
- Les audits des lots sont des relectures d'auteur (déclaré par le bilan). Ce document est le premier regard indépendant.

## 6. Bonnes pratiques constatées

- Matrice `PERMISSIONS` exhaustive, `autoriser` en première ligne, et test de garde qui échoue si un use case manque (`controle-acces.test.ts:376`). Rôle sur l'objet (porteur) appliqué par `roleSurObjet` pour initiatives, lots et dépendances.
- Routes : `strictObject` zod partout, tailles bornées, `bodyLimit` adapté par route, `limiteStricte` sur export, import, lissage et IA. Les sorties sont revalidées par schéma (`repondre`) avant envoi.
- Chemins : `sousRacine` vérifie le confinement, `cheminObjet` exige un ID validé par motif, `lstat` refuse les liens symboliques, écriture exclusive des clichés et compositions (`link` puis échec si existant).
- Import xlsx : formules, macros, liens externes, DOCTYPE et archives démesurées refusés ; décompression en flux avec plafond (`lecture.ts`). L'export neutralise `=`, `+`, `-`, `@` (`textePourTableur`).
- Observabilité : champs assainis (noms sensibles, jetons, courriels, chaînes opaques), aucune URL réelle dans les mesures (motif de route), extension inactive filtrée avant l'agrégation.
- Licence : sortie en agrégats stricts (`VueLicence` en `strictObject`, aucun identifiant), calendrier UTC, fenêtre inclusive de 90 jours testée, auteurs techniques écartés, normalisation de l'auteur contre les doublons.
- Calculs déterministes et purs : capacité, lissage, santé, licence, validation. L'IA ne rédige que du texte, les faits sont injectés (`faitsDecalages`), les sorties passent en brouillon.
- Front : zéro couleur en dur dans les composants, zéro texte en dur détecté (templates, attributs, scripts), un seul `v-html` (`socle/Markdown.vue`) gardé par un test, `localStorage` protégé.
- Gestion de l'`as` : aucun `any`, aucun `!` dans domaine et application (lint), `noUncheckedIndexedAccess` actif et respecté.

## 7. Non vérifié

- **Maquettes** : aucune comparaison visuelle aux maquettes (`docs/maquettes/`) n'a été faite. Le bilan reconnaît la même limite (relecture « à l'œil »).
- **Stack complète** : pas de Docker, de Nuxt en exécution, de BFF avec OIDC réel, ni de test CSRF de bout en bout. Seuls le code du BFF (`front/server/bff/`) et ses tests unitaires ont été parcourus.
- **Accessibilité** : pas de lecteur d'écran ni d'axe. Seuls des contrôles de lecture ont eu lieu : pas de `div` cliquable, `aria-label` sur l'historique de licence, `:focus-visible` global.
- **Thèmes** : seul le thème clair existe dans les fichiers lus.
- **Service Python** : `services/rendu-python` et ses tests pytest n'ont pas été relancés. pptx non ouvert dans PowerPoint.
- **LLM réel** et jeu de calibrage : non exécutés (adaptateurs lus partiellement).
- **Performances** : aucune mesure sur gros volume (licence, santé, vue par squad, lissage).
- **Qualité de chaque test** : relecture par sondage, pas exhaustive. Un balayage automatique n'a trouvé aucun `it` sans assertion hors tests d'erreur à helper (`rejet`). La couverture n'a pas été mesurée (Sonar non disponible).
- **Cas métier non rejoués un par un** : adhérences (poids et seuils), priorisation (plafond P1, WSJF), dépendances (cycles, orphelines), planification et roadmap. Le code a été lu pour les dépendances, la validation, la capacité, le lissage, la santé et la licence ; les autres epics n'ont pas été relus ligne à ligne.
- **Migration** d'un référentiel réel (`pnpm migrer`) : non rejouée.
- **Fuseaux horaires** : toute l'horloge est en UTC (`api/src/horloge.ts`). Un utilisateur dont le « jour » diffère de l'UTC peut voir un décalage d'un jour dans les alertes de porte. Non testé, non classé en constat.
