# LLD · Noms complets des personnes en production (TECH-E02-F08)

**Statut** : codée le 12 déc. 2026 (N1 à N3) (fil « Remettre le code d'équerre »). Petite LLD : un adaptateur et une table de correspondance, sans changer le modèle des idées.

## 1. Constat

- L'idéation affiche le demandeur et les commentateurs par le port `NomsPersonnes` (`application/src/ports/noms-personnes.ts`). Seule la maquette branche un adaptateur (`NomsPersonnesMemoire`). En production, `api/src/main.ts` n'en branche aucun, donc l'écran montre des identifiants.
- Les idées enregistrent `creePar`, et les commentaires ou gestes leur `par`, avec `Utilisateur.id`, c'est-à-dire la revendication `sub` du jeton.
- L'annuaire (`AnnuairePersonnes`, Graph chez Entra) indexe les personnes par `oid`. Chez Entra, `sub` est propre à chaque application et ne se retrouve pas dans Graph. `Utilisateur.idAnnuaire` porte déjà `oid` (à défaut `sub`).
- Conséquence : même avec un adaptateur branché sur l'annuaire, aucun `sub` stocké ne serait trouvé.

## 2. Choix

**Table de correspondance `sub → idAnnuaire`, tenue par le serveur, plus un adaptateur qui lit l'annuaire avec un cache.**

On ne touche ni au schéma de l'idée ni à l'identité (`Utilisateur.id` reste `sub`). Les contrôles « c'est mon idée » ne changent donc pas.

Alternative écartée : faire de `oid` l'identifiant de l'utilisateur. C'est plus propre à terme, mais ce changement d'identité touche tous les `creePar`, `perimetres.yaml` et les journaux. Il demande une conversion des données. À reprendre avec le découpage cœur/pétales si le porteur le veut.

### 2.1 Correspondance

- Nouveau port `CorrespondancePersonnes` :
  - `noter(id, idAnnuaire): Promise<void>` ;
  - `idsAnnuaire(ids): Promise<Record<id, idAnnuaire>>`.
- Adaptateur fichier : `parametrage/correspondance-personnes.json`, sous la forme `{ "<sub>": "<oid>" }`.
  - C'est la seule donnée ajoutée : deux identifiants techniques opaques, ni nom ni adresse.
  - Le fichier est hors export (`FICHIERS_NON_EXPORTES`), comme `parametrage/idees-passees.json`.
  - Il est écrit seulement quand la valeur change (une écriture par personne, une fois).
- Qui écrit : les use cases d'idéation qui enregistrent une personne (déposer, commenter, incorporer, écarter, archiver, restaurer). Chacun appelle `noter(u.id, u.idAnnuaire)` si `idAnnuaire` est présent et différent de `id`.
  - C'est le code qui écrit, après le contrôle d'accès.
  - Un échec d'écriture de la correspondance ne fait jamais échouer le geste : il est journalisé (`correspondance_personne_echec`), sans identifiant en clair.

### 2.2 Adaptateur `NomsPersonnesAnnuaire`

Il est construit avec `AnnuairePersonnes` et `CorrespondancePersonnes`. Pour `noms(ids)` :

1. il traduit chaque `id` en `idAnnuaire` par la correspondance ; un `id` sans correspondance est essayé tel quel, ce qui couvre les fournisseurs où `sub` = identifiant d'annuaire ;
2. il lit `annuaire.lister()` à travers un cache mémoire de 5 minutes, par instance ; un échec de l'annuaire rend `{}` et l'écran garde les identifiants, sans jamais d'erreur ;
3. il rend `{ [id]: { nom, direction: null } }`, sans adresse, rôle ni date.

`annuaire.actif === false` (adaptateur `aucun`) : rien n'est lu, le résultat est `{}`.

Branchement dans `api/src/main.ts` : quand l'annuaire est actif, `nomsPersonnes: new NomsPersonnesAnnuaire(annuaire, correspondance)`. La maquette garde `NomsPersonnesMemoire`.

## 3. Sécurité

- Le port ne rend que le nom, déjà visible de toute personne connectée sur une idée (règle de l'idéation : pot commun). Il ne rend ni adresse ni rôle.
- Une personne sans rôle déclenche la lecture de l'annuaire côté serveur, avec les droits de l'application et non les siens. Elle ne reçoit que les noms des personnes citées par les idées qu'elle peut lire.
- Le cache est par processus et donc par client : la pile est isolée par client dans le déploiement multi-client.

## 4. Découpage

| Étape | Contenu | Tests |
|---|---|---|
| N1 | port `CorrespondancePersonnes`, adaptateurs mémoire et fichier | unitaires : une écriture par changement, fichier absent = vide, fichier invalide = vide plus journal |
| N2 | appels `noter` dans les use cases d'idéation | un dépôt par un utilisateur `sub ≠ oid` note la correspondance ; un échec d'écriture ne bloque pas le geste |
| N3 | `NomsPersonnesAnnuaire` (cache, repli) et branchement dans `main.ts` | annuaire de test : noms complets rendus, `sub` traduit, annuaire en panne = `{}`, `actif=false` = `{}`, cache = un seul `lister()` en 5 min |
| N4 | test de bout en bout API (annuaire en mémoire) : la liste et la fiche d'une idée montrent les noms | route `/idees` |

## 5. Limite connue

Les idées déposées avant N2 n'ont pas de correspondance. Leur auteur apparaît dès qu'il refait un geste d'idéation (vote non compris). Il n'y a pas de rattrapage : en production, il n'existe pas encore d'idées réelles.
