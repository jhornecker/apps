# TECH-E03 · Passage à l'échelle : stockage transactionnel, machines à états par objet, bus d'événements interne

Redonner une logique de lecture aux règles de gestion. Aujourd'hui, les règles sont des fonctions rangées par sujet technique : on en extrait plusieurs centaines, sans ordre, avec des doublons, des règles écrites mais non branchées (ex. `lot_avant_demarrage`, bug H2 de la passe du 18/12) et des effets cachés dans les commandes (ex. la clôture de campagne qui crée une décision, N5b). Cet epic pose un modèle unique : **chaque objet a une machine à états ; une transition applique ses règles et émet des événements ; les autres machines s'y abonnent par un bus interne**.

Le porteur a décidé (18/12) d'en faire **une seule refonte de passage à l'échelle** : le stockage change d'abord (base transactionnelle à la place des fichiers `.md`), puis les machines à états s'appuient dessus.

**Périmètre** : Cœur (technique). Pas de changement de comportement métier, sauf les règles « écrites mais non branchées » rebranchées à l'occasion (listées par objet, validées par le porteur).  
**Ordonnancement** : après la refonte des portes A/B en cours ; décisions et instances entrent en dernier, une fois leur refonte livrée.  
**État** : **à cadrer** (principe posé avec le porteur le 18 décembre 2026).  
**Sources** : échanges du 18/12 (fil usabilité) ; extraction des règles de gestion demandée par le porteur au fil de dev ; synthèse de la passe Haiku `rapports-passe-2026-12-18/synthese.md`.

## Décisions du porteur (18/12)

1. **Pas de moteur de règles**, pas de règles paramétrables : des machines à états par objet, en TypeScript.
2. **Les règles ne disparaissent pas, elles se rangent** : en **gardes** (ce qui autorise ou bloque une transition) et en **actions** (ce que la transition applique ou déclenche). Elles gagnent un sens (la transition qu'elles servent) et un ordre de lecture (état → transition → gardes → actions → événements).
3. **Un bus interne**, en TypeScript, dans le processus : pas de bus externe, pas d'infrastructure.
4. **Une commande agit sur l'objet ; l'objet émet l'événement** (`LotCree`, `InitiativeCreee`, `ApplicationCreee`…). Les machines abonnées le consomment et peuvent à leur tour transiter. Objets liés et imbriqués (lot dans l'initiative) passent par le même mécanisme.
5. **Pas de cycles, pas d'échos** : A → B → C → B → C est interdit et détecté.
6. **Par grands objets** : le socle d'abord, conçu pour le cas le plus dur (initiative et budget), rodé sur un objet moyen, puis étendu.

## Préalable : filet de non-régression Playwright (décision du porteur, 18/12)

Aucune ligne de la refonte avant que les parcours stables soient figés en Playwright. Constat au 18/12 : **aucun test Playwright dans le dépôt** (la convention `tests.md` les prévoit, ils n'ont pas été écrits) ; les seuls tests de bout en bout sont les passes manuelles avec Haiku.

- **Parcours à figer d'abord** (stables à la passe du 18/12, `rapports-passe-2026-12-18/synthese.md` § 4) : idée (déposer, soutenir, commenter, incorporer) ; enjeu opérationnel et résultats clés ; technologie (créer, versions, positions, lien à une application, filtre hors support) ; lots (trois lots datés, dépendance, « Qu'est-ce qui bloque ») ; exports (présence et ouverture des fichiers) ; refus clairs (campagne en double, sans portefeuille, TJM hors bornes, plafond des stratégiques, durée de lot, produit inconnu, dates incohérentes, fichiers invalides, adresses inconnues).
- **Puis, une fois corrigés** : campagne (ouvrir, lire, résorber, snapshot, clôture) après le correctif de la retenue ; conformité d'une application après l'enregistrement au clic ; budget et équipes après la spec Planning/Budget. Les portes, la création d'opportunité et les séances attendent la fin de leur refonte.
- **Exigences** : jeu de données fictif chargé avant chaque parcours (même chemin que `jdd:charger` une fois le stockage migré) ; sélecteurs par rôle et libellé (accessibilité), jamais par classe CSS ; aucune connexion réelle à l'IdP (session de test) ; exécution en CI sur `epic/**` et `lot/**`.
- **Règle de la refonte** : chaque lot de TECH-E03 n'est fusionnable que si toute la suite Playwright passe, sans modification des parcours (un parcours ne se réécrit que si le porteur a décidé d'un changement de comportement).
- **Deux états, une seule suite (décision du porteur, 19/12).** Les écrans et le fonctionnement attendu sont connus : toute la suite s'écrit dès maintenant, y compris ce qui ne passe pas encore.
  - **Vert** : le parcours passe aujourd'hui ; il entre dans le **filet** et bloque la fusion des lots.
  - **Cible** (`test.fail()`) : le comportement voulu, pas encore livré. Chaque test cite sa source (spec ou constat : `UX-E42-F06`, `rapports-passe-2026-12-18-ko/corrections.md` A1…). La CI l'exécute sans bloquer ; le jour où il passe, Playwright le signale et le test rejoint le filet (retrait du `test.fail()`).
  - Un test cible n'est écrit que pour une décision prise (spec ou maquette validée), jamais pour une idée. Le nombre de tests cibles mesure ce qui reste à corriger.
- **Trois lots, lancés séparément** :
  - **P01a** · socle (config, session de test sans IdP, jeu de données rechargé avant chaque fichier, CI) et **filet vert** : seul P01a bloque le démarrage de la refonte ;
  - **P01b** · **scénarios cibles hors budget**, depuis les jeux de tests Haiku (nominal, compléments, hardening), les cas de test de `corrections.md`, les specs des wizards (portes, opportunité, séances) et UX-E42-F06 ;
  - **P01c** · **budget et équipes**, depuis `spec-planning-budget-2026-12-18.md`, une fois le lot budget en cours livré.

## Stockage : de fichiers `.md` à une base transactionnelle (préalable)

### Constat
- Choix d'origine (`CLAUDE.md`, `stockage.md`) : un fichier `.md` par objet (en-tête YAML + corps) est la source de vérité ; SQLite n'est qu'un index dérivé, reconstruit au démarrage. Logique pour un référentiel d'architecture (texte lisible, comparable, sans base à administrer), plus pour un outil de pilotage multi-utilisateur avec budget et campagnes.
- Limites constatées : aucune transaction (retour arrière codé à la main, ex. `cloturerCampagne`) ; concurrence « la dernière écriture gagne » (bug H8, deux onglets) ; index reconstruit à chaque démarrage, observateur de fichiers jamais branché ; historique par copie de fichiers (`_historique/`) ; migrations qui réécrivent les fichiers un à un ; paramétrage en YAML avec sa propre file d'écriture.
- Ampleur : l'adaptateur `fichiers` (≈ 4 500 lignes) sert une quinzaine de ports (`DepotObjets`, `DepotConversations`, `DepotLots`, `DepotDocumentsFiges`, les huit `Parametrage*`, `Journal*`, `ReactionsIdees`, `ExportReferentiel`…). Grâce à l'hexagonal, **ce sont des adaptateurs à remplacer, pas une réécriture** : domaine et use cases ne lisent jamais un fichier.

### Cible
- **SQLite, source de vérité, derrière les mêmes ports (décision du porteur, 19/12).** SQLite cesse d'être un index dérivé : c'est la base. PostgreSQL reste possible plus tard, comme un adaptateur de plus derrière les mêmes ports : SQL standard, aucune fonction propre à SQLite hors de l'adaptateur.
  - **Mode WAL**, `busy_timeout` réglé : les lectures ne sont jamais bloquées par une écriture ; les écritures passent une à une (un seul écrivain), courtes.
  - **Une base par client** (un fichier), jamais une base commune à plusieurs clients.
  - **Disque local obligatoire** : jamais de partage réseau (NFS, SMB, Azure Files), où le verrouillage n'est pas fiable. **Une seule instance de l'API** par base (pas de répartition de charge).
  - **Écritures longues découpées** : une mise à jour en masse écrit par paquets (déjà 100 lignes), chaque paquet dans sa transaction, pour ne pas tenir le verrou.
  - **Sauvegarde** : copie à chaud planifiée (`VACUUM INTO` ou API de sauvegarde), rétention réglable ; réplication continue (Litestream vers un stockage objet) en option de déploiement.
  - **Évolutions de schéma** : migrations SQL numérotées, jouées au démarrage, dans une transaction ; les objets restant en JSON validé par zod, une évolution de champ ne touche pas au schéma SQL.
- **Un objet = une ligne** : `objets(id, type, statut, version, data, maj, auteur)` (`data` en JSONB SQLite), `data` validé par le schéma zod à l'écriture comme à la lecture ; les liens dans `liens(source, cible, type, data)` ; plus d'index dérivé à reconstruire.
- **Historique** : table `versions(id, version, data, auteur, le, note)` écrite dans la même transaction ; les notes d'écriture (`canal`, `saisie`, `source`) deviennent des colonnes.
- **Concurrence optimiste** : chaque écriture porte la `version` lue ; un écart refuse avec `conflit_modification` (corrige H8 : la seconde saisie n'est plus perdue en silence, elle est refusée avec un message).
- **Transaction = unité de travail** : la cascade d'une commande (section « Application ») s'écrit dans une transaction ; plus de retour arrière à la main.
- **Paramétrage, conversations, journaux, réactions** : tables dédiées, mêmes ports.
- **Pièces jointes et documents figés** : restent sur disque (ou stockage objet), référencés en base.
- **Le Markdown devient une sortie, plus un stockage.** Le besoin d'origine (publier une application ou une décision en Markdown dans Confluence ou un wiki) reste couvert : rendu Markdown à la demande depuis la base, par le port `Publication` (lot 3, adaptateurs confluence et onedrive).
- **Export `.md` conservé** : l'archive lisible sans l'outil (`exporterReferentiel`) est produite depuis la base, même format qu'aujourd'hui.
- **Jeux de données en fichiers, conservés (exigence du porteur, 18/12).** Recharger un jeu par simple copie de fichiers était pratique : on le garde. Un jeu de données reste un **répertoire de fichiers `.md`** (ou son archive zip), au **même format que l'export** : on peut l'écrire à la main, le versionner, le copier, le comparer.
  - `pnpm jdd:charger <dossier|zip> [--base <nom>]` : vide la base visée et la recharge depuis le jeu (validation zod de chaque fichier, tout ou rien, rapport des refus) ;
  - `pnpm jdd:sauver <dossier>` : écrit l'état courant de la base en jeu de fichiers (le même code que l'export) ;
  - `pnpm jdd:reinitialiser` : recharge le jeu fictif de référence du dépôt (remplace la copie du répertoire `referentiel-local`).
  - Le chargement se fait API arrêtée ou base dédiée ; il est refusé en production sauf option explicite (`--production`, journalisée). Les tests d'intégration et la maquette chargent leurs jeux par le même chemin.
  - Aller-retour garanti par un test : charger un jeu puis le sauver redonne les mêmes fichiers (ordre des clés stable, comme aujourd'hui).
- **Migration** : un import unique du répertoire `.md` (format courant, étapes de migration existantes rejouées avant) vers la base, à blanc d'abord, avec un rapport ; les seeds fictifs deviennent un script de chargement.

### Conventions à réécrire
`stockage.md` (entièrement : SQLite source de vérité, contraintes de déploiement ci-dessus), `securite.md` (fichier de base hors de toute racine web, droits du volume, sauvegardes), `architecture.md` (ports et adaptateurs), `CLAUDE.md` (stack, commandes), `docker-compose` (volume local de la base, aucun service de base).

## Le modèle technique

### Domaine (pur)

- **Statut** : un objet `Statut` par type, qui porte l'énumération zod existante (`StatutInitiative`…) et ses transitions. Il étend la table actuelle `TRANSITIONS` de `domaine/src/cycles-de-vie.ts` (statut → statuts permis) en transitions **nommées** : `cloturer`, `deprecier`, `ajouterLot`, `avancerDemarrage`… Une transition peut changer le statut ou non (ajouter un lot ne change pas le statut de l'initiative, mais c'est une transition de la machine).
- **Machine** : une fonction pure par transition.
  ```ts
  type Transition<Etat, Demande, Evt> = {
    nom: string
    gardes: readonly Garde<Etat, Demande>[]          // chacune : code neutre + raison, jamais d'exception
    appliquer: (etat: Etat, demande: Demande, ctx: ContexteTransition) => { etat: Etat; evenements: readonly Evt[] }
  }
  // transiter(machine, etat, demande) : Result<{ etat, evenements }, RefusTransition>
  ```
  `ContexteTransition` porte la date du jour et l'identité (passées par l'application) : la machine n'a ni horloge ni fichier.
- **Gestes servis** : `gestesDe(machine, etat, identite)` évalue les gardes de chaque transition et rend `{ transition, permis, raison }`. C'est la même évaluation que le contrôle de la commande : l'écran ne déduit rien (règle déjà en vigueur, ici généralisée).
- **Événements** : une union discriminée zod unique (`EvenementDomaine`, `type` + charge utile typée), dans `domaine/src/evenements/`. Nom au participe passé (`LotCree`, `DemarrageAvance`, `CampagneCloturee`, `EnjeuDeprecie`, `VersionHorsSupport`). Chaque événement porte l'objet source, la transition qui l'a produit et sa **cause** (voir anti-cycles).
- **Invariants** : vérifiés après chaque transition (ex. « une initiative a toujours au moins un lot ») ; un invariant violé refuse la transition.
- **Calculs** : restent des fonctions pures à côté de la machine (répartition budgétaire, charge, notation). Une action les appelle ; ce ne sont pas des transitions.

### Règles et fonctions du domaine (décision du porteur, 18/12)

Deux choses distinctes, à ne pas confondre :

- **Les fonctions du domaine** portent les calculs (répartition du budget par trimestre, charge des équipes, notation, fin calculée…). Ce sont des fonctions pures, rangées dans le domaine de leur objet, appelées directement. Elles répondent à des règles de calcul, mais **ne sont pas des règles exécutables** : pas de catalogue, pas d'exécution dynamique.
- **Les règles** autorisent, bloquent ou appliquent quelque chose lors d'une transition : gardes, actions, invariants. Elles sont **déclarées dans un catalogue par grand objet** (`domaine/src/<objet>/regles.ts`), une méthode par règle, et la machine les référence par leur identifiant ; le socle les exécute dans l'ordre déclaré (gardes, actions, invariants). Une règle peut appeler une fonction du domaine.

**Identifiant lisible** : numéro **et** courte description en 3 ou 4 mots, dans l'identifiant lui-même, pour que le code, le journal et l'écran soient lisibles sans table de correspondance.

```ts
export const REGLES_LOT = defineRegles({
  'RG-LOT-04 duree-max-trimestres': {
    genre: 'garde',
    parametres: { max: DUREE_MAX_TRIMESTRES },          // 8 par défaut, surchargeable par le paramétrage
    evaluer: (lot, { max }) => lot.dureeTrimestres <= max || refus({ max }),
  },
  'RG-LOT-03 lot-avant-demarrage-avance-demarrage': {
    genre: 'action',
    appliquer: (i, lot) => ({ ...i, demarrage: plusTot(i.demarrage, lot.demarrage) }),
  },
  'RG-INI-07 identifiant-obligatoire': { genre: 'invariant', evaluer: … },
})

ajouterLot: { gardes: ['RG-LOT-04 duree-max-trimestres'], actions: ['RG-LOT-03 lot-avant-demarrage-avance-demarrage'], emet: 'LotCree' }
```

- **L'identifiant ne porte jamais de valeur** : `duree-max-trimestres`, pas `duree-max-8-trimestres`. Les seuils, plafonds et bornes sont des **paramètres de la règle** : une constante nommée du domaine (une seule définition), surchargeable par le paramétrage quand le porteur le décide. Le refus rend la valeur appliquée (`{ max: 8 }`), que l'écran affiche (« la durée ne peut pas dépasser 8 trimestres »). C'est aussi ce qui supprime les constantes recopiées (ex. les 50 jours par trimestre écrits à trois endroits).
- **Le compilateur refuse un identifiant inconnu** (type dérivé des clés du catalogue) ; un test signale une règle qu'aucune transition ne référence (code mort).
- **Un refus porte l'identifiant complet** : journal (« refusé par RG-LOT-04 duree-max-trimestres (max 8) »), aperçu, tests (nommés par l'identifiant) et écran. À l'écran : « Règle RG-INI-07 · Identifiant obligatoire » ; la phrase est traduite (`regle.<identifiant>` dans `locales/fr`, règle « aucun texte en dur ») ; sans traduction, la description de l'identifiant reste lisible.
- **Unicité** : un numéro n'est jamais réattribué ; une règle retirée garde son numéro au registre (marquée retirée).
- **Une seule source** : la spec, la carte générée, le code, le test et le bug citent le même identifiant ; la carte générée liste, par transition, ses règles (identifiant, genre, phrase).

### Application (orchestration)

- **Bus interne** (`application/src/evenements/bus.ts`) : registre typé `evenement → abonnés`, ordre d'exécution **déclaré** (jamais l'ordre d'inscription), aucune dépendance à `EventEmitter` ni à une bibliothèque.
- **Abonné** : `{ ecoute: TypeEvenement; objets: (evt, lecture) => Cible[]; transition: NomTransition; demande: (evt) => Demande }`. Un abonné ne fait que demander une transition à une autre machine : il ne modifie jamais un objet lui-même.
- **Deux familles d'abonnés** :
  - **dans la transition** (cohérence) : exécutés avant l'écriture, tout ou rien ;
  - **après l'écriture** (effets de bord) : index, journal, notifications ; un échec ne défait pas la commande et n'écrit rien dans le référentiel.
- **Unité de travail** : une commande ouvre une unité ; la transition initiale et toute la cascade s'exécutent en mémoire sur des copies des objets chargés ; à la fin, les objets modifiés sont écrits ensemble par `DepotObjets`, avec retour arrière si une écriture échoue (généralise ce que fait aujourd'hui `cloturerCampagne`). Un refus n'importe où dans la cascade refuse la commande entière, avec sa raison.
- **Aperçu** : la même cascade, sans écriture, rend la liste des effets (« ce lot avancera le démarrage au T4 2026 et recalera le budget »). L'écran peut l'annoncer avant le clic.
- **Les commandes existantes** deviennent de minces adaptateurs : valider l'entrée, ouvrir l'unité, demander la transition, écrire. Les routes ne changent pas.

### Anti-cycles et anti-échos

1. **Pas d'événement sans changement** : une transition qui ne change rien n'émet rien (la cascade s'éteint d'elle-même).
2. **Chaîne de causes** : chaque événement porte la liste `(objet, transition)` qui l'a produit depuis la commande. Une transition demandée sur un couple `(objet, transition)` déjà présent dans sa chaîne est un **écho** : refus `cascade_cyclique` (erreur technique, journalisée, jamais montrée brute à l'utilisateur).
3. **Profondeur bornée** : au plus N niveaux (proposé : 8) ; au-delà, `cascade_trop_profonde`.
4. **Contrôle statique** : un test construit le graphe « type émetteur → événement → type abonné » depuis les déclarations et échoue sur un cycle entre types, sauf exception déclarée et justifiée (ex. lot ↔ initiative, imbriqués).
5. **Déterminisme** : à entrée égale, même cascade, même ordre, mêmes écritures (testé).

### Carte générée

`pnpm carte:machines` produit `docs/machines/<type>.md` depuis le code : états, transitions, gardes (code et raison), actions, événements émis, abonnements. C'est la documentation des règles : elle remplace l'extraction manuelle. Un test échoue si la carte n'est pas à jour.

### Ce que ce n'est pas

- **Pas d'event sourcing** : le fichier `.md` reste la vérité ; les événements propagent, ils ne reconstruisent pas un objet. Ils peuvent être journalisés pour un historique métier lisible (plus tard).
- **Pas de bus externe**, pas d'asynchrone dans la transition.

## Grille de tri des règles (première étape de chaque objet)

Chaque règle extraite pour l'objet est rangée dans une case, avant d'écrire la machine :

| Case | Exemple |
| --- | --- |
| Garde d'une transition | « l'annuelle ne se clôture pas tant qu'une campagne de période est ouverte » |
| Action d'une transition | « clôturer fige un snapshot » |
| Réaction à un événement (abonné) | « un lot planifié avant le démarrage avance le démarrage » |
| Invariant | « une initiative a toujours au moins un lot » |
| Calcul | répartition du budget par trimestre, charge des équipes |
| Affichage | format, libellé, tri : sort de la liste des règles |
| Doublon / obsolète / non branchée | supprimée, ou rebranchée avec l'accord du porteur |

Livrable par objet : le tableau de tri (dans la fiche de l'objet), puis la machine. Une règle qui ne trouve pas de case est signalée au porteur.

## Features

| Feature | Titre | Dépend de | Lot |
| --- | --- | --- | --- |
| TECH-E03-P01a | Socle Playwright (config, session de test, chargement du jeu, CI) et filet vert des parcours qui passent | — | L-1 |
| TECH-E03-P01b | Scénarios cibles hors budget (`test.fail()` avec renvoi), promus au filet quand ils passent | P01a | L-1 (au fil de l'eau) |
| TECH-E03-P01c | Scénarios budget et équipes, depuis la spec Planning/Budget | P01a, lot budget livré | L-1 (au fil de l'eau) |
| TECH-E03-S01 | LLD du stockage SQLite source de vérité : schéma, WAL, concurrence optimiste, transaction, migrations SQL, sauvegarde (ports inchangés) | — (base tranchée le 19/12) | L0 |
| TECH-E03-S02 | Adaptateur base pour `DepotObjets` et l'index (liens, listes, recherche), historique en table | S01 | L1 |
| TECH-E03-S03 | Adaptateurs base pour le paramétrage, les conversations, les journaux et les réactions | S01 | L1 (parallèle) |
| TECH-E03-S04 | Migration `.md` → base (à blanc, rapport), export `.md` depuis la base, jeux de données en fichiers (`jdd:charger`, `jdd:sauver`, `jdd:reinitialiser`), `docker-compose` | S02, S03 | L2 |
| TECH-E03-S05 | Bascule : suite de contrat des ports passée par les deux adaptateurs, puis retrait de l'adaptateur `fichiers` (sauf documents) | S04 | L2 |
| TECH-E03-F01 | Socle domaine : `Statut`, transitions nommées, gardes, invariants, union `EvenementDomaine` | — (peut démarrer pendant S02) | L3 |
| TECH-E03-F02 | Socle application : bus interne, abonnés, unité de travail sur transaction, aperçu | F01, S05 | L3 |
| TECH-E03-F03 | Anti-cycles (chaîne de causes, profondeur, graphe statique) et carte générée | F02 | L4 |
| TECH-E03-F04 | Inventaire : rangement de l'extraction des règles par objet selon la grille | — (parallèle) | L4 |
| TECH-E03-F05 | Rodage sur l'enjeu : dépréciation en statut (reprend UX-E42-F06 s'il n'est pas livré), alerte sur les liens, place libérée sous le plafond | F03, F04 | L5 |
| TECH-E03-F06 | Initiative et lots : lot par défaut, calendrier déduit des lots, démarrage avancé (H2), cumul du build | F05 | L6 |
| TECH-E03-F07 | Budget : exercice et campagnes, abonnés aux événements d'initiative, décision d'arbitrage en réaction | F06 | L7 |
| TECH-E03-F08 | Objets moyens : NC, application (notation, conformité), technologie (versions, hors support) | F05 | L8 |
| TECH-E03-F09 | Objets simples : règle, gap, capacité, idée, donnée maître | F05 | L8 |
| TECH-E03-F10 | Décisions et instances | refonte portes A/B livrée | L9 |
| TECH-E03-F11 | Conventions (`architecture.md`, `stockage.md`, `tests.md`) et contrôle final | tout | L9 |

**Gel** : pendant S02 à S05, aucune nouvelle fonctionnalité qui touche au stockage (tout nouveau champ ou fichier de paramétrage attend la bascule).

Le filet Playwright (L-1), puis le stockage (L0 à L2), puis le socle (L3, L4) se font en séquence (domaine et ports d'abord, règle du projet). Les objets moyens et simples (F08, F09) peuvent se paralléliser en worktrees une fois l'enjeu rodé.

## Critères de sortie

Pour chaque objet migré :
- toutes ses écritures passent par une transition de sa machine ; plus aucune règle de l'objet hors machine ou hors calcul ;
- ses gestes à l'écran viennent de `gestesDe` ;
- ses effets sur d'autres objets passent par des événements déclarés, visibles dans la carte ;
- le tableau de tri est livré, doublons supprimés, règles non branchées tranchées par le porteur ;
- tests : une garde = un test de refus, une action = un test d'effet, un abonnement = un test de cascade, plus le test de concordance de la carte ;
- `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent.

Pour l'epic : plus aucun objet ni paramétrage écrit en fichier (sauf pièces jointes et export) ; toute commande écrit dans une transaction ; deux saisies concurrentes sur un même objet donnent un conflit lisible, jamais une perte ; graphe d'abonnements sans cycle non déclaré.

## Questions tranchées (porteur, 19/12)

1. Profondeur maximale d'une cascade : **8** (`PROFONDEUR_MAX_CASCADE`, paramètre).
2. Journal des événements : **plus tard** ; la chaîne de causes est seulement gardée dans la trace technique de la commande.
3. Machine d'un objet imbriqué (lot) : **dans l'initiative** (le lot reste embarqué ; sa machine est appelée par celle de l'initiative, ses événements portent l'ID du lot).
4. Règles « non branchées » découvertes au tri : **listées** dans le tableau de tri, pas rebranchées ; le porteur décide ensuite au cas par cas.
5. **Base cible : SQLite source de vérité** (voir « Cible ») ; PostgreSQL seulement si un client exige plusieurs instances ou un stockage sans disque local.
6. Historique : **toutes les versions gardées, sans limite** (comme aujourd'hui) ; une rétention pourra se poser plus tard.
7. Données des clients : **jeux fictifs seulement** ; S04 migre le répertoire `.md` des jeux et du poste de développement, sans reprise de client.

## Lien avec les correctifs en cours

- **UX-E42-F06** (« déprécié est un statut, pas un champ », `backlog/ux/UX-E42-deprecier-jamais-supprimer/UX-E42-F06-deprecie-est-un-statut.md`) applique dès maintenant la règle de cet epic à l'enjeu. S'il est livré avant F05, le rodage part d'un enjeu déjà sain ; sinon F05 le reprend. Dans les deux cas, ses critères d'acceptation entrent dans ceux de F05.
- Règle générale tirée de ce cas, valable pour tous les objets : **un objet a un seul état, son statut ; aucun état dans un champ à côté** (dépréciation, « à revoir », état d'une release, situation retenue ou projetée : chacun est un statut de sa machine, ou une valeur calculée qui ne se lit jamais comme un état).
