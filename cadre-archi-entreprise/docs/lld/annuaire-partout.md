# LLD · L'annuaire partout, et un annuaire par client (TECH-E02-F09)

**Statut** : proposée le 12 déc. 2026 (fil « Remettre le code d'équerre »). Décision du porteur (12 déc., 15h59) : « Oui, annuaire + texte libre » pour les personnes désignées (§ 6). A1 à A3 et B1 à B3 codées le 12 déc. 2026 ; G1 n'est pas codée.

**Statut : A1-A3 et B1-B3 codées.**

- [x] A1 : maquette à un seul registre, `NomsPersonnesAnnuaire` branché (direction rendue), `ANNUAIRE_IDEATION` supprimé. « systeme » se nomme « Cadre » par une constante de l'adaptateur `NomsPersonnesAnnuaire` (identifiant technique des gestes automatiques, absent de tout annuaire).
- [x] A2 : `noms` dans l'historique d'un objet (sortie `{ entrees, noms }`), l'historique d'exercice, la fiche (commentaires, pièces jointes, `validePar`, trace et tâches d'une décision, validations d'une évaluation), `lireValidation` (complexité) et `lireEvaluation`. `noter` dans `ecrireObjet`, socle de toutes les commandes d'écriture d'objet.
- [x] A3 : composant `NomPersonne`, branché sur l'historique, les commentaires, les pièces jointes, les décisions, la validation et l'évaluation.
- [ ] Non couverts : auteurs de `listerVersions` et `comparerVersions`, des snapshots (`SnapshotsExercice`), des idées hors idéation (`creePar`), cartes du chat.
- [x] B1-B3 : personnes désignées par l'annuaire ou en texte libre (§ 4, § 7).
- [ ] G1 (Google) : sur demande du porteur.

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

## 4. Famille B : choisir une personne dans l'annuaire (décidé : annuaire + texte libre)

**Décision du porteur (12 déc., 15h59)** : « Oui, annuaire + texte libre ». Un sélecteur cherche dans l'annuaire, avec repli sur la saisie libre.

### 4.1 Modèle

- Schéma domaine `PersonneDesignee` (`domaine/src/objets/commun.ts`) : union d'un texte libre (`trim`, 1 caractère au moins, comme aujourd'hui) et d'un objet strict `{ annuaire: IdAnnuaire }`. `IdAnnuaire` : identifiant opaque, motif sans espace ni séparateur (`[A-Za-z0-9][A-Za-z0-9._@-]*`), 128 caractères au plus. Dans les fichiers : `porteur: Inès Roux` ou `porteur: { annuaire: u-ines }`.
- **Aucune migration** : les textes existants restent valides.
- Champs concernés : `Initiative.porteur`, `Enjeu.porteur`, `Nc.responsable`, `Capacite.responsableMetier`, `Instance.responsable` (le `responsable` des actions d'une revue, `ActionRevue` ; le texte garde sa borne de 200 caractères). **Restent en texte** : `Initiative.sponsor` (souvent une direction), le schéma `Personne` des auteurs (famille A), `Decision.responsable`, les tâches d'ADR, `Application.responsableMetier` et `responsableIt`.
- Le nom affiché vient de l'annuaire au moment de la lecture (il suit les changements de l'annuaire) ; il n'est jamais stocké.
- **Règle** : pour comparer, trier, chercher ou exporter, on utilise le **nom affiché** (texte, ou nom de l'annuaire par `NomsPersonnes`, repli sur l'identifiant). Pour reconnaître le porteur d'une initiative (droits de modification, Flash, mises en production, budget, notifications), `estPersonneDesignee` compare le texte ou l'identifiant d'annuaire à l'`id` ou à l'`idAnnuaire` de l'utilisateur.

### 4.2 Lecture

Les sorties qui rendent ces champs ajoutent leurs identifiants d'annuaire à `noms` (même mécanique que la famille A, un seul appel `noms(ids)`) : la fiche (porteur, responsable, responsable métier, actions d'une revue) et l'arbre des enjeux (`noms`). La liste rend le **nom affiché** dans `extrait` (donc filtres, tri et recherche de liste portent sur le nom) et l'identifiant d'annuaire à part dans `designees` (colonne → identifiant), pour que l'édition sur place garde le lien. Les sorties destinées aux documents et à l'assistant (dossier de porte B, fiche du chat) rendent le nom en clair.

### 4.3 Recherche

- Requête `rechercherPersonnes({ q })` (application) et route `GET /personnes/recherche?q=`. Réservée à qui a **un rôle** (contrôle dans le use case, refus journalisé ; 401 sans jeton, 403 sans rôle). `q` : de 2 à 80 caractères (400 sinon, validé par zod dans la route puis par le use case).
- Lit `AnnuairePersonnes.lister()`, filtre sans casse ni accents sur le **nom**, au plus 10 résultats triés par nom, chacun `{ id, nom, direction }` : jamais l'adresse ni le rôle. Les personnes sans rôle de l'application sont désignables.
- Annuaire inactif ou en échec : `{ personnes: [], annuaireActif: false }`, jamais une erreur (l'écran garde la saisie libre).
- Maquette : même route par le faux serveur, avec la vraie logique, sur l'annuaire en mémoire.

### 4.4 Écriture

Les commandes qui écrivent ces champs (création d'un enjeu, d'une initiative, d'une NC, d'une capacité ; `modifierObjet` ; `gererActionRevue`) acceptent les deux formes, validées par zod. **Pas de vérification d'existence dans l'annuaire en V1** : l'identifiant est opaque (choix : la vérification par `lister()` coûte un appel au fournisseur à chaque écriture et ferait échouer l'écriture quand l'annuaire est en panne). **L'import (xlsx, collecte) et l'assistant (chat) écrivent du texte libre** : aucune résolution automatique vers l'annuaire en V1.

### 4.5 Front

Composant `ChoixPersonne` (socle) : champ de texte avec suggestions de l'annuaire (appel `personnes/recherche`, anti-rebond de 250 ms, la dernière réponse gagne). Choisir une suggestion retient `{ annuaire: id }` (affiché par `NomPersonne`, bouton pour retirer) ; sinon le texte tapé est gardé en libre. Combobox ARIA, flèches et Entrée, Échap ferme la liste sans fermer le dialogue. Branché par un genre de champ `personne` (`utils/edition.ts`, `utils/actions.ts`) : formulaire de modification de la fiche, cellule de liste modifiable, action d'une revue, création d'un enjeu. En lecture, la fiche, la liste, l'arbre des enjeux et les actions d'une revue montrent le nom.

## 5. Un annuaire par client : Microsoft ou Google (port prévu, non codé)

- Le port `Annuaire` du hub ne dépend déjà d'aucun fournisseur. Ajouter Google, c'est un deuxième adaptateur, `google-workspace`, à côté de `entra-external-id`.
- Le choix passe du hub au client : le registre des clients du hub reçoit `annuaire: 'entra-external-id' | 'google-workspace'` (défaut : `entra-external-id`, pour les clients existants). Le hub garde un adaptateur par fournisseur et choisit celui du client à chaque appel.
- Côté Google, à vérifier au moment du dev :
  - lecture des comptes par l'Admin SDK Directory API (`users.list`), avec un compte de service autorisé par délégation au niveau du domaine, en lecture seule si possible ;
  - Google n'a pas de « rôles d'application » comme Entra. Proposé : un groupe Google par rôle Cadre (ex. `cadre-architecte@…`), lu par `members.list` ; changer un rôle = changer de groupe.
- Rien n'est codé tant que le porteur ne le demande pas.

## 6. Question au porteur (tranchée le 12 déc., 15h59)

Pour les personnes désignées (porteur d'une initiative, responsable d'une NC, etc.) : on les choisit dans l'annuaire, avec repli sur le texte libre (§ 4), ou on garde le texte libre et on ne fait que la famille A ? **Réponse : « Oui, annuaire + texte libre ».**

## 7. Découpage

| Étape | Contenu | Tests |
|---|---|---|
| A1 | maquette : un seul registre, `NomsPersonnesAnnuaire` branché, `direction` facultative | idéation : mêmes noms qu'aujourd'hui ; Paramétrage > Utilisateurs inchangé |
| A2 | `noms` dans les sorties historique, commentaires, pièces jointes, décisions, validations ; `noter` dans le socle des commandes | requêtes : nom rendu, identifiant inconnu rendu tel quel, aucun nom hors des données lisibles |
| A3 | composant `NomPersonne`, branché sur ces écrans | composants : nom ou repli identifiant |
| B1 | domaine : `PersonneDesignee` sur les 5 champs ; adaptation des usages (droits, Flash, notifications, dossier, chat) ; conventions `typage.md` et `stockage.md` | schéma (texte, objet, invalide), lecture fichier YAML des deux formes |
| B2 | `rechercherPersonnes` + `GET /personnes/recherche` (maquette comprise) ; `noms` de la fiche et de l'arbre des enjeux ; nom affiché dans les listes (`extrait`, `designees`) ; écriture des deux formes | recherche (droits, bornes, 10 au plus, aucune adresse, annuaire inactif ou en échec), modification d'un porteur en forme annuaire, liste triée et filtrée par nom |
| B3 | front : `ChoixPersonne`, genre de champ `personne`, lecture par le nom | composant (anti-rebond, dernière réponse gagne, choix, texte libre, clavier), formulaires |
| G1 | adaptateur `google-workspace` du hub et choix par client | sur demande du porteur |
