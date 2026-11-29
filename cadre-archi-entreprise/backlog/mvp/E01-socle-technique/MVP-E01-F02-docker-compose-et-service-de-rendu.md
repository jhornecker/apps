# MVP-E01-F02 · Docker compose et service de rendu

**Epic** : MVP-E01 · Socle technique  
**Lot** : MVP  
**Chaîne d'agents** : LLD court → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Architecture applicative

## Story

En tant qu'administrateur, je veux démarrer la stack (api, front, rendu-python) avec un volume pour le référentiel, afin de déployer l'outil en une commande.

## Critères d'acceptation

- [x] `docker compose up` démarre api, front et rendu-python
- [x] Le référentiel est un volume monté ; le supprimer puis le remonter ne perd aucune donnée
- [x] rendu-python n'écoute que sur le réseau interne
- [x] Images non root, minimales

## Règles métier

- Spec d'epic `docs/epics/MVP-E01.md` (lot L2) en tient lieu de LLD.
- Seul le front publie un port (`CADRE_PORT`, 3000 par défaut) ; api et rendu-python sont sur le réseau `interne` (`internal: true`), sans accès sortant.
- Volume nommé `cadre_referentiel` monté sur `/data/referentiel` ; vérifié par `scripts/verifier-volume.sh`.
- Conteneurs durcis : non root, `read_only`, `cap_drop: ALL`, `no-new-privileges`.

## Cas limites

- Builds derrière un proxy d'entreprise : secret optionnel `ca` (`docker build --secret id=ca,src=<ca.crt>`), sans modifier les Dockerfiles.
- `docker compose down` garde le volume ; `down -v` le supprime (à ne jamais faire en production).

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E01-F02.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
