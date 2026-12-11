# LLD — Idéation : le pot commun des idées (UX-E17)

**Base** : `lot/ideation` (tête 63a20574, partie de `epic/UX-E05-refonte-adherences` à 6749fe57) · **PNG validés** : dossier projet `ideation/` (01 à 10, 05 « Incorporer », 09b vue gouvernance), validés par le porteur le 11 décembre 2026 · **Date** : 11 décembre 2026.

**Ordre de travail** : le porteur a demandé la conception avant la maquette Vue (« on lance la conception »). La maquette Vue de l'idéation n'existe pas encore. Comme la maquette exécute les vraies routes, elle sera construite sur ce découpage : chaque étape serveur ci-dessous est d'abord montrée dans la maquette, puis validée.

**Rien n'est versé** dans `epic/UX-E05-refonte-adherences` ni dans `develop-cadre` tant que le porteur ne l'a pas dit.

Pas d'ADR projet : les décisions sont notées ici et dans `backlog/ux/E17-ideation/EPIC.md`, puis dans `docs/conventions/typage.md` et `stockage.md` au développement.

Données : tous les noms, idées et montants de ce document sont fictifs.

## 0. En bref

- **Une idée a sa propre fiche** (`IDE-NNN`, dossier `idees/`). À l'écran, c'est « une initiative pas encore qualifiée » ; à l'incorporation, le serveur **crée l'initiative** (`INI-NNN`, statut « En qualification ») et l'idée garde la trace « devenue INI-015 ». C'est ce que montrent les PNG 01, 05 et 07. Cela précise la décision D2 (« une initiative au statut idée ») : **Q1 tranchée le 11 décembre 2026, fiche à part** (§ 2.1).
- **Pas de rôle pour l'idéation** (Q2, tranchée par le porteur le 11 décembre 2026 : « une page par défaut accessible à tous, même sans rôle ») : toute personne **connectée** (domaine autorisé) accède aux idées, même sans rôle Cadre. Sans rôle, elle ne voit **que** les idées : ni initiative, ni budget, ni roadmap. C'est une exception à la règle `aucun_role` (§ 3.1), limitée aux routes de l'idéation.
- **Pot commun** : toute personne qui a un rôle voit toutes les idées. Les routes de l'idéation ne renvoient que des champs d'idée, plus l'ID et le titre des enjeux visés.
- **Gestes** : déposer, modifier (le demandeur, tant que l'idée est à l'étude), soutenir « +1 » (retirable), commenter, « Je veux contribuer », « Pas pour moi » (privé), proposer un rapprochement. **Incorporer** et **écarter** : architecte et gouvernance (rôle `decideur`) partout ; porteur de portefeuille dans son périmètre (Q3 tranchée, § 3.3).
- **Matcher** : une pile de cartes et une page « Mes matchs ». Les rapprochements sont des **signaux calculés par le serveur sans IA** (même enjeu, même portefeuille, mots du titre en commun), résumés en un **pourcentage d'affinité** (Q4 tranchée, § 5.2). Ils n'entrent dans aucun calcul de Cadre.
- **Hors circuit** : une idée n'est lue ni par le budget, ni par la roadmap, ni par l'arbitrage, ni par le Flash, ni par l'assistant. Avec une fiche à part, c'est vrai par construction : ces calculs ne lisent que le type `initiative`.
- **Conversion des données** : aucune (type nouveau, champ nouveau facultatif sur l'initiative et sur le commentaire).
- **Découpage** : 4 étapes (§ 7), chacune montrée dans la maquette avant d'être validée.

## 1. Inventaire de l'existant

### 1.1 Ce qui sert tel quel

| Élément | Où | Ce qu'on en tire |
| --- | --- | --- |
| Types d'objets | `domaine/src/id.ts` (`TYPES_OBJET`), `objets/index.ts` | Ajouter un type est un chemin balisé : `technologie` et `evaluation` l'ont fait en décembre. 25 tables `Record<TypeObjet, …>` forcent le compilateur à ne rien oublier. |
| Lien `sert` | `couples.ts` (`initiative sert enjeu`, LLD `initiative-enjeu-tags.md`) | Les enjeux visés d'une idée et, après incorporation, les enjeux servis de l'initiative. Règles RG-IEJ-01 à 04 reprises. |
| Commentaires | `objets/commun.ts` (`Commentaire`), `commandes/ajouter-commentaire.ts` | Les commentaires d'une idée sont ceux de la fiche. Ils ne comptent pas pour la licence (`licence.ts`, `CHAMPS_IGNORES`). |
| Pièces jointes | `commun.ts` (`PieceJointe`), stockage `documents/<ID>/` | Documents joints à une idée. |
| Verrou d'écriture | `commandes/verrou.ts` (`enEcriture`) | Toutes les écritures passent par un verrou unique : deux votes simultanés ne s'écrasent pas. |
| Fichier par personne | `domaine/visites.ts`, `parametrage/visites.json` (LLD `flash-profil.md`) | Modèle pour les réactions privées (« Pas pour moi »). |
| Périmètre | `parametrage/perimetres.yaml` (LLD `flash-profil.md`) | « Votre portefeuille » du matcher, quand la personne en a un. |
| Recherche plein texte | index SQLite, table `recherche` (fts5) | « Idées proches » par les mots du titre, sans IA. |
| Notifications | port `Notification` | Prévenir le demandeur d'une incorporation ou d'un écart. |

### 1.2 Ce qui change

| Constat | Où | Conséquence |
| --- | --- | --- |
| **Tout rôle reconnu lit tout** : `lireFiche`, `listerObjets`, `rechercher` sont ouverts à `TOUS`. La règle « chacun ne voit que ses données » ne filtre aujourd'hui que par rôle, pas par objet. | `application/src/securite/permissions.ts` | Un métier à qui l'on donne le rôle `lecteur` verrait toutes les initiatives. D'où l'accès sans rôle, limité aux idées (§ 3). |
| Un jeton valide **sans rôle** reçoit `403 aucun_role` sur toute route, et le front affiche `/acces-refuse` | `api/src/serveur.ts` (hook d'authentification), `front/pages/acces-refuse.vue`, `useSession.ts` — branche `lot/infrastructure-multi-client` (UX-E15), **pas encore dans E05** | Exception pour les seules routes `/idees` (§ 3.1). C'est le point de sécurité principal de cette LLD. `lot/ideation` doit être versé **après** la branche multi-client, ou porter l'exception sur le code d'avant. |
| Commenter est refusé au lecteur | `ajouterCommentaire: SAUF_LECTEUR` | Commenter une idée a sa propre permission, ouverte à tous (§ 3.3). |
| Créer une initiative : architecte et porteur | `creerInitiative` | Incorporer est une commande à part, qui crée l'initiative pour le compte de la gouvernance (§ 4.4). |
| L'identité ne porte que l'identifiant et les rôles | `ports/identite.ts` | Le nom affiché et la direction (« Chloé Lefèvre · Direction commerciale ») viennent de l'annuaire quand il est branché (hub multi-client, Graph). Sinon l'écran affiche l'identifiant. Aucun champ n'est saisi. |
| Le profil du Flash vient du premier rôle reconnu | `domaine/flash-profil.ts` | Une personne sans rôle n'a pas de profil : pas de Flash pour elle. |

### 1.3 Écarts entre les PNG et cette LLD (à reporter dans la maquette)

| PNG | Écart | Pourquoi |
| --- | --- | --- |
| 01, 03, 09, 10 (vue métier) | Le métier voit tout le menu et « Initiatives 14 ». | Une personne sans rôle ne voit que « Idées », qui devient sa page d'accueil. Un métier qui a déjà un rôle garde son menu. |
| 07 | Le bouton « Soutenir » reste actif sur une idée incorporée. | Vote, contribution et commentaire sont fermés une fois l'idée incorporée ou écartée (RG-IDE-23). Les compteurs restent affichés. |
| 10 | « 92 % d'affinité avec vos enjeux ». | Gardé (Q4) : le pourcentage est calculé par le serveur (§ 5.2), arrondi à 5 % (« 90 % »). |
| 01, 04 | La direction du demandeur change d'une image à l'autre (« Supply chain » / « Direction commerciale »). | La direction vient de l'annuaire ; le portefeuille est un champ de l'idée (facultatif). Les deux sont distincts. |
| 05 | Champ « Nature » (« opportunité »). | Le champ obligatoire de l'initiative est la **catégorie** (`nouveau_produit`, `evolution`, `remplacement`, `tactique`). L'écran dit « Catégorie ». |

## 2. Modèle cible

### 2.1 Pourquoi une fiche à part (recommandation pour Q1)

Deux façons de faire :

| | (a) Fiche `idee` à part, recommandée | (b) Initiative au statut `idee` |
| --- | --- | --- |
| Ce que voit l'utilisateur | Identique : liste, fiche, incorporation. L'ID change à l'incorporation (`IDE-007` devient `INI-015`), comme sur les PNG. | Identique, sans changement d'ID. |
| « Ni budget, ni roadmap, ni calcul » | Vrai par construction : ces calculs ne lisent que `initiative`. | Il faut exclure le statut `idee` partout où une initiative est lue : **97 fichiers** de `packages/application` citent le type `initiative`, plus le front, le MCP, l'assistant et le rendu Python. Un oubli met une idée dans un budget ou dans un export. |
| Pot commun et accès sans rôle | Les routes d'idées ne lisent que des idées. | Les routes génériques devraient s'ouvrir aux personnes sans rôle en filtrant par statut : une erreur expose une initiative. |
| Votes et commentaires | Restent sur l'idée, consultables depuis l'initiative (« issue de l'idée IDE-007 »). | Restent sur l'initiative. |
| Coût | Un type de plus (25 tables à compléter, guidées par le compilateur). | Un statut de plus et un audit des 97 fichiers. |

### 2.2 L'objet `idee`

Fichier `idees/IDE-NNN.md`. ID `IdeId` : `^IDE-\d{3,}$`, attribué par le compteur de création comme les autres types.

| Champ | Type | Règle |
| --- | --- | --- |
| `id`, `type: 'idee'` | | |
| `titre` | texte, 3 à 200 caractères | **seul champ obligatoire** (D6) |
| `statut` | `a_l_etude` · `incorporee` · `ecartee` · `archivee` | `a_l_etude` au dépôt ; `archivee` : § 6 bis |
| `corps` | markdown assaini, ≤ 5 000 caractères | la description |
| `gains` | `{ texte: ≤ 300 car. \| null, montantAnnuel: entier ≥ 0 en euros \| null }` | facultatif, **jamais lu par un calcul** (RG-IDE-04) ; omis du fichier tant que vide |
| `portefeuille` | `CodeParametre \| null` | facultatif : proposé par le demandeur ou posé par la gouvernance ; sert aux filtres et au matcher |
| `liensDocuments` | `{ libelle ≤ 120, url https }[]`, ≤ 10 | liens (« Étude pilote magasin 12 ») ; les fichiers sont des `piecesJointes` |
| `liens` | `idee sert enjeu`, ≤ 5 | enjeux visés (stratégiques ou opérationnels), « proposés par le demandeur, à confirmer » |
| `incorporation` | `{ initiative: IniId, par: Personne, le: DateIso } \| null` | posé par `incorporerIdee` ; omis tant que nul |
| `archive` | `{ motif: 'manuel' \| 'expiration', statutAvant, par, le } \| null` | posé par `archiverIdee` ou par l'expiration ; omis tant que nul |
| `ecart` | `{ motif: MotifEcart, explication: ≤ 1 000 \| null, rattacheeA: IniId \| IdeId \| null, par, le } \| null` | posé par `ecarterIdee` ; omis tant que nul |
| `creePar`, `creeLe`, `modifiePar`, `modifieLe`, `tags`, `commentaires`, `piecesJointes` | champs communs | `creePar` est le **demandeur** (D6, jamais saisi) |

`MotifEcart` : `deja_couvert`, `hors_perimetre`, `pas_prioritaire`, `trop_flou`, `fusionnee` (posé seulement par `fusionnerIdees`), `autre` (codes neutres ; libellés dans `locales/fr`).

### 2.3 Ajouts aux objets existants

- **Couple** `['idee', 'sert', 'enjeu']`, `couverture` nulle (comme RG-IEJ-01).
- **Initiative** : champ `ideeOrigine: IdeId | null`, omis du fichier tant que nul, posé une seule fois par `incorporerIdee`. La fiche de l'initiative affiche « Issue de l'idée IDE-007 » dans l'onglet Historique, avec les compteurs et un lien vers l'idée.
- **Commentaire** : champ facultatif `role: 'architecte' | 'gouvernance' | null`, posé par `commenterIdee` d'après les rôles de l'auteur au moment où il écrit (le badge « Architecte » du PNG 04). Omis tant que nul ; aucun autre type ne le pose.

### 2.4 Réactions : un fichier à part

Le vote, « Je veux contribuer » et « Pas pour moi » **ne sont pas écrits dans la fiche de l'idée** :

- une écriture de fiche crée une version dans `_historique/` : 27 votes feraient 27 versions ;
- une écriture de fiche compte pour la licence : un vote ferait d'un métier un contributeur payant (RG-LIC-01) ;
- « Pas pour moi » est privé : il ne doit être lisible par personne d'autre, même dans l'historique.

Deux fichiers, écrits seulement par le code (écriture atomique, sous le verrou d'écriture, sans historique de version) :

- `ideation/reactions.json` : soutiens et contributions, par idée. Exporté avec le référentiel (c'est la vie des idées).

```json
{ "IDE-007": { "votes": ["c.lefevre", "m.pinel"], "contributeurs": ["m.pinel", "s.benali"], "activite": "2026-12-11" } }
```

- `parametrage/idees-passees.json` : « Pas pour moi », par personne (`{ "c.lefevre": ["IDE-004"] }`). **Exclu de l'export** (`FICHIERS_NON_EXPORTES`), comme `visites.json` : c'est une donnée privée.

Bornes : 10 000 personnes par liste, 2 000 idées. Fichier absent : aucune réaction. Fichier invalide : lecture et écriture en erreur (code neutre), jamais écrasé (comme `visites.json`). L'index ne les lit pas.

**Données personnelles** : la liste des votants n'est **jamais** renvoyée, seulement le total et « vous avez voté ». La liste des contributeurs est affichée (initiales, nom), parce que la personne l'a demandé en cliquant « Je veux contribuer » ; elle peut se retirer.

## 3. Droits

### 3.1 Accès sans rôle, limité à l'idéation

- **Authentification inchangée** : jeton OIDC valide et domaine autorisé (`domaine_non_autorise` sinon), même limitation de débit.
- **Hook de l'API** : un jeton valide sans rôle reçoit toujours `403 aucun_role`, **sauf** sur les routes de l'idéation, déclarées dans une liste fermée `ROUTES_SANS_ROLE` (préfixe `/idees` et `POST /commandes/<commande d'idée>`, comparés au chemin exact, sans `..` ni encodage : même lecture que `ROUTES_PUBLIQUES`). Là, l'identité est posée avec `roles: []`.
- **Permissions** : une action de l'idéation ouverte à tous porte la valeur `AUTHENTIFIES` (et non une liste de rôles). `autoriser` l'accepte pour toute identité authentifiée, même sans rôle. `TOUS` reste égal à `ROLES` : **aucune autre action** ne s'ouvre, puisqu'aucun rôle n'est ajouté.
- **Front** : une session sans rôle est conduite à `/idees` au lieu de `/acces-refuse` (qui reste pour `domaine_non_autorise`) ; le menu ne montre qu'« Idées ». Le BFF lit les droits de la session, comme aujourd'hui.
- Pas de Flash, pas de chat, pas de recherche globale, pas de MCP pour une personne sans rôle.

### 3.2 Tests de sécurité

- Pour **chaque** action de `PERMISSIONS` qui n'est pas `AUTHENTIFIES`, une identité sans rôle reçoit `non_autorise`.
- Pour chaque route de l'API hors `ROUTES_SANS_ROLE`, un jeton sans rôle reçoit `403 aucun_role` (test qui parcourt les routes déclarées).
- Une personne sans rôle reçoit un refus sur `lireFiche`, `listerObjets`, `rechercher` et la lecture d'un enjeu ; `enjeuxPourIdees` ne rend que ID, titre et niveau.
- Une route ajoutée plus tard sous `/idees` sans passer par un use case d'idée est refusée par le test qui compare `ROUTES_SANS_ROLE` aux actions `AUTHENTIFIES`.

### 3.3 Matrice

| Action | sans rôle | lecteur | porteur | decideur | architecte | Contrôle dans le use case |
| --- | --- | --- | --- | --- | --- | --- |
| `listerIdees`, `lireIdee`, `piocherIdees`, `mesMatchs`, `enjeuxPourIdees` | oui | oui | oui | oui | oui | |
| `deposerIdee` | oui | oui | oui | oui | oui | 10 dépôts par personne et par jour au plus (`trop_d_idees`) |
| `modifierIdee`, `joindreDocumentIdee` | demandeur | demandeur | demandeur | demandeur | oui | idée `a_l_etude` ; l'architecte peut corriger toute idée à l'étude |
| `soutenirIdee`, `contribuerIdee`, `passerIdee`, `commenterIdee`, `proposerRapprochement` | oui | oui | oui | oui | oui | idée `a_l_etude` (sauf `passerIdee`) |
| `incorporerIdee`, `ecarterIdee`, `remettreALEtude`, `fusionnerIdees` | non | non | dans son périmètre (ci-dessous) | oui | oui | idée dans le bon statut |
| `archiverIdees`, `supprimerIdee`, `restaurerIdee`, `regler la durée de vie` (`modifierParametrageIdees`) | non | non | non | non | oui (administration) | § 6 bis |

`responsable_production` a les droits du lecteur, comme ailleurs.

**Porteur de portefeuille** (Q3, tranchée le 11 décembre 2026 : « oui, vers son portefeuille ») : son périmètre est la liste `portefeuilles` de `parametrage/perimetres.yaml` (LLD `flash-profil.md`). Contrôles dans le use case :

- `incorporerIdee` : le portefeuille choisi doit être dans son périmètre (`portefeuille_hors_perimetre`) ;
- `ecarterIdee`, `remettreALEtude` : l'idée doit porter un portefeuille de son périmètre ; une idée sans portefeuille reste à l'architecte et à la gouvernance ;
- `fusionnerIdees` : les deux idées dans son périmètre ;
- un porteur sans périmètre déclaré n'a aucun de ces gestes. Le périmètre, qui ne filtrait jusqu'ici que le Flash, donne ici un droit : c'est voulu et limité à ces quatre commandes.

Le serveur annonce les gestes permis par idée (`gestes.incorporer`, `gestes.ecarter`, avec la raison sinon) et les portefeuilles proposés à l'incorporation : le front ne déduit rien.

### 3.4 Ce qu'une route d'idée expose

- Les champs de l'idée (§ 2.2), les compteurs, « vous avez voté », « vous contribuez », la liste des contributeurs.
- Pour chaque enjeu visé : ID, titre, niveau. Pas de résultat clé, pas de gap, pas d'initiative liée à l'enjeu.
- Pour une idée incorporée : l'ID de l'initiative. Le titre de l'initiative n'est donné qu'à une session qui a `lireFiche` ; le bouton « Ouvrir l'initiative » n'apparaît que pour elle.
- Pour une idée écartée : motif, explication, ID de rattachement (même règle pour le titre).
- Jamais : budget, coûts, portefeuilles d'initiatives, roadmap, votants.

## 4. Commandes et requêtes

Toutes en zod strict (`EntreeXxx`), sorties typées, une route par use case.

### 4.1 Lectures

| Nom | Route | Entrée | Sortie |
| --- | --- | --- | --- |
| `listerIdees` | `GET /idees` | `statut` (défaut `a_l_etude`), `tri` (`votes` par défaut, `recentes`, `commentaires`), `enjeu`, `portefeuille`, `demandeur`, `recherche` (≤ 100 car.) | lignes `{ id, titre, statut, demandeur, enjeux[], gains, votes, aVote, commentaires, deposeeLe, portefeuille }` + compteurs par statut (« À l'étude 9 · Incorporées 4 · Écartées 3 ») ; plafond 500 lignes |
| `lireIdee` | `GET /idees/:id` | | la fiche (§ 3.4), commentaires, documents, contributeurs, « dernière activité » |
| `enjeuxPourIdees` | `GET /idees/enjeux` | | enjeux non abandonnés : `{ id, titre, niveau }` (choix au dépôt) |
| `piocherIdees` | `GET /idees/matcher` | `nombre` (≤ 20) | prochaines cartes : idées à l'étude que la personne n'a ni déposées, ni soutenues, ni passées ; chacune avec ses raisons (§ 5) ; « n idées restantes » |
| `mesMatchs` | `GET /idees/mes-matchs` | | idées que la personne soutient ou auxquelles elle contribue, avec leurs raisons et contributeurs ; « idées proches de vos propres idées » (§ 5) |

### 4.2 Gestes de tous

| Nom | Route | Entrée | Effet |
| --- | --- | --- | --- |
| `deposerIdee` | `POST /commandes/deposerIdee` | `titre`, `corps?`, `gains?`, `enjeux?: EnjId[]` (≤ 5), `portefeuille?`, `liensDocuments?` | crée `IDE-NNN` `a_l_etude`, `creePar` = session ; liens `sert` (enjeu existant et non abandonné, sinon `enjeu_invalide`) |
| `modifierIdee` | `POST /commandes/modifierIdee` | `id` + mêmes champs | remplace les champs reçus ; historique de la fiche |
| `joindreDocumentIdee` | `POST /commandes/joindreDocumentIdee` | fichier | mêmes contrôles que les pièces jointes existantes (taille, type, nom, chemin) |
| `soutenirIdee` | `POST /commandes/soutenirIdee` | `id` | bascule : ajoute le vote, ou le retire s'il existe (D5) ; renvoie `{ votes, aVote }` |
| `contribuerIdee` | `POST /commandes/contribuerIdee` | `id`, `contribue: boolean` | « Je veux contribuer » et « Rejoindre le groupe » ; idempotent |
| `passerIdee` | `POST /commandes/passerIdee` | `id`, `passee: boolean` | « Pas pour moi » : privé, retire la carte de la pile de la personne, ne change aucun compteur |
| `commenterIdee` | `POST /commandes/commenterIdee` | `id`, `texte` (1 à 2 000 car.) | commentaire dans la fiche, `role` posé (§ 2.3) ; 500 commentaires par idée au plus |
| `proposerRapprochement` | `POST /commandes/proposerRapprochement` | `id`, `avec: IdeId` | ajoute un commentaire sur les deux idées (« c.lefevre propose de rapprocher IDE-010 de IDE-007 ») ; ne fusionne rien (§ 5.3) |

« J'aime » dans le matcher appelle `soutenirIdee` (le PNG 09 dit « J'aime (+1) »).

### 4.3 Écarter, remettre à l'étude

- `ecarterIdee` (`id`, `motif`, `explication?`, `rattacheeA?: IniId | IdeId`) : idée `a_l_etude` → `ecartee`. Motif obligatoire (`motif_requis`). Le rattachement doit exister ; une idée ne se rattache pas à elle-même. Le demandeur est prévenu.
- `remettreALEtude` (`id`) : `ecartee` → `a_l_etude`, `ecart` vidé (l'historique le garde). Pour une erreur de manipulation ; pas d'écran dédié en V1, un lien sur la fiche d'une idée écartée.

### 4.4 Incorporer

`incorporerIdee` (`id`, `titre` (défaut : celui de l'idée), `portefeuille` (requis), `categorie` (requise)), sous le verrou d'écriture, en une fois :

1. Relire l'idée : `a_l_etude`, sinon `statut_invalide`. Si une initiative porte déjà `ideeOrigine` = cette idée (reprise après une panne), la réutiliser au lieu d'en créer une.
2. Créer l'initiative : statut `en_qualification`, `corps` = description de l'idée, `portefeuille`, `categorie`, `porteur` nul (« à désigner »), `ideeOrigine`, `tags` vides, `creePar` = la personne qui incorpore.
3. Enjeux visés → liens `initiative sert enjeu`. Un enjeu abandonné depuis le dépôt est sauté (RG-IEJ-03) et cité dans la réponse.
4. Gains estimés → un commentaire sur l'initiative : « Gains estimés par le demandeur : … » (PNG 05). Ils ne vont **pas** dans la valeur de l'initiative : c'est à la qualification de les reprendre.
5. Pièces jointes : copiées dans `documents/INI-NNN/` (l'idée garde les siennes) ; liens de documents repris en commentaire.
6. Écrire l'idée : `incorporee`, `incorporation` posé.
7. Prévenir le demandeur.

Si l'étape 6 échoue après l'étape 2, l'initiative existe et l'idée est encore à l'étude : la prochaine tentative la retrouve par `ideeOrigine` (étape 1). Pas d'initiative en double.

## 5. Le matcher

### 5.1 Raisons d'un rapprochement (sans IA, sans calcul de Cadre)

Pour une personne et une idée, le serveur liste les raisons qui s'appliquent :

| Raison | Condition |
| --- | --- |
| « Votre enjeu : X » | l'idée vise X, et X est visé par une idée que la personne a déposée ou soutenue |
| « Votre portefeuille : Y » | le portefeuille de l'idée est dans le périmètre de la personne (`perimetres.yaml`) |
| « Proche de votre IDE-007 » | l'idée partage au moins deux mots significatifs du titre avec une idée de la personne (recherche fts5, mots de moins de 4 lettres ignorés) |
| « Même enjeu que votre IDE-007 » | l'idée vise un enjeu d'une idée de la personne |

Ordre de la pile : affinité (§ 5.2), puis votes, puis date. Une personne sans historique voit les idées les plus soutenues. Ces raisons ne sont écrites nulle part et ne servent qu'à l'affichage (« simple signal »).

### 5.2 Pourcentage d'affinité (Q4)

Q4 tranchée le 11 décembre 2026 : « Mes matchs » affiche un **pourcentage d'affinité** (PNG 10). Calcul par le serveur, fonction pure du domaine (`affinite`), sans IA ; chaque raison du § 5.1 compte une fois, avec un poids fixe :

| Raison | Poids |
| --- | --- |
| « Votre enjeu : X » | 40 |
| « Même enjeu que votre IDE-NNN » | 25 |
| « Votre portefeuille : Y » | 20 |
| « Proche de votre IDE-NNN » (mots du titre) | 15 |

Affinité = somme des poids des raisons présentes, plafonnée à 100, arrondie à 5 %. Une idée sans raison n'a pas de pourcentage et n'apparaît pas dans « Mes matchs ». Les raisons restent affichées sous le pourcentage (« Ça matche avec votre profil », PNG 09), pour que le chiffre s'explique. Les poids sont des constantes du domaine, à ajuster sans question ; ils ne sont ni paramétrables ni stockés. Ordre de la pile du matcher et de « Mes matchs » : affinité, puis votes, puis date.

### 5.3 Rapprocher deux idées

« Proposer de fusionner » ne fusionne rien : il laisse un commentaire sur les deux idées. La gouvernance tranche en écartant l'une avec le motif « déjà couvert », rattachée à l'autre (`rattacheeA: IDE-NNN`). Ses soutiens ne sont pas reportés : chacun peut soutenir l'autre idée.

## 6 bis. Ménage par l'administrateur et durée de vie

Demande du porteur du 11 décembre 2026 : « il faut pouvoir nettoyer aussi par un admin » et « une idée a une durée de vie réglable ». Cadre n'a pas de rôle administrateur : l'administration est celle de l'**architecte** (comme l'export, la santé et la licence).

### 6 bis.1 Gestes de ménage

| Geste | Commande | Effet | Réversible |
| --- | --- | --- | --- |
| **Archiver** | `archiverIdees` (`ids[]`, 1 à 200, `motif?` ≤ 500) | statut `archivee`, `archive.statutAvant` garde l'état d'avant. L'idée sort des onglets À l'étude, Incorporées, Écartées et du matcher ; elle reste lisible dans l'onglet « Archivées » (architecte et demandeur seulement). Réactions et commentaires gardés. | oui, `restaurerIdee` (retour au statut d'avant ; une idée à l'étude repart avec une durée de vie neuve) |
| **Fusionner** | `fusionnerIdees` (`source`, `cible`, `explication?`) — architecte et gouvernance, comme écarter | la source passe `ecartee`, motif `fusionnee`, rattachée à la cible. Soutiens et contributeurs **reportés** sur la cible (union : une personne ne compte qu'une fois). Commentaires et documents restent sur la source ; un commentaire automatique sur la cible cite la source. Le demandeur de la source est prévenu. Les deux idées doivent être à l'étude. | non (les soutiens reportés ne sont pas défaits) ; la source peut être remise à l'étude |
| **Supprimer** | `supprimerIdee` (`id`, `motif` obligatoire) | contenu à retirer (propos déplacé, données personnelles, doublon vide). Suppression **logique** : le fichier passe dans `_corbeille/` (mécanisme existant), ses réactions sont retirées, le journal d'accès garde l'ID, l'auteur et le motif (jamais le contenu). Refusée pour une idée incorporée (`idee_incorporee` : l'initiative la cite ; archiver à la place). | par restauration de fichier hors application seulement |

« Proposer de fusionner » (§ 5.3), ouvert à tous, reste un simple commentaire ; `fusionnerIdees` est le geste qui tranche.

### 6 bis.2 Durée de vie

- Réglage `parametrage/ideation.yaml` : `duree_vie_jours` (30 à 730, **180 par défaut** ; 0 = sans limite) et `rappel_jours` (1 à 60, **14 par défaut**). Écrit par `modifierParametrageIdees` (architecte), onglet Paramétrage › Idées ; relu à chaque lecture ; absent : les défauts ; invalide : le dernier valide reste servi, jamais écrasé (comme `enjeux.yaml`).
- Ne concerne que les idées **à l'étude**. Une idée incorporée ou écartée n'expire pas (l'administrateur peut l'archiver).
- Le compte part de la **dernière activité** : dépôt, modification, soutien, contribution, commentaire (`activite` dans `reactions.json`, mise à jour par ces commandes). Une idée qui vit ne meurt pas ; une idée oubliée s'en va seule. **Question Q6.**
- Échéance = dernière activité + durée. Calculée à la lecture, jamais stockée ; la fiche et la liste affichent « expire le … » dans les `rappel_jours` derniers jours.
- Passage quotidien du planificateur existant (`api/src/planificateur.ts`, identité `systeme`) :
  1. à `rappel_jours` de l'échéance : le demandeur est prévenu une fois (« un soutien ou un commentaire la prolonge »), journal d'envoi idempotent comme les alertes ;
  2. à l'échéance : `archivee`, `archive.motif = expiration`, écrite par `systeme` (note d'écriture `expirerIdees`). Ni écartée, ni supprimée : rien n'est perdu, le demandeur ou l'architecte peut la faire revenir (`restaurerIdee`).
- Changer le réglage ne fait rien expirer d'un coup : une baisse de la durée ne compte qu'à partir du passage suivant, et le rappel part toujours avant l'archivage (une idée dont l'échéance est déjà passée reçoit d'abord son rappel, puis est archivée `rappel_jours` plus tard).

## 6. Hors circuit et garde-fous

| Règle | Où | Test |
| --- | --- | --- |
| RG-IDE-01 Seul le titre est obligatoire. | schéma `EntreeDeposerIdee` | titre vide refusé, tout le reste facultatif |
| RG-IDE-02 Le demandeur est la session, jamais saisi. | `deposerIdee` | un `creePar` dans l'entrée est refusé (strict) |
| RG-IDE-03 Une idée n'entre dans aucun calcul : budget, roadmap, arbitrage, Flash, priorisation, enjeux servis, progression des résultats clés, ordre de construction. | par construction (type à part) | un test parcourt les requêtes de pilotage avec un jeu qui contient des idées et vérifie qu'aucun `IDE-` n'apparaît |
| RG-IDE-04 Les gains estimés ne sont lus par aucun calcul. | idem | idem |
| RG-IDE-11 Pot commun : toute personne connectée, avec ou sans rôle, voit toutes les idées, et seulement les champs du § 3.4. | requêtes d'idées | sans rôle : idées oui, initiative non |
| RG-IDE-21 Un vote par personne et par idée, retirable ; le total est calculé par le serveur. | `soutenirIdee` | double appel = retrait |
| RG-IDE-23 Soutenir, contribuer, commenter, modifier : seulement à l'étude. | commandes | refus `statut_invalide` sur une idée incorporée ou écartée |
| RG-IDE-31 Incorporer : portefeuille et catégorie requis ; une initiative au plus par idée. | `incorporerIdee` | reprise après panne sans doublon |
| RG-IDE-33 Écarter : motif obligatoire. | `ecarterIdee` | refus sans motif |
| RG-IDE-41 Les réactions ne créent pas de version et ne comptent pas pour la licence. | fichier `reactions.json` | un vote ne change ni `_historique/` ni le comptage |
| RG-IDE-42 « Pas pour moi » n'est renvoyé qu'à son auteur. | `piocherIdees` | une autre session ne le voit nulle part |
| RG-IDE-61 Archiver, supprimer, restaurer, régler la durée de vie : architecte seulement. | commandes | refus serveur pour tout autre rôle |
| RG-IDE-62 Une idée incorporée ne se supprime pas. | `supprimerIdee` | `idee_incorporee` |
| RG-IDE-63 Fusionner reporte les soutiens sans doublon. | `fusionnerIdees` | une personne qui soutenait les deux compte une fois |
| RG-IDE-64 Une idée à l'étude sans activité pendant la durée de vie est archivée, après un rappel au demandeur. | planificateur | horloge fixe : rappel à J-14, archivage à J, aucun archivage sans rappel |

Hors V1 et exclus explicitement : l'import (aucune feuille `idees`), l'export de liste, la création par le chat, le serveur MCP en écriture, l'assistant. Le serveur MCP en lecture et la recherche globale listent les idées **pour les rôles du référentiel** (elles sont visibles de tous) ; une personne sans rôle n'a accès ni au MCP ni à la recherche globale.

**Licence (Q5)** : un dépôt ou une modification d'idée crée une version de fiche, donc compte aujourd'hui comme une contribution (RG-LIC-01). Recommandation : ne pas compter le type `idee` (ajout à la liste des écritures non qualifiantes), pour que l'idéation ouverte à tous ne fasse pas monter le palier.

## 7. Découpage

| Étape | Contenu | Tests ciblés | Montré dans la maquette |
| --- | --- | --- | --- |
| I1 Domaine | `IdeId`, type `idee`, statuts, schéma, `MotifEcart`, couple `idee sert enjeu`, `ideeOrigine`, `Commentaire.role`, valeur de permission `AUTHENTIFIES`, schémas de `reactions.json` et `idees-passees.json`, fonctions pures du matcher (§ 5.1) | domaine : schémas, raisons, bornes ; sécurité : identité sans rôle refusée partout hors idéation (§ 3.2) | — |
| I2 Dépôt, liste, fiche | exception `ROUTES_SANS_ROLE` du hook de l'API et redirection du front vers `/idees` ; adaptateur fichiers (`idees/`, `ideation/reactions.json`), `deposerIdee`, `modifierIdee`, `joindreDocumentIdee`, `listerIdees`, `lireIdee`, `enjeuxPourIdees`, `soutenirIdee`, `commenterIdee` ; routes ; menu « Idées » ; jeu fictif (9 idées à l'étude, 4 incorporées, 3 écartées, sur le jeu fictif de la maquette) | use cases en mémoire | PNG 01, 02, 03, 08 |
| I3 Incorporer, écarter | `incorporerIdee`, `ecarterIdee`, `remettreALEtude`, notification, « Issue de l'idée » sur la fiche d'initiative | use cases, reprise après panne | PNG 04, 05, 06, 07 |
| I5 Ménage et durée de vie | `archiverIdees`, `restaurerIdee`, `supprimerIdee`, `fusionnerIdees`, `parametrage/ideation.yaml`, passage du planificateur, onglet « Archivées », Paramétrage › Idées | use cases, planificateur à horloge fixe | pas de PNG : à dessiner avant (fenêtre d'archivage, réglage) |
| I4 Matcher | `piocherIdees`, `mesMatchs`, `contribuerIdee`, `passerIdee`, `proposerRapprochement` | use cases, confidentialité de « Pas pour moi » | PNG 09, 09b, 10 |

Chaque étape : maquette montrée au porteur, puis relecture Opus (droits, exposition des données), puis versement dans `lot/ideation` seulement. Suite complète au moment où le porteur décide de reverser vers `epic/UX-E05-refonte-adherences`.

Fichiers touchés (disjoints des chantiers en cours sauf les tables de types) : `domaine/src/objets/idee.ts` (nouveau), `domaine/src/ideation.ts` (nouveau), `id.ts`, `couples.ts`, `role.ts`, `objets/commun.ts`, `objets/initiative.ts`, les 25 tables `Record<TypeObjet>`, `application/src/commandes/ideation.ts`, `application/src/requetes/ideation.ts`, `application/src/ports/reactions-idees.ts`, `securite/permissions.ts`, `adaptateurs/fichiers`, `api` (routes), `front/pages/idees/`, `maquette`. Les tables de types et `permissions.ts` sont aussi touchés par les autres chantiers : à rebaser avant versement.

## 8. Questions au porteur (une à la fois)

| N° | Question | Recommandation | Réponse |
| --- | --- | --- | --- |
| Q1 | Une idée : fiche à part qui devient une initiative à l'incorporation, ou initiative au statut « idée » ? | Fiche à part (§ 2.1) | **Tranchée le 11 décembre 2026 : fiche à part** (`IDE-NNN`, devient `INI-NNN` à l'incorporation). |
| Q2 | Les métiers qui déposent : nouveau rôle « contributeur » qui ne voit que les idées, ou rôle lecteur (voit déjà tout) ? | Contributeur | **Tranchée le 11 décembre 2026 : aucun rôle.** Page accessible à toute personne connectée, même sans rôle (§ 3.1). |
| Q3 | Qui incorpore et écarte : architecte et gouvernance seulement, ou aussi le porteur de portefeuille (le « responsable » du PNG 09b) ? | Architecte et gouvernance ; le porteur commente | **Tranchée le 11 décembre 2026 : le porteur aussi**, dans les portefeuilles de son périmètre (§ 3.3). |
| Q4 | Matcher : pourcentage d'affinité ou raisons du rapprochement ? | Raisons | **Tranchée le 11 décembre 2026 : pourcentage**, calculé depuis les raisons (§ 5.2). |
| Q5 | Licence : un dépôt d'idée compte-t-il comme une contribution ? Avec l'accès sans rôle, tout le tenant peut déposer. | Non | |
| Q6 | Durée de vie : comptée depuis la dernière activité (une idée soutenue reste en vie), ou depuis le dépôt ? À l'échéance : archivée (recommandé) ou écartée avec un motif « expirée » ? | Dernière activité, puis archivée après un rappel au demandeur | |

Hypothèses de l'epic retenues sans question, parce que les PNG validés les montrent : onglets À l'étude / Incorporées / Écartées, tri par votes ; le demandeur modifie tant que l'idée est à l'étude ; votes et commentaires consultables après incorporation ; motifs d'écart (déjà couvert, hors périmètre, pas prioritaire, trop flou, autre) et rattachement facultatif.
