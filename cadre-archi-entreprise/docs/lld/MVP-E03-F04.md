# Note de conception — MVP-E03-F04 · Observateur de fichiers (dev-back direct)

`ObservateurFichiers` dans `packages/adaptateurs/fichiers` (dépend de `DepotFichiers` et du port `Index`).

- `demarrer()` : `reconcilierTout()` (modifications faites application arrêtée), puis surveillance `chokidar` des huit dossiers de types ; résolu quand l'observateur est prêt. `arreter()` ferme.
- Événements `add` / `change` : l'ID vient du nom de fichier (validé par `ObjetId`, sinon ignoré) → `enregistrerModificationExterne(id)` → `lire(id)` → `Index.indexer`. Fichier invalide : **signalé** (callback `surAnomalie` et liste `anomalies()`), retiré de l'index, l'observateur continue. Un fichier redevenu valide efface l'anomalie.
- Événement `unlink` : `Index.retirer(id)`.
- Fichiers temporaires (`.xxx.tmp`), `_historique`, `_corbeille`, `documents`, `parametrage` ignorés ; `awaitWriteFinish` (100 ms) évite de lire un fichier à moitié écrit.
- Les écritures de l'application ne sont pas des modifications externes : la copie `_courante` (F02) est écrite avant le `rename`, la comparaison de contenu les écarte. Ce mécanisme remplace le « jeu d'empreintes » prévu dans la spec d'epic.
- Événements traités en file (un à la fois) pour garder l'ordre.

Tests : création, modification, suppression visibles dans l'index en moins de 2 s ; écriture de l'outil non marquée hors application ; fichier invalide signalé sans bloquer, puis corrigé ; démarrage avec modifications préalables.
