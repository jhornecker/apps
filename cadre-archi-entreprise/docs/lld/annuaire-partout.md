# LLD · L'annuaire partout, et un annuaire par client (TECH-E02-F09)

**Statut** : proposée le 12 déc. 2026 (fil « Remettre le code d'équerre »). Une question au porteur (§ 6). A1 à A3 codées le 12 déc. 2026 ; B et G1 ne sont pas codées.

**Statut : A1-A3 codées.**

- [x] A1 : maquette à un seul registre, `NomsPersonnesAnnuaire` branché (direction rendue), `ANNUAIRE_IDEATION` supprimé. « systeme » se nomme « Cadre » par une constante de l'adaptateur `NomsPersonnesAnnuaire` (identifiant technique des gestes automatiques, absent de tout annuaire).
- [x] A2 : `noms` dans l'historique d'un objet (sortie `{ entrees, noms }`), l'historique d'exercice, la fiche (commentaires, pièces jointes, `validePar`, trace et tâches d'une décision, validations d'une évaluation), `lireValidation` (complexité) et `lireEvaluation`. `noter` dans `ecrireObjet`, socle de toutes les commandes d'écriture d'objet.
- [x] A3 : composant `NomPersonne`, branché sur l'historique, les commentaires, les pièces jointes, les décisions, la validation et l'évaluation.
- [ ] Non couverts : auteurs de `listerVersions` et `comparerVersions`, des snapshots (`SnapshotsExercice`), des idées hors idéation (`creePar`), cartes du chat.
- [ ] B1-B3 (personnes désignées) et G1 (Google) : en attente de la réponse du porteur.

Demande du porteur (12 déc.) : « il faudra se connecter à l'annuaire, comment l'embarquer ». Puis (12h57) : le lien à l'annuaire doit s'adapter à chaque client, Microsoft (Graph) ou Google (Workspace).

## 1. Ce qui existe

- **Production** : l'API lit l'annuaire par le port `AnnuairePersonnes` (`application/src/ports/annuaire-personnes.ts`). L'adaptateur `hub` (`adaptateurs/annuaire`) appelle le hub, qui parle au fournisseur par son propre port `Annuaire` (`infrastructure/hub/src/annuaire/port.ts`). Un seul adaptateur fournisseur aujourd'hui : `entra-external-id` (Microsoft Graph), plus `memoire` pour les essais.
- **Noms complets** : le port `NomsPersonnes` (LLD `noms-personnes.md`) traduit un identifiant en nom par l'annuaire. Il ne sert qu'à l'idéation.
- **Maquette** : deux registres séparés, l'annuaire de Paramétrage > Utilisateurs (`donnees-utilisateurs.ts`) et `ANNUAIRE_IDEATION` (`donnees.ts`). Les noms diffèrent d'un écran à l'autre.
- **Choix du fournisseur** : une variable du hub (`CADRE_HUB_ANNUAIRE`), donc un seul fournisseur pour tous les clients d'un hub.

## 2. Inventaire des personnes dans le modèle

Deux familles, qui n'appellent pas la même réponse.

| Famille | Champs | Écrit par | Contenu aujourd'hui |
|---|---|---|---|
| A. Auteurs d'un geste | `Commentaire.auteur`, `PieceJointe.ajoutePar`, `Decision.cloturePar`, `Decision.validePar`, `Evaluation.grapheValidePar`, `Evaluation.valideePar`, `Idee.creePar`, auteurs de l'historique | le serveur, depuis l'utilisateur connecté | un identifiant (`sub`) : l'écran montre « b.martin » |
| B. Personnes désignées | `Initiative.porteur`, `Initiative.sponsor`, `Enjeu.porteur`, `Nc.responsable`, `Capacite.responsableMetier`, `Instance.responsable` | une saisie libre de l'utilisateur | un texte (souvent un nom, parfois une direction : « Direction commerciale et ADV ») |

## 3. Famille A : noms complets partout (sans question)

Même mécanique que l'idéation, étendue aux autres lectures. Rien ne change dans ce qui est stocké.

1. Les requêtes qui rendent un auteur (historique, commentaires, pièces jointes, décisions, validations) ajoutent `noms: Record<id, { nom }>` à leur sortie, servi par `NomsPersonnes`. Un identifiant inconnu reste affiché tel quel, sans erreur.
2. La correspondance `sub → oid` est notée par tous les gestes qui écrivent un auteur, pas seulement l'idéation (un appel `noter` dans le socle des commandes, après le contrôle d'accès).
3. Le front affiche `noms[id]?.nom ?? id` par un seul composant `NomPersonne`.
4. **Maquette** : un seul registre. `personnesMaquette()` reçoit les personnes de l'idéation ; `ANNUAIRE_IDEATION` disparaît ; la maquette branche `NomsPersonnesAnnuaire` sur son annuaire en mémoire, comme la production. La direction affichée dans l'idéation devient un champ facultatif `direction` de la personne d'annuaire (Graph : `department` ; Google : `organizations[].department`).

Sécurité : seuls des noms sont rendus, et seulement pour les identifiants présents dans une donnée que l'appelant a déjà le droit de lire.

## 4. Famille B : choisir une personne dans l'annuaire (question au porteur)

Proposé : un sélecteur qui cherche dans l'annuaire, avec repli sur la saisie libre.

- Le champ stocke soit `{ annuaire: "<id>" }`, soit un texte libre comme aujourd'hui. Les données existantes restent des textes valides, sans conversion.
- Le nom affiché vient de l'annuaire au moment de la lecture (le nom suit les changements de l'annuaire).
- `sponsor` reste en texte libre : c'est souvent une direction, pas une personne.
- Recherche réservée aux personnes qui ont un rôle (pas aux personnes sans rôle de l'idéation), et réponse limitée à nom + direction.

Coût estimé : un composant de sélection, une route de recherche, la lecture des noms dans 5 champs. Environ une demi-journée de dev avec les tests.

## 5. Un annuaire par client : Microsoft ou Google (port prévu, non codé)

- Le port `Annuaire` du hub ne dépend déjà d'aucun fournisseur. Ajouter Google, c'est un deuxième adaptateur, `google-workspace`, à côté de `entra-external-id`.
- Le choix passe du hub au client : le registre des clients du hub reçoit `annuaire: 'entra-external-id' | 'google-workspace'` (défaut : `entra-external-id`, pour les clients existants). Le hub garde un adaptateur par fournisseur et choisit celui du client à chaque appel.
- Côté Google, à vérifier au moment du dev :
  - lecture des comptes par l'Admin SDK Directory API (`users.list`), avec un compte de service autorisé par délégation au niveau du domaine, en lecture seule si possible ;
  - Google n'a pas de « rôles d'application » comme Entra. Proposé : un groupe Google par rôle Cadre (ex. `cadre-architecte@…`), lu par `members.list` ; changer un rôle = changer de groupe.
- Rien n'est codé tant que le porteur ne le demande pas.

## 6. Question au porteur

Pour les personnes désignées (porteur d'une initiative, responsable d'une NC, etc.) : on les choisit dans l'annuaire, avec repli sur le texte libre (§ 4), ou on garde le texte libre et on ne fait que la famille A ?

## 7. Découpage

| Étape | Contenu | Tests |
|---|---|---|
| A1 | maquette : un seul registre, `NomsPersonnesAnnuaire` branché, `direction` facultative | idéation : mêmes noms qu'aujourd'hui ; Paramétrage > Utilisateurs inchangé |
| A2 | `noms` dans les sorties historique, commentaires, pièces jointes, décisions, validations ; `noter` dans le socle des commandes | requêtes : nom rendu, identifiant inconnu rendu tel quel, aucun nom hors des données lisibles |
| A3 | composant `NomPersonne`, branché sur ces écrans | composants : nom ou repli identifiant |
| B1-B3 | selon la réponse au § 6 | |
| G1 | adaptateur `google-workspace` du hub et choix par client | sur demande du porteur |
