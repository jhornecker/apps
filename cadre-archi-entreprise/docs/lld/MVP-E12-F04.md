# LLD — MVP-E12-F04 · Commandes de modification des objets

**Statut** : validé avec la spec d'epic (E12) ; implémenté dans le lot L3.

## Décision

Une **seule commande générique** `ModifierObjet { id, champs }`, pilotée par une **liste blanche unique par type** (domaine), à la place d'une commande par type : six commandes quasi identiques dupliqueraient la liste de ce qui est modifiable, et le formulaire de F05 en aurait six copies. `regle` et `application` gardent leurs commandes dédiées (`modifierRegle` : version et origine ; `mettreAJourApplication` : upsert), mais figurent dans la même liste blanche pour que le formulaire ait une seule source.

## Domaine (`packages/domaine/src/modifiable.ts`)

| Type | Champs modifiables | États où l'objet est modifiable | Jamais par cette commande |
| --- | --- | --- | --- |
| initiative | titre, tags, categorie, sponsor, porteur, echeance, valeur, corps | tous sauf `cloturee`, `abandonnee` | statut (étapes), classement (`classerInitiative`), qualification et complétude (`repondreQualification`) |
| adr | titre, decideur, tags, corps | tous ; **décidé** (accepté, refusé, remplacé, déprécié) : `titre`, `tags`, `corps` seulement (F06) | statut et dates de décision (`proposerAdr`, `deciderAdr`), `generePar`, `validePar` |
| gap | titre, priorite, etatActuel, etatCible, tags, corps | `ouvert`, `couvert` | statut |
| enjeu | titre, origine, porteur, indicateur, horizon, tags, corps | `propose`, `valide` | statut |
| nc | titre, gravite, source, responsable, echeance, tags, corps | `ouverte`, `en_remediation` | statut (`leverNc`…), liens `remediee_par` et `accepte` |
| revue | titre, instance, date, dureeMin, membres, tags, corps | `planifiee`, `ordre_du_jour_valide` | statut, ordre du jour validé, actions (`cloreRevue`), pack envoyé |
| regle | titre, niveau, force, verification, critere, applicabilite, source, corps | `brouillon`, `active` | statut (transitions), version, origine → `modifierRegle` |
| application | titre, domaine, responsableMetier, responsableIt, nature, editeur, version, stack, hebergement, finSupport, time, timeJustification, criticite, adequationFonctionnelle, santeTechnique, corps | tous | statut → `mettreAJourApplication` |

Jamais modifiables, pour aucun type : `id`, `type`, `creeLe`, `creePar`, `modifieLe`, `modifiePar` (posés par le serveur), `liens` (commandes dédiées), `commentaires` et `piecesJointes` (leurs commandes), historique.

Exports : `CHAMPS_MODIFIABLES`, `STATUTS_MODIFIABLES`, `champsModifiables(type)`, `estModifiable(type, statut)`.

## Application (`commandes/modifier-objet.ts`)

```
ModifierObjet { id: ObjetId, champs: Record<string, unknown> } → Result<Objet, ErreurCommande>
champsModifiablesPour(objet, utilisateur) → readonly string[]      (pure, partagée avec LireFiche)
```

1. `autoriser(deps, 'modifierObjet', id)` : architecte et porteur.
2. Le type vient de l'ID (jamais de l'entrée) ; `regle` et `application` → `validation('type', 'modifier_par_commande_dediee')`.
3. En exclusivité (`enEcriture`) : lecture de l'objet ; **rôle sur cet objet** : l'architecte modifie tout ; un porteur ne modifie qu'une initiative dont il est le `porteur` ou le `creePar`, **tant qu'elle est en brouillon, en qualification ou en instruction** (après l'arbitrage, seul l'architecte), sinon refus `non_autorise` **journalisé** ; décideur et lecteur : refusés par la matrice.
4. État : hors des états modifiables → `etat_incompatible`.
5. Champs : `champs` vide → `aucun_champ` ; un champ hors liste blanche → `validation(<champ>, 'champ_non_modifiable')` (rien n'est écrit, aucun champ n'est ignoré en silence) ; `corps` plafonné à 100 000 caractères.
6. Fusion sur l'objet lu, puis `preparer` : schéma zod du type (valeurs, nullabilité, longueurs), cohérence du domaine, liens existants. `modifieLe` et `modifiePar` viennent de l'horloge et de l'identité.
6 bis. **Conflit** : si `empreinte` est fournie et diffère de l'empreinte du contenu actuel (`empreinteObjet`, hachage du contenu hors `modifieLe` et `modifiePar`), refus `conflit_modification` (409), rien n'est écrit. Absente, la modification passe (dernière écriture gagnante, l'autre version reste dans l'historique).
7. **Sans changement réel** (comparaison après normalisation par le schéma) : l'objet est rendu tel quel, **aucune version d'historique** n'est écrite.
8. Sinon écriture par le dépôt (version précédente copiée dans l'historique) et mise à jour de l'index.

## Lecture (`LireFiche`)

`Fiche.empreinte: string` : empreinte du contenu, à renvoyer à `ModifierObjet`.

`Fiche.modifiable: readonly string[]` : les champs modifiables **pour cet utilisateur et dans l'état actuel de l'objet** (vide si rien n'est permis). Le front n'affiche le mode édition que si la liste n'est pas vide et n'y met que ces champs ; le serveur revalide tout à l'écriture.

## API

`POST /commandes/modifierObjet` — corps `{ id, champs }` (`champs` : objet, validé ensuite par la liste blanche et le schéma), sortie `Objet`. Erreurs : 400 `validation` (champ non modifiable, valeur invalide, aucun champ), 403, 404, 409 `etat_incompatible`.

## Sécurité

- Le rôle est contrôlé dans le use case, **et la propriété de l'objet** pour le porteur (les commandes existantes réservées aux porteurs ne vérifient que le rôle : écart consigné, hors périmètre).
- Aucun champ hors liste blanche n'est écrit, même présent dans le schéma (`statut`, `liens`…).
- L'ID ne contient aucun chemin : validé par son motif avant toute lecture (`charger`).

## Tests

Un par comportement : champ modifiable écrit et indexé ; chaque champ interdit refusé (`statut`, `liens`, `id`, `creePar`…) ; état final refusé pour chaque type ; porteur sur sa propre initiative accepté, sur une autre refusé et journalisé ; décideur et lecteur refusés ; valeur invalide (titre vide, date inexistante) ; sans changement : pas de version d'historique ; historique conservé au changement ; `regle` et `application` redirigés ; `LireFiche.modifiable` selon rôle et état ; matrice des droits et test de refus de la commande.
