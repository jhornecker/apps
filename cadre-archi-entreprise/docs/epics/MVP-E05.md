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
| Numérotation | `INI-NNN`, `ADR-NNN`, `NC-NNN` (max + 1), `G-NN`, `ENJ-NN`, `APP-NNN`, `REG-<FAM>-NN` (DON, INT, BLD, SAAS, COD, SEC), `REV-AAAA-MM` |

## Hypothèses à valider

1. `REV-AAAA-MM` encode le mois de la séance : une seconde séance dans le même mois est refusée (`objet_deja_existant`) tant que le motif d'ID du domaine n'admet que deux chiffres.
2. Commenter est permis à tout rôle sauf `lecteur`. Joindre un document : architecte et porteur (matrice existante).
3. `DeciderADR` : l'issue `reporte` ou `complement_demande` laisse l'ADR `propose` et se note sur le lien `inscrit_a` ; `accepte`/`refuse` change son statut. Un ADR reporté deux fois est signalé (F04).
4. Un ADR accepté qui `agit_sur` une règle incrémente `version` de la règle et pose `origine: adr`.
5. Les requêtes ne lisent que l'index (CQRS léger) ; les commandes lisent le dépôt.

## Critères de sortie de l'epic
- [ ] `pnpm verifier` passe
- [ ] Chaque commande et requête de la spec (hors lots 2 et 3) a un use case, une route, un test en mémoire et un test de refus par rôle
- [ ] Entrées et sorties validées par zod ; erreurs métier traduites de façon cohérente
- [ ] Aucune logique métier dans une route (test : la route n'importe que `application`)

## Bilan
_À écrire en fin d'epic._
