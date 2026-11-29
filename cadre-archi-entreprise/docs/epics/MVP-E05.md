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

13. `AccepterNCParDerogation` s'appuie sur un ADR déjà accepté par le décideur : elle pose le lien `accepte` (date de revue obligatoire, postérieure à aujourd'hui) et passe la NC à acceptée. L'ADR doit déroger (`agit_sur` / `deroge`) à la règle violée par la NC. « Demander une dérogation » (créer l'ADR proposé depuis la NC) n'est pas une commande de la spec : l'architecte rédige l'ADR (`RedigerBrouillonADR`).
14. `ModifierRegle` direct (architecte) incrémente la version et remet l'origine à `architecte` ; la version née d'un ADR accepté est posée à la décision. Le contenu d'une règle changé « par un ADR » passe donc par deux écritures (ADR décidé, puis `ModifierRegle`) : à resserrer si le client veut une seule version.
15. `MettreAJourApplication` crée l'application si l'ID n'existe pas (la source d'applications fichiers du lot 3 n'existe pas encore) ; un champ non fourni reste inchangé, `null` l'efface.
16. `CreerEnjeu` : validé d'emblée s'il vient du SDSI, proposé s'il est remonté par une initiative (aucune commande de validation dans la spec : à ajouter avec l'écran Enjeux).
17. Requêtes : lecture dans l'index (`Index.lire` ajouté au port, adaptateurs mémoire et SQLite, suite de contrat). Seule l'ancienneté des ADR lit aussi l'historique du dépôt. `LireFiche` rend tous les voisins directs ; la configuration d'affichage (sections, libellés) est appliquée par le client (paramétrage hors de cet epic). Couverture des gaps (Flash et matrice, même calcul) : gaps ouverts ou couverts réduits par au moins une initiative non abandonnée (une initiative clôturée compte). Un gap résorbé reste dans la matrice sans alerte « sans initiative ». `ListerObjets` ne porte pas encore les colonnes issues de croisements (nombre d'initiatives évaluées d'une règle, gaps liés d'un enjeu) ; ni pagination ni plafond (volumes MVP) ; les objets illisibles dans l'index sont ignorés sans signal (à journaliser avec l'observateur).

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe
- [x] Chaque commande et requête de la spec (hors lots 2 et 3) a un use case, une route, un test en mémoire et un test de refus par rôle
- [x] Entrées et sorties validées par zod ; erreurs métier traduites de façon cohérente
- [x] Aucune logique métier dans une route (test : la route n'importe que `application`)

## Bilan
- `pnpm verifier` : 832 tests (482 à la fin d'E04), 0 violation dependency-cruiser. 38 use cases (commandes et requêtes) composés par requête (`composerUseCases`), dont 35 exposés chacun par une route HTTP (`POST /commandes/<usecase>`, `GET` pour les requêtes) ; l'historique (`ListerVersions`, `ComparerVersions`, `RestaurerVersion`, d'E03) n'a pas encore de route, entrées `strictObject` zod, sorties validées, erreurs traduites en un seul endroit (`erreurs.ts`). Test de garde : tout use case exporté figure dans la matrice des rôles et dans le test de refus (non authentifié, sans rôle, chaque rôle).
- Audits L1, L2 et L3 (indépendants, lecture seule) : « à reprendre » les trois fois, tous les points corrigés avec un test chacun. Principaux : numérotation concurrente qui écrasait des objets (verrou d'écriture unique), mises à jour perdues, fuite de message dans les 500, atomicité de `DeciderADR`, ADR non décidables, dérogations sans date de revue, ancienneté des ADR remise à zéro par un commentaire, `ModifierRegle` qui archivait une version sans changement, Flash et matrice qui comptaient autrement les initiatives clôturées, lecture FTS en O(N²). **Les corrections n'ont pas été ré-auditées.**
- Défauts d'intégration trouvés hors audit : le proxy BFF plafonnait tout corps à 1 Mo (une pièce jointe de plus de 750 Ko aurait été refusée) et ne relayait pas `Content-Disposition` (le téléchargement aurait pu s'afficher dans le navigateur). Corrigés ; `NUXT_DOCUMENTS_TAILLE_MAX` doit rester égal à `CADRE_DOCUMENTS_TAILLE_MAX`.
- Dette dite en E04 levée : composition des use cases par requête câblée (dette n°5) ; `/moi` n'est plus la seule route authentifiée.
- **Dette / écarts assumés**
  1. Exclusivité d'écriture limitée au processus : une seconde instance d'API demande un verrou partagé. Les commandes multi-objets (décision d'un ADR et règles, ordre du jour) valident tout avant la première écriture, mais une panne technique entre deux écritures laisse un état partiel.
  2. Le décideur d'un ADR n'est pas comparé à l'utilisateur ; un utilisateur architecte et décideur peut tout faire seul (séparation à trancher avec le client).
  3. Pas de pagination ni de plafond SQL sur `ListerObjets` et `Rechercher` ; les objets illisibles dans l'index sont ignorés sans signal ; colonnes croisées des listes (initiatives évaluées d'une règle, gaps liés d'un enjeu) absentes ; la configuration d'affichage de `LireFiche` reste à écrire (paramétrage).
  4. Une règle modifiée « par un ADR » prend deux versions (décision, puis `ModifierRegle`) ; aucune commande ne valide un enjeu proposé ni ne crée l'ADR de dérogation depuis une NC ; les actions de revue ne sont pas reportées sur les fiches ; l'ordre des initiatives d'une séance n'est pas conservé (le lien `traite` n'a pas d'attribut).
  5. Pièces jointes : type contrôlé par l'extension, pas par les octets ; dépôt en JSON base64 (un tiers de plus en volume) ; fichier orphelin possible si le processus s'arrête entre le dépôt et l'écriture de l'objet.
  6. Schémas de sortie liés au type du use case dans un seul sens (`satisfies`) : un champ retiré du type ne casse pas la compilation ; un test sur jeu peuplé attrape la dérive.
  7. `MettreAJourApplication` crée une application inconnue (faute de frappe sur l'ID = application fantôme) ; l'index SQLite passe en version de schéma 2 (reconstruit au démarrage).
  8. L'API n'expose pas encore `Jurisprudence` ni les commandes de lots 2 et 3 (import, livrables, thème, connecteur).
- Prochain epic : à définir (E06 : socle du front, ou rendu et livrables).
