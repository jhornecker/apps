# LLD court — MVP-E03-F01 · Adaptateur fichiers .md

Implémente `DepotObjets` (`@cadre/application`) dans `packages/adaptateurs/fichiers`.

## Fichiers
- `casse.ts` : conversion récursive des **clés** `camelCase` ↔ `snake_case` (valeurs intactes). Seul endroit du code où elle a lieu.
- `format.ts` : `serialiser(objet)` / `analyser(texte)` — en-tête YAML (schéma `core`, dates en texte) + corps, délimités par `---`. L'objet est re-validé par `Objet` avant écriture, ce qui fixe l'ordre des clés (ordre du schéma).
- `chemins.ts` : dossier par type, chemin dérivé d'un ID validé, confinement sous la racine, refus des liens symboliques.
- `depot-fichiers.ts` : `DepotFichiers implements DepotObjets` (`lire`, `lister`, `ecrire`, `supprimer`, `versions`, `lireVersion`) ; `listerAvecAnomalies(type)` en plus du port.

## Règles
- Dossiers : `initiatives adr regles gaps enjeux applications nc revues`.
- Écriture : temporaire dans le dossier cible → `fsync` → `rename`. Échec : temporaire supprimé, ancien fichier intact.
- Historique : `_historique/<ID>/<date>-<auteur>[~n][-hors-application].md` ; date = instant de l'horloge, `:` → `-` ; auteur assaini `[A-Za-z0-9._-]`, sinon `_` ; `~n` désambiguïse un instant identique. `ref` = nom sans `.md`.
- Suppression logique : archive la version courante, puis déplace vers `_corbeille/<dossier>/<ID>.md`.
- Erreurs : `objet_introuvable`, `fichier_invalide` (YAML ou schéma), `chemin_hors_racine`, `version_introuvable`.

## Tests
Contrat `DepotObjets` sur répertoire temporaire ; aller-retour des 8 exemples de la spec ; clés `snake_case` et ordre stable sur disque ; écriture atomique (rename en échec) ; IDs hostiles (`..`, `/`) ; fichier invalide ignoré par `lister` et signalé par `listerAvecAnomalies`.
