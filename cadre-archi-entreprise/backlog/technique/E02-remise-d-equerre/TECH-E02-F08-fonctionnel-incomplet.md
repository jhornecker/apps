# TECH-E02-F08 · Fonctionnel incomplet relevé par l'audit

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P2  
**Chaîne d'agents** : architecte-lld si besoin → dev-back / dev-front  
**Source** : audit Opus P2 et P3-9 ; idéation (mémoire du projet)

## Story

En tant qu'utilisateur, je veux que les écrans livrés ne montrent pas d'identifiants bruts ni de fonctions annoncées sans effet, afin que l'application tienne ce qu'elle affiche.

## Constat et correction attendue

| Constat | Fichier | Correction | Décision |
| --- | --- | --- | --- |
| Aucun adaptateur `NomsPersonnes` branché en production : l'idéation affiche des identifiants | `packages/api/src/main.ts` | adaptateur qui lit `AnnuairePersonnes` avec un cache (pas de fusion des deux ports). Attention : l'idée garde `creePar` = `sub` du jeton, alors que l'annuaire indexe par `oid` Entra. Il faut enregistrer l'`oid` au dépôt (ou une table `sub → oid`), sans quoi aucun nom ne sera trouvé. | petite LLD |
| Archivage groupé des idées sans écran | idéation, commande d'archivage multiple | écran de sélection multiple pour l'architecte, ou retirer la commande | porteur |
| Rappel d'expiration des idées non envoyé (seul « Expire le » s'affiche) | idéation | envoi par le port de notification 14 jours avant, ou retirer la promesse | porteur |
| Les choix du menu des pastilles du budget sont écrits en dur dans le front (fil « Clarifier l'arbitrage annuel du budget ») | front budget, menu des pastilles | le serveur sert les choix permis (selon l'état et le rôle), le front les affiche ; une règle reste côté serveur | — |
| Une personne sans rôle déclenche des lectures inutiles (badges, extensions) qui reçoivent 403, ignorées sans bruit | front, chargement initial | ne pas lancer ces lectures quand `/moi` rend `roles: []` | — |

## Test de fin

- [ ] En production simulée (annuaire de test), l'idéation affiche des noms complets.
- [ ] Aucune requête 403 au chargement pour une personne sans rôle (test de montage ou e2e).
- [ ] Le menu des pastilles du budget n'affiche que les choix rendus par le serveur (test de route et test de montage).
- [ ] Les deux points idéation tranchés et faits, ou retirés de l'écran.

## Avancement (12 déc.)

- Fait : plus de lectures 403 au chargement pour une personne sans rôle (badges et extensions non lus, test `sans-role-lectures`).
- Fait : les choix de la pastille de l'annuelle sont servis par le serveur (`choixRetention` sur chaque ligne de la grille, vide hors annuelle ; ordre, campagne à ouvrir, hors portefeuille). Le front ne fait plus que les afficher ; la chaîne `campagnesPeriode` est retirée du front.
- Décision du porteur (12 déc. 10h53) : **retirer les deux** points idéation. Aucun rappel n'était envoyé, la LLD le dit ; seul « Expire le … » s'affiche. `archiverIdees` n'accepte plus qu'une idée par appel (archivage groupé refusé, test ajouté).
- Fait (LLD `docs/lld/noms-personnes.md`) : `NomsPersonnesAnnuaire` (annuaire en cache 5 min, rien si annuaire inactif ou en panne) branché dans `api/src/main.ts` quand l'annuaire est actif ; correspondance `sub → oid` notée par les gestes d'idéation dans `parametrage/correspondance-personnes.json` (hors export). Tests : `noms-personnes.test.ts`, `reactions-idees.test.ts`.
- Pas vérifié : un test de bout en bout de la route `/idees` avec annuaire (N4) et un essai sur un vrai tenant Entra.
