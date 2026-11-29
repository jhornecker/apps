# Spec d'epic — MVP-E05 · API et use cases

**Branche d'epic** : `epic/MVP-E05-api-et-use-cases` (depuis `develop-cadre`)

**Objectif** : exposer toutes les commandes et requêtes du MVP, une route HTTP par use case, sans logique métier dans les routes. Lève la dette n°5 d'E04 (composition des use cases par requête).
**Chaîne** : complète pour F01, F03, F04 (ports, règles de cohérence, sécurité) ; la spec d'epic tient lieu de LLD. Audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E05-L1` | F01 Squelette · F07 Commentaires et pièces jointes · F02 Commandes initiatives | F01 fixe le patron (helpers d'écriture, route générique, traduction des erreurs) ; F07 apporte `JoindreDocument` que F02 réclame |
| L2 | `lot/MVP-E05-L2` | F03 Commandes ADR · F04 Commandes revues | F04 dépend de F03 (inscription, issues, ordre du jour) |
| L3 | `lot/MVP-E05-L3` | F05 NC et référentiel · F06 Requêtes et vues nommées | Indépendants ; F06 lit tout ce que les lots précédents écrivent |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Écriture | Helpers dans `application/src/commandes/commun.ts` : `charger` (lecture typée), `enregistrer` (validation zod du schéma, cohérence du domaine avec les ADR courants, écriture avec l'auteur = utilisateur courant, mise à jour de l'index), `prochainId` (numérotation par type). Un use case = un fichier, `autoriser` en première ligne |
| Dates | `modifieLe` / `modifiePar` posés par `enregistrer` (horloge, identité) ; jamais fournis par l'appelant |
| Erreurs | Codes neutres retournés. Ajouts au domaine : `objet_deja_existant`, `piece_jointe_refusee`, `etat_incompatible`. Traduction HTTP centralisée (`api/src/erreurs.ts`) : 400 validation, 401, 403, 404, 409 existant/état, 422 règle métier |
| Routes | `POST /commandes/<usecase>` pour chaque commande (corps JSON validé par zod), `GET` pour les requêtes. Une table `ROUTES` (nom, méthode, schéma d'entrée) ; la route n'appelle que le use case composé pour la requête (`composer(deps, identite)`) |
| Sortie | Les objets sont renvoyés tels quels (schémas zod du domaine) ; aucune donnée d'authentification |
| Pièces jointes | Port `StockageDocuments` (déposer, lire), adaptateur mémoire et adaptateur fichiers (`documents/<ID>/<nom régénéré>`). Liste blanche docx, pptx, xlsx, pdf, md, png, jpg ; taille max paramétrable (`CADRE_DOCUMENTS_TAILLE_MAX`, 20 Mo) ; nom = UUID + extension ; téléchargement en `Content-Disposition: attachment` |
| Numérotation | `INI-NNN`, `ADR-NNN`, `NC-NNN` (max + 1), `G-NN`, `ENJ-NN`, `APP-NNN`, `REG-<FAM>-NN` (DON, INT, BLD, SAAS, COD, SEC), `REV-AAAA-NN` (numéro d'ordre de la séance dans l'année de sa date) |

## Hypothèses à valider

1. `REV-AAAA-NN` : `NN` est le numéro d'ordre de la séance dans l'année (l'exemple `REV-2026-12` de la spec n'est alors pas un mois). Plusieurs instances par mois restent possibles.
2. Commenter est permis à tout rôle sauf `lecteur`. Joindre un document : architecte et porteur (matrice existante).
3. `DeciderADR` : l'issue `reporte` ou `complement_demande` laisse l'ADR `propose` et se note sur le lien `inscrit_a` ; `accepte`/`refuse` change son statut. Un ADR reporté deux fois est signalé (F04).
4. Un ADR accepté qui `agit_sur` une règle incrémente `version` de la règle et pose `origine: adr`.
5. `RedigerBrouillonADR` crée un brouillon saisi à la main ; la rédaction par l'assistant arrive avec l'epic IA. `ProposerADR` exige un corps non vide.
6. `ProposerOrdreDuJour` ne modifie rien : il retourne les sujets (ADR requis avant la revue, ADR proposés du plus ancien au plus récent, dérogations échues, initiatives portant une NC majeure). L'ancienneté d'un ADR proposé se mesure depuis sa dernière modification. `ValiderOrdreDuJour` fait foi : il inscrit les ADR retenus, désinscrit les autres et lie les initiatives (`traite`, sans ordre).
7. `DeciderADR` exige une revue à l'ordre du jour validé ; sur une dérogation échue (ADR déjà accepté), l'issue est tracée sur le lien sans changer le statut. `CloreRevue` exige une issue pour chaque ADR inscrit, et fait passer la séance par `tenue` puis `close`.
8. Le décideur d'un ADR (`decideur`, texte libre) n'est pas comparé à l'utilisateur qui décide : tout utilisateur de rôle `decideur` peut trancher tout ADR, et un utilisateur à la fois architecte et décideur peut rédiger, proposer et décider seul. Séparation des tâches à trancher avec le client.
9. `DeciderADR` : seuls les ADR proposés, ou acceptés au titre d'une dérogation (lien `accepte`), reçoivent une issue. Accepter un ADR qui déroge exige un lien `accepte` (date de revue) ; maintenir une dérogation échue exige une nouvelle `dateRevue` postérieure à la séance. Les écritures (ADR puis règles) sont préparées et validées avant la première ; seule une panne technique peut en laisser une moitié.
10. L'ancienneté d'un ADR proposé se mesure depuis son passage à `propose` (retrouvé dans l'historique). `ProposerOrdreDuJour` retient aussi les ADR requis avant une revue passée, une date échue, ou la fin d'instruction d'une initiative en instruction ou en arbitrage ; les ADR reportés deux fois passent en tête.
11. Toute écriture du référentiel est exclusive (verrou unique du processus) : une commande qui touche plusieurs objets ne s'entrelace jamais avec une autre. Un déploiement à plusieurs instances d'API demandera un verrou partagé.
12. Les requêtes ne lisent que l'index (CQRS léger) ; les commandes lisent le dépôt.

10. `AccepterNCParDerogation` s'appuie sur un ADR déjà accepté par le décideur : elle pose le lien `accepte` (date de revue obligatoire) et passe la NC à acceptée. « Demander une dérogation » (créer l'ADR proposé depuis la NC) n'est pas une commande de la spec : l'architecte rédige l'ADR (`RedigerBrouillonADR`).
11. `ModifierRegle` direct (architecte) incrémente la version et remet l'origine à `architecte` ; la version née d'un ADR accepté est posée à la décision. Le contenu d'une règle changé « par un ADR » passe donc par deux écritures (ADR décidé, puis `ModifierRegle`) : à resserrer si le client veut une seule version.
12. `MettreAJourApplication` crée l'application si l'ID n'existe pas (la source d'applications fichiers du lot 3 n'existe pas encore) ; un champ non fourni reste inchangé, `null` l'efface.
13. `CreerEnjeu` : validé d'emblée s'il vient du SDSI, proposé s'il est remonté par une initiative (aucune commande de validation dans la spec : à ajouter avec l'écran Enjeux).
14. Requêtes : lecture dans l'index (`Index.lire` ajouté au port, adaptateurs mémoire et SQLite, suite de contrat). Seule l'ancienneté des ADR lit aussi l'historique du dépôt. `LireFiche` rend tous les voisins directs ; la configuration d'affichage (sections, libellés) est appliquée par le client (paramétrage hors de cet epic). Couverture des gaps du Flash : gaps ouverts ou couverts réduits par au moins une initiative active.

## Critères de sortie de l'epic
- [ ] `pnpm verifier` passe
- [ ] Chaque commande et requête de la spec (hors lots 2 et 3) a un use case, une route, un test en mémoire et un test de refus par rôle
- [ ] Entrées et sorties validées par zod ; erreurs métier traduites de façon cohérente
- [ ] Aucune logique métier dans une route (test : la route n'importe que `application`)

## Bilan
_À écrire en fin d'epic._
