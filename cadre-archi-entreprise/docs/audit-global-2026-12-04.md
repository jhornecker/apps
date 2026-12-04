# Audit global de dérive — 4 décembre 2026

Branche auditée : `epic/UX-E05-refonte-adherences` (tête `6e295ae`, 483 commits, environ 73 000 lignes hors tests). Lecture seule : aucun code modifié. Quatre audits par périmètre (domaine et application ; API, stockage et sécurité ; front ; tests et documentation), plus une mesure de duplication. Les constats marqués **[vérifié]** ont été recontrôlés dans le code ou par exécution après les rapports ; les autres viennent des rapports seuls.

Audit précédent : `docs/audit-independant-lots-4-6.md`.

## Verdict

Les garde-fous mécaniques tiennent : lint, typecheck, 4 965 tests, 0 violation de dépendances, 99 % de couverture sur le domaine et l'application, 202 use cases avec chacun sa permission et son test de refus, aucun `any`, aucun texte ni couleur en dur dans le front.

La dérive est ailleurs, là où aucun contrôle automatique ne regarde :

1. la CI est rouge sur toutes les branches ;
2. des règles métier vivent dans le front seulement ;
3. la règle « extension inactive, aucune trace » tient par trois mécanismes dispersés ;
4. le socle de composants est contourné et des blocs sont recopiés ;
5. la documentation de référence (`spec.md`, `CLAUDE.md`, états du backlog) ne décrit plus le code.

Rien n'est bloquant pour une démonstration. Les points 1 à 3 sont à traiter avant d'empiler d'autres epics.

## Constats majeurs

### 1. La CI échoue à chaque push depuis au moins le 3 décembre [vérifié]

- `.github/workflows/cadre-ci.yml` (racine du monorepo) lance `pnpm audit --audit-level high`. Cette étape échoue ; lint, typecheck, tests et depcruise y passent.
- Cause : 18 alertes hautes sur `tar` (`nuxt > @nuxt/nitro-server > nitropack > @vercel/nft > @mapbox/node-pre-gyp > tar`, corrigé à partir de `tar` 8). S'y ajoutent les 11 alertes Nuxt déjà connues. Total : 30.
- `docs/conventions/securite.md` annonce encore « 11 alertes, aucune haute » et dit qu'une alerte haute rouvre l'acceptation de risque.
- Conséquence : une CI toujours rouge ne signale plus rien. Une vraie régression passerait inaperçue.
- Correction : un `overrides` sur `tar` dans `pnpm-workspace.yaml` (il en existe déjà pour `glob` et `minimatch`), puis build du front ; sinon acceptation de risque datée dans `securite.md`. La migration Nuxt 4 (prévue la semaine du 7 décembre) ne ferme pas forcément `tar`.

### 2. Des règles métier n'existent que dans le front [vérifié]

- Météo de gouvernance : seuils 14 jours / 50 % et 30 jours / 80 % dans `packages/front/utils/gouvernance.ts:18-19`, calculés avec l'horloge du navigateur. Rien dans le domaine, l'application ni l'API : le chat, le MCP et les exports ne la connaissent pas.
- Conflits de priorité des adhérences : `packages/front/utils/adherences.ts:111-139`. Seuil « élevé » : `seuil × 2,5` (`:41`).
- Agencement des lots : `packages/front/utils/planning-initiative.ts:59-78` et `:147-155` recopient une règle du serveur ; `OngletPlanning.vue:56-65` fait une requête par initiative voisine.
- Correction : le serveur expose `meteo`, `conflitsPriorite` et les périodes estimées ; le front ne garde que la mise en forme.

### 3. « Extension inactive, aucune trace » : trois mécanismes, pas de point unique

- Garde par use case (`exigerBudget`, `exigerCapacite`), visibilité d'objet (`objetVisible`), masquage de sortie par noms de clés (`masquerCapacite`, `masquerBudget`).
- Le masquage est appliqué à deux endroits : `packages/api/src/routes-aide.ts:38-40` [vérifié : toutes les routes y passent] et `packages/application/src/chat/registre.ts:287-288` (chat et MCP).
- Fragilité : le masquage repère l'objet par son `type` ou une regex d'ID de lot, puis retire des noms de clés. Une sortie aplatie, ou un nouveau champ oublié dans les listes `CLES_*`, fuirait sans bruit. Aucune fuite effective trouvée aujourd'hui, mais l'audit du lot UX-E04-L2 en avait trouvé trois avant correction.
- Correction : un point unique dans la composition des use cases, et un test de propriété — pour chaque lecture, extension inactive, la sortie ne contient aucune clé d'extension.

### 4. Socle contourné et blocs recopiés (front)

Mesure de duplication exacte (blocs identiques d'au moins 8 lignes, hors tests) : domaine 0,2 %, application 0,8 %, api 2,1 %, front 3,4 %, adaptateurs 5,9 %, mcp 7,4 %. Peu de copier-coller exact ; la dérive est dans les motifs réécrits.

Blocs à remonter, par gain décroissant :

| Bloc | Ampleur | Cible |
| --- | --- | --- |
| Gestion d'erreur d'un appel API (`catch`, `lireErreurApi`, clé `erreur.detail`, message `role="alert"`) | 46 fichiers ; message dans 53 | un composable d'envoi et un composant de message |
| Tableaux natifs au lieu du `Tableau` du socle | 24 `<table>` contre 20 usages du socle, dont 11 dans Capacité | migrer les tableaux « liste » |
| Fenêtres modales | `Dialogue` dans 2 fichiers ; 4 `<dialog>` et 3 modales en `div` à la main | tout passer par `Dialogue` |
| Calcul des trimestres | 7 endroits, dont un en heure locale (`utils/scenarios.ts:42`) alors que les autres sont en UTC | un seul utilitaire |
| Frises | 3 moteurs parallèles (planification, roadmap, capacité), 6 composants | une grille commune |
| Formulaires de dépendance et de lot | environ 90 lignes partagées entre `FormulaireDependance`, `FormulaireLot`, `AjoutDependanceRapide` | un sous-composant « choix de dépendance » |
| Bandes transverses | `BandeTransverseCompacte` recopie 44 lignes de `BandeTransverse` | un composant avec option |
| Pastilles éditables | même bloc dans `CelluleLien`, `PastilleChamp`, `MenuStatut` | `PastilleEditable` |
| Saisie numérique | `ChampSaisie` (9 fichiers) à côté de `CelluleChamp` | fusion déjà promise dans `front-nuxt.md` |
| Correspondance alerte → couleur | codée 4 fois | un utilitaire |
| Squelette « modifier une initiative » (application) | 10 à 13 lignes dans `priorite.ts`, `lots.ts`, `capacite.ts`, `validation.ts` ; contrôle du rôle recopié 17 fois | une fonction commune |
| Validation d'entrée (application) | 32 occurrences de `issues[0]?.path.join('.')` | un `validerEntree` |
| Dérivation lot → initiative | 4 variantes, dont 3 hors de `LotIniId` | réutiliser `LotIniId` |
| Lecture de zip protégée | `documents/zip.ts` et `xlsx/lecture.ts`, 32 lignes | module partagé |
| Limiteur de débit par IP et lecture de configuration | en double entre API et MCP | module partagé |

Autres points front : thèmes incomplets (`clair` 53 variables, `sombre` 21, `ardoise` et `chaud` 13 [vérifié] ; aucun test de parité) ; environ 180 types d'API recopiés à la main sans test de contrat ; quatre fichiers trop gros (`OngletPlanning.vue` 962 lignes, `planification.vue` 619, `roadmap.vue` 543, `priorisation.vue` 517).

### 5. Documentation de référence décrochée du code

- `docs/spec.md` : dernière modification le 30 novembre. Aucune mention d'exercice, de snapshot, de budget ni d'adhérence ; il annonce 9 types d'objet, le code en a 11. `typage.md` dit pourtant que les schémas suivent `spec.md`.
- `CLAUDE.md` exige un ADR pour tout changement de schéma. Cinq changements depuis le 1er décembre, aucun ADR : c'est la décision du porteur (« pas d'ADR »), écrite dans les EPIC UX, mais pas dans `CLAUDE.md`. La règle écrite et la pratique divergent.
- `branches.md` dit « on ne pousse qu'à la fin de l'epic » et « chaque epic fusionne dans `develop-cadre` ». La pratique : lots et epics poussés en continu, UX-E04 fusionné dans UX-E05, 51 commits devant `develop-cadre`.
- États du backlog : UX-E04-F01 et F02 « à faire » alors que livrées ; UX-E05 « à faire » alors que fusionné ; 169 cases ouvertes et 0 cochée dans `backlog/ux/`. `backlog/README.md` ignore `ux/`.
- Epics abandonnés présentés comme actuels : UX-E02 (« à faire », maquettes 18 et 19) ; 16 branches UX-E03 poussées ; site statique figé au 3 décembre (13 Mo, ancienne matrice d'adhérences).
- `stockage.md` décrit un observateur de fichiers qui n'est jamais branché au démarrage [vérifié] : l'index n'est reconstruit qu'au lancement.
- `sorties.ts` affirme que chaque sortie est liée au type du use case : 12 schémas sur 51, 0 sur 13 dans `sorties-budget.ts` [vérifié]. Un écart se voit à l'exécution (500), pas à la compilation.

### 6. Structure de l'application

- « Un use case = un fichier » : 202 use cases dans 94 fichiers, dont 44 en portent plusieurs (8 dans `commandes/import.ts`). La règle n'est plus tenue ; à réécrire ou à appliquer.
- Logique métier montée dans l'application : `lirePlanification` (155 lignes, `requetes/planification.ts:128-283`), `deciderAdr` (148 lignes, `commandes/decisions.ts:197-345`).
- Deux modèles de charge sans point de contact : Budget (coût, ETP, transverses en % du build) et Capacité (`chargeJh`, squads, équipes transverses en jours). L'EPIC UX-E04 dit que L5-E01 « n'est pas utilisé dans la campagne », mais son code reste actif. Décision du porteur à écrire : lequel fait foi.
- Le garde-fou de `controle-acces.test.ts` déduit les use cases de tous les exports, moins une liste d'exclusion de 170 noms tenue à la main (`:411`) [vérifié]. À inverser : itérer sur la composition réelle.
- Libellés français écrits dans les objets (14 chaînes dans 9 commandes, 2 dans le domaine), contre « jamais de libellé dans le domaine ».

### 7. Tests promis et absents

- Aucun parcours Playwright, alors que `tests.md` et `front-nuxt.md` les exigent. 15 pages et les routes d'authentification du BFF sont à 0 % de couverture.
- Jeu de calibrage IA absent (15 prompts testés seulement avec un assistant factice).
- Tests de contrat pour 4 ports sur au moins 12 à plusieurs implémentations. Les adaptateurs en mémoire divergent du réel (pas de validation d'ID, recherche par sous-chaîne au lieu de FTS5, pas de tri).
- 16 routes de commande sur 130 sans mention dans les tests de l'API.

### 8. Sécurité, hors `pnpm audit`

- Routes IA sans limite stricte de débit : `proposerComplexite`, `preparerDossierPorte`, `proposerQualificationAdherence`, `proposerArbitrage` ; quatre routes de rendu aussi. Aucun GET ne peut recevoir de limite (`lecture()` n'a pas d'option).
- Écritures non atomiques pour l'historique, les notes compagnon, les pièces jointes, la zone de préparation et les conversations (les objets, eux, le sont).
- Pièces jointes : pas de contrôle de lien symbolique sur `documents/`, contrairement à `_historique/`.
- `restaurerVersion` et `comparerVersions` n'ont aucune route [vérifié] : testés, inatteignables.

## Suites de l'audit des lots 4 à 6

| Constat | État |
| --- | --- |
| M1 fuite Capacité par MCP et chat | traité |
| M3 squad en fin de fenêtre | traité |
| m1 `as unknown as` dans `validation.ts` | traité (5 autres occurrences hors tests) |
| M2 texte d'une décision acceptée modifiable | non traité ; `spec-roadmap.md` et l'ADR se contredisent toujours |
| M4 alertes `pnpm audit` | empiré (11 → 30, dont 18 hautes) |
| m2 entrée castée en ID avant validation | non traité |
| m5 justification de la surcharge transverse | non traité |
| m6, m7, m8, m9 journaux, licence, export | non traités |
| i3, i4 LLD et README périmés | aggravés |
| i5 `!` dans deux composants front | non traité |

## Ordre de correction proposé

1. **Remettre la CI au vert** (`tar`), et mettre `securite.md` à jour.
2. **Aligner les règles écrites sur les décisions prises** : `CLAUDE.md` (ADR, spec), `branches.md`, états du backlog, statut d'UX-E02 et d'UX-E03. Peu de travail, et sans cela tout audit futur relèvera les mêmes écarts.
3. **Point unique de masquage des extensions**, avec son test de propriété.
4. **Remonter au serveur** la météo de gouvernance, les conflits de priorité et les périodes estimées.
5. **Un lot « socle »** : composable d'erreur, `Dialogue`, `Tableau`, trimestres, puis les doublons du tableau ci-dessus ; tests de garde interdisant `<table>` et `<dialog>` hors socle ; parité des thèmes.
6. **Décisions du porteur** : Budget et Capacité (lequel fait foi), texte d'une décision acceptée, « un use case = un fichier », libellés dans les objets, Playwright et calibrage IA (les faire ou retirer la promesse).
7. Le reste au fil de l'eau : limites de débit, écritures atomiques, observateur de fichiers, lien des sorties aux types, découpage des gros fichiers, code mort (28 exports, 3 composants, environ 155 clés de traduction à confirmer).

## Non vérifié

- Divergence réelle entre les types du front et les contrats d'API.
- Contraste AA du thème sombre.
- Comportement en conditions réelles : Docker, fournisseur d'identité, vrai LLM, parcours dans le navigateur.
- Les clés de traduction orphelines (heuristique statique).
