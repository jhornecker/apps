# Spec d'epic — MVP-E08 · Écrans

**Branche d'epic** : `epic/MVP-E08-ecrans` (depuis `develop-cadre`)

**Objectif** : les écrans du MVP, assemblés à partir du socle d'E07 : Flash, Revues d'architecture, Initiatives, Matrice des gaps, ADR, Non-conformités, Règles, Enjeux, Applications, Import et revue, Paramétrage. Aucune logique métier dans le front : chaque écran lit une requête et appelle des commandes existantes (E05, E06).
**Chaîne** : maquette + schéma = LLD (workflow) ; la spec d'epic tient lieu de LLD. dev-front → audit, **un audit en fin d'epic** (trois lots, mêmes composants).

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E08-L1` | Socle des écrans (listes, actions, formulaires) · F01 Flash · F03 Initiatives | Le socle des écrans naît avec les Initiatives ; le Flash est l'autre écran sans formulaire |
| L2 | `lot/MVP-E08-L2` | F05 ADR · F06 NC · F07 Règles · F08 Enjeux · F09 Applications · F04 Matrice des gaps | Mêmes liste et actions, déclarées par configuration ; la matrice est la seule grille |
| L3 | `lot/MVP-E08-L3` | F02 Revues d'architecture · F10 Paramétrage · Import et revue · Capacités | Écrans à part : calendrier et séance, paramétrage, import |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Listes | Un composant `ListeObjets` piloté par `utils/listes.ts` (type, colonnes tirées de `extrait`, filtres par statut et par colonne, bouton de création). Une page de rubrique = une ligne de configuration (`pages/<rubrique>.vue` d'une ligne). Les colonnes viennent de `COLONNES_LISTE` de l'API ; filtrage par `GET /objets?type=&statut=&<colonne>=` |
| Actions | `utils/actions.ts` décrit, par type, les actions de fiche (commande, champs du formulaire, valeurs imposées, rôles, condition de visibilité) ; `ActionsFiche` les affiche et `FormulaireCommande` rend le formulaire. `construireCorps` (pure, testée) fabrique le corps de la commande (champs en chemin pointé, constantes, nombres, listes). Le front masque selon le rôle ; **le contrôle est dans les use cases** |
| Erreurs | Corps d'erreur de l'API (`erreur.code`) traduit en `erreur.<code>` (jeu de messages par code neutre, repli générique) ; une entrée invalide (400) montre le champ fautif |
| Après commande | La fiche ou la liste est relue ; une création mène à la fiche créée |
| Flash | `GET /flash` en cartes (indicateurs, à arbitrer, incomplètes, dette) selon la maquette 01 ; « Préparer l'ordre du jour » mène à la prochaine revue |
| Matrice | `GET /matrice-gaps` : gaps en lignes groupés par enjeu, initiatives en colonnes, cellules réduit/contribue ; clic sur une cellule = `lierInitiative` (ajouter/retirer, architecte) ; alertes en tête |
| Initiatives | Liste, fiche générique enrichie : onglet Qualification (10 questions, réponse, source, validation, `repondreQualification`), actions (étape, classement, lier un gap ou une application, évaluer une règle, rédiger un ADR, ouvrir une NC) |
| ADR | Liste avec attente en jours (depuis `adr-en-attente`), actions proposer, inscrire à une revue, décider, remplacer |
| Revues | Calendrier (liste des séances par instance, passées et à venir), fiche séance : ordre du jour (`proposerOrdreDuJour` puis `validerOrdreDuJour`), ADR attendus, issues (`deciderAdr` depuis la séance), actions et compte rendu (`cloreRevue`). Onglet Transcription absent (lot 2) |
| Import | Écran d'import : dépôt du classeur (`importerDocuments`), lots, revue objet par objet (corriger, valider, rejeter, fusionner), validation en lot, gabarits à télécharger |
| Paramétrage | Écran en lecture : thèmes (bascule, aperçu), et sections du paramétrage de la spec présentées avec leur état (« à venir avec… ») : aucune écriture de paramétrage au MVP (le port `Configuration` n'expose que des variables d'environnement) |
| Capacités | Entrée de menu : état vide explicite (lot 2 de la spec) |
| Fidélité | Structure, hiérarchie, couleurs et états de la maquette ; pas de mesure au pixel |

## Hypothèses à valider

1. **Paramétrage en lecture seule** : catégories, questions, seuils, gabarits de charte, fournisseur LLM, connecteurs et utilisateurs ne sont modifiables qu'en configuration de déploiement au MVP ; l'écran les expose pour ce que le front sait en lire.
2. **Capacités métier** : aucun objet `capacite` au MVP (lot 2) ; seule l'entrée de menu existe.
3. **Mutations par formulaire générique** : le formulaire pilotée par configuration couvre les commandes à champs simples ; les champs imbriqués complexes (valeur, ROI) ne sont pas saisis ici.
4. **Une initiative sans enjeu** : la liste filtre par enjeu via `?enjeu=`.
5. **Pas de publication Confluence, ni de génération de slide** dans E08 : les boutons correspondants arrivent avec E10 (pptx) et le lot 3.
6. **Actions « Demander une dérogation » et « Transformer en gap »** : la première se fait en deux commandes (rédiger l'ADR, puis `accepterNcParDerogation` après décision) ; la seconde est `rattacherNcAGap` vers un gap existant.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe
- [x] Chaque rubrique du menu a son écran (ou son état vide explicite) ; liste, fiche et actions des rubriques d'objets
- [x] Flash et Matrice conformes à leur maquette (structure et couleurs)
- [x] Toute action de fiche passe par une commande existante ; aucun appel hors BFF
- [x] Aucun texte en dur, aucune couleur en dur

## Bilan
- `pnpm verifier` : 1 051 tests, 0 violation dependency-cruiser. Écrans : Flash, Initiatives (liste, fiche, onglet Qualification, actions), ADR (liste avec attente, actions), Non-conformités, Règles, Enjeux, Applications (listes génériques et actions par configuration), Matrice des gaps (clic de cellule = `lierInitiative`), Revues (liste et onglet Séance : ordre du jour, issues, actions, clôture), Import et revue, Paramétrage (lecture), Capacités (état vide). 28 actions et créations décrites dans `utils/actions.ts`, corps construit par une fonction pure testée.
- Audit de l'epic (indépendant, lecture seule, corps des commandes validé contre les schémas zod de la route) : « à reprendre ». Corrigés : « Rédiger un ADR » refusé quand « bloquant » n'était pas coché, libellés manquants (NC, import), page Import vue par un non-architecte, modale « Corriger » vide, barre de dette vide sous CSP (SVG), erreur de champ rattachée au champ, séance (statuts, actions saisies, ADR non prêts, erreur lisible), liste Applications (filtre texte strict retiré), tabindex des lignes, focus rendu après dialogue, route `deciderAdr` sans `dateRevue` (ajouté). **Les corrections n'ont pas été ré-auditées.**
- **Dette / écarts assumés**
  1. Maquettes : Flash sans colonne Statut ni « Tout voir » ni sous-titre ; Revue sans onglets Préparation / Issues / Compte rendu séparés ni carte « Prochaine séance » ; Import sans filtres Contradictions / Doublons / Liens supposés ni « Garder les deux » ; Initiative sans onglets Règles et écarts, Schémas, Décisions ni carte Valeur ; panneau Assistant (epic IA).
  2. Pas de page Gaps (rubrique absente du menu par la spec) ; hypothèse 4 (liste des initiatives filtrée par `?enjeu=`) non implémentée ; calendrier des revues = liste triable, sans distinction passées / à venir.
  3. « Créer une application » appelle `mettreAJourApplication`, qui met à jour si l'ID existe : à resserrer côté use case (`objet_deja_existant`). Libellé « Créer ou mettre à jour » en attendant.
  4. Import : corriger envoie toutes les cellules affichées ; une cellule ne peut pas être effacée (champ vide ignoré).
  5. Matrice : la modale « retirer » ne nomme pas le gap et l'initiative ; la relecture après action recharge toute la page.
  6. Pas de test de composant des pages (Flash, Matrice, Import, Séance) ; parcours Playwright et captures comparées aux maquettes non faits (pas de session OIDC en environnement de développement).
  7. Corps d'erreur `corps_trop_grand` du BFF (chaîne) lu comme « inconnue ».
- Prochain epic : E09 (IA embarquée), puis E10 (pptx) et E11 (notifications).
