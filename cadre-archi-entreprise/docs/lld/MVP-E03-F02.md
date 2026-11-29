# LLD court — MVP-E03-F02 · Historique des versions

## Port (`DepotObjets`)
Ajout : `enregistrerModificationExterne(id): Promise<boolean>` — compare le fichier courant à la dernière écriture de l'application ; si différent, historise et marque « hors application ». `true` si une modification a été enregistrée. Le dépôt en mémoire retourne toujours `false`.

## Adaptateur `fichiers`
- Copie « dernière écriture de l'application » : `_historique/<ID>/_courante` (sans extension `.md` : invisible pour `versions()`), écrite **avant** le `rename` de l'objet (restaurée en cas d'échec), supprimée à la suppression.
- `enregistrerModificationExterne` :
  - pas de copie `_courante` mais un fichier présent (créé hors application) → version courante archivée `…-inconnu-hors-application.md` ;
  - copie ≠ fichier → la copie (dernière version de l'application, auteur lu dans `modifiePar`) est archivée en version normale, puis le fichier modifié en `…-inconnu-hors-application.md`, et la copie est remplacée ;
  - identiques → `false`.
- `ecrire` et `supprimer` appellent d'abord `enregistrerModificationExterne`, puis archivent la version courante **sauf si l'entrée la plus récente de l'historique a le même contenu** (pas de doublon).
- `reconcilierTout()` : balaie les huit dossiers au démarrage (modifications faites application arrêtée).
- Date d'une version hors application = instant de détection (l'horloge du système de fichiers n'est pas fiable).

## Use cases (`application`)
- `comparerObjets(a, b)` (pur) : différences d'en-tête champ par champ (`chemin`, `avant`, `apres`) et différence de corps ligne à ligne (LCS).
- `listerVersions` (requête), `comparerVersions` (requête ; `ref` ou `'courante'`), `restaurerVersion` (commande : relit la version, met `modifieLe`/`modifiePar`, écrit via `DepotObjets`, réindexe — une nouvelle version, jamais un retour en arrière destructif).

## Tests
Contrat étendu ; hors application sur disque (modification, création, doublon évité, `reconcilierTout`) ; use cases avec adaptateurs en mémoire ; comparaison (champs, corps, identiques).
