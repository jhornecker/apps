# LLD : serveur de l'éditeur de graphe C1/C2 de la fiche initiative (UX-E22)

Le porteur a validé le 14 décembre 2026 (« Ok c super go ») la maquette de l'éditeur de schémas C1/C2 de l'onglet Architecture de la fiche
initiative. Elle est dans E05 (PR 199, 201, 203 ; commits `1a749a36`, `fbfcfb9d`, `e3c4dbe2`, `977ffcb5`, `fbf70906`), puis dans la branche API.
Ce document dit ce que la maquette simule, ce que le serveur doit faire à la place, la conversion des données et l'ordre des étapes.

Images de référence (fichiers du projet) : `graphe-c1c2/01-editeur-c2.png` à `05-mise-en-page-par-ia.png`.

Méthode : pas d'ADR de projet, les choix sont écrits ici et dans `backlog/ux/UX-E22-editeur-graphe-c1c2/`. Le dev se fait sur une branche partie de
la branche API (`lot/catalogue-api`, sauvegardée en `claude/project-thread-h83zqy`), au format de la refonte d'API. Données fictives, droits appliqués
par le serveur, tests ciblés à chaque étape.

## 0. En bref

- **Le schéma garde la main de l'architecte** : les positions des boîtes sont enregistrées. Le serveur dessine (écran, pptx, dossier) aux positions
  enregistrées ; s'il n'y en a pas (schéma généré, ancien schéma), il garde sa disposition automatique d'aujourd'hui.
- **Une boîte porte ses technologies** (texte court affiché dans la boîte) et **un flux porte son mode d'échange**, avec le vocabulaire qui existe déjà
  dans le domaine pour le graphe d'une application (`ModeEchange`).
- **La cible s'enregistre à part de l'actuel**, dans un second fichier source du même niveau. **L'écart** (boîtes ajoutées et retirées, flux ajoutés,
  retirés et modifiés, avec leurs noms) est **calculé par le serveur** et rendu par la lecture.
- **La mise en page par l'IA** : le modèle propose seulement des positions ; le code vérifie qu'aucune boîte ni aucun flux n'est ajouté, retiré ou
  changé, et que les boîtes ne se chevauchent pas ; rien n'est écrit. L'architecte applique puis enregistre ; c'est l'enregistrement normal qui écrit.
  Sans assistant, la mise en page classique est rendue.
- **« Dernière version »** : origine et date de la première version, date et auteur de la dernière, rendus par la lecture.
- **Schéma libre** (Q1, tranchée par le porteur le 14 décembre : « on ne bloque rien, schéma libre ») : un flux vers soi-même et deux flux
  identiques ne sont plus refusés, ni par le serveur ni par l'éditeur. Les codes `relation_vers_soi` et `relation_dupliquee` disparaissent des
  contrôles ; un flux vers soi se dessine en boucle (§ 2.3).
- **Même composant sur la fiche application** (demande du porteur, 14 décembre) : les schémas C1/C2 de la fiche application, en consultation,
  sont dessinés par le même composant que l'éditeur (mode lecture), à partir de la même forme de disposition (§ 2.8).
- Une nouvelle commande `enregistrerSchema` (`PATCH /initiatives/{initiative}/schemas/{niveau}`) remplace l'usage de `regenererSchema` avec un contenu,
  avec un contrôle de version (pas d'écrasement silencieux d'une modification faite entre-temps).

## 1. Inventaire : ce que la maquette simule

| # | Sujet | Maquette (front, `packages/front/app/`) | Serveur aujourd'hui |
| --- | --- | --- | --- |
| S1 | Positions des boîtes | `x`, `y` dans `ElementEdite` (`utils/editeur-schema.ts`) ; perdues à l'enregistrement (`contenuDe` les retire) | La source n'a pas de positions ; `disposer()` (domaine) recalcule tout à chaque lecture |
| S2 | Schéma cible | `cible` en mémoire (`useEditeurSchema.ts`) ; « Enregistrer » refusé sur la face cible | Rien |
| S3 | Écart actuel → cible | `ecartDe()` local (boîtes par clé, flux ajoutés, retirés, modifiés) | Rien |
| S4 | Mode d'échange d'un flux | `mode` dans `RelationEditee` (synchrone, asynchrone, événement, commande, lot), défaut « synchrone », perdu à l'enregistrement | `RelationSchema` n'a que `libelle` et `technologie` |
| S5 | Technologies d'une boîte | `technologies` (80 caractères) dans `ElementEdite`, perdu à l'enregistrement | `ElementSchema` n'a pas ce champ |
| S6 | Mise en page par l'IA | `miseEnPage()` locale (zones, variantes 0 et 1) déguisée en proposition de l'assistant, garde-fou `memesObjets` ; consigne saisie mais non envoyée | Rien |
| S7 | « Dernière version » | `metaDe()` (`OngletSchemas.vue`) à partir de `origine` et `genereLe` | `genereLe` est écrasé à chaque enregistrement ; l'auteur est seulement `fichierSource.ajoutePar` |
| S8 | Flux vers soi, flux en double | Refus immédiat au relâcher (`proposerFlux`) et dans le panneau (`erreurNouveauFlux`) | Le domaine refuse `relation_vers_soi` et `relation_dupliquee`. **Q1 tranchée : plus aucun refus** (schéma libre), côté serveur comme côté éditeur |

Déjà serveur, sans changement : contrôle de cohérence (`erreursSchema`), droit d'architecte, autocomplétion du référentiel (recherche existante, droits
de lecture), calques TIME, criticité et fin de support (lectures de notation existantes), « Exporter en image » (fait par le navigateur, rien n'est écrit).

### 1.1 Qui lit une source de schéma aujourd'hui

| Lecteur | Ce qu'il fait | Changement |
| --- | --- | --- |
| `application/src/requetes/schema.ts` (`lireSchema`) | source + `disposer()` | `dispositionDe()` ; ajoute cible, écart, dernière version (§ 2.6) |
| `application/src/commandes/schemas.ts` (`genererSchema`, `regenererSchema`, `lireSource`) | génère, redessine, relit | positions gardées au redessin ; `contenu` déprécié (§ 2.5) |
| `application/src/dossier/faits.ts` | disposition pour le dossier d'architecture | `dispositionDe()` |
| `application/src/requetes/exporter-schema-application.ts` | graphe d'une application (UX-E19), pas une source d'initiative | aucun |
| `services/rendu-python/rendu/modeles.py` | `Noeud`, `Lien` stricts (`extra="forbid"`) | `technologies` sur `Noeud`, `mode` sur `Lien` (facultatifs) |

## 2. Modèle cible

### 2.1 Éléments et relations (`domaine/src/schemas.ts`)

```ts
ElementSchema = z.strictObject({
  cle, nom, type, description, application,                 // inchangés
  technologies: z.string().trim().max(80).default(''),      // S5 : affiché dans la boîte
  x: z.number().int().min(0).max(20_000).nullable().default(null),   // S1 : coin haut gauche, coordonnées de l'éditeur
  y: z.number().int().min(0).max(20_000).nullable().default(null),
})
RelationSchema = z.strictObject({
  de, vers, libelle, technologie,                           // inchangés
  mode: ModeEchange.nullable().default(null),               // S4 : null = non précisé
})
```

- **Vocabulaire du mode** : `ModeEchange` existe déjà (`domaine/src/objets/graphe-architecture.ts` : `utilisation`, `api_synchrone`,
  `api_asynchrone`, `commande`, `evenement`, `batch`). On le **réutilise** (une seule source de vérité, même vocabulaire que le graphe d'une
  application) ; il est déplacé dans `schemas.ts` et réexporté par `graphe-architecture.ts`. Le menu de l'éditeur passe à ces six codes (libellés :
  Utilisation, Synchrone, Asynchrone, Commande, Événement, Lot). Un nouveau flux n'a pas de mode imposé : `null` tant que l'architecte ne choisit pas
  (la maquette mettait « synchrone » par défaut, ce qui affirmait un fait non saisi).
- **Technologies** : texte libre. À la génération (assistant ou squelette), une boîte liée à une application reçoit `stack` de la fiche (jointe par
  « · », coupée à 80) ; le modèle peut aussi en proposer pour une boîte libre. À l'enregistrement, le serveur **ne remplit rien** : l'architecte peut
  vider le champ. L'autocomplétion du référentiel pré-remplit le champ côté front si la fiche lue a une `stack`.
- **Positions** : toutes ou aucune. Si au moins une boîte a `x` et `y`, `dispositionDe()` place celles qui n'en ont pas sous la plus basse, comme
  `emplacementLibre` de la maquette (règle déplacée dans le domaine). Les valeurs sont arrondies au pas de 10.
- La sortie du modèle (`genererSchema`) est lue avec un schéma **sans** `x` ni `y` (`ContenuAssistant = ContenuSchema` sans positions) : le modèle ne
  place jamais rien à la génération.

### 2.2 Source, cible, dernière version (`SourceSchema`)

```ts
SourceSchema = z.strictObject({
  niveau, titre, origine, genereLe, elements, relations,   // inchangés (genereLe = date de la dernière écriture)
  face: z.enum(['actuel', 'cible']).default('actuel'),
  genese: z.strictObject({ origine: OrigineSchema, le: DateIso }).nullable().default(null),  // S7 : première version
  revision: z.number().int().min(0).default(0),            // contrôle de version (§ 2.5)
})
```

- **Fichiers** : l'actuel reste `schema-<niveau>-<INI>.source.md` (+ pptx). La cible est `schema-<niveau>-<INI>.cible.source.md`, **sans pptx** en V1
  (l'image se tire de l'éditeur ; le dossier d'architecture ne montre que l'actuel). Même format markdown, même relecture tolérante (`sourceDepuisMarkdown`
  vérifie aussi `face`).
- **Genèse** : posée à la première écriture d'une face (origine et date), recopiée ensuite. Un fichier sans genèse est lu avec
  `{ origine, le: genereLe }`.
- **Auteur de la dernière version** : `ajoutePar` de la pièce jointe source (déjà écrit par `joindrePiecesGenerees`). Pas de champ en double.

### 2.3 Disposition (`dispositionDe`)

`dispositionDe(source)` remplace les appels directs à `disposer(source)` :

- sans aucune position : `disposer()` d'aujourd'hui, inchangé (boîtes 220 × 92) ;
- avec positions : `disposerManuel()`, nœuds aux positions enregistrées, boîtes **190 × 88** (taille de l'éditeur, constantes exportées par le domaine
  et lues par le front), liens ancrés au bord des boîtes avec le même calcul de décalage par paire et de contournement que `disposer()` (fonctions
  `bord`, `coupe`, `lienDispose` partagées), cadre du système étudié autour des boîtes internes (C2 : marge 28, bandeau 44, largeur mini 400, comme
  `cadreDe`), largeur et hauteur = boîte englobante + marge 40.

`NoeudDispose` gagne `technologies` (défaut `''`) et `LienDispose` gagne `mode` (défaut `null`). Le service de rendu Python accepte ces deux champs
(facultatifs) et écrit les technologies sous la description, en plus petit, comme la toile de l'éditeur.

### 2.4 Écart actuel → cible (`ecartSchemas`, domaine)

Fonction pure, rendue par la lecture (jamais stockée) :

```ts
type EcartSchemas = {
  boitesAjoutees: { cle; nom }[]; boitesRetirees: { cle; nom }[];
  boitesModifiees: { cle; nom; champs: ('nom'|'type'|'application'|'technologies')[] }[];
  fluxAjoutes: FluxNomme[]; fluxRetires: FluxNomme[]; fluxModifies: { avant: FluxNomme; apres: FluxNomme }[];
}
type FluxNomme = { de; vers; deNom; versNom; libelle; technologie; mode }
```

Règles (reprises de `ecartDe` de la maquette, rendues exactes) : une boîte se reconnaît à sa clé ; un flux à son couple (départ, arrivée, libellé
normalisé). Un flux ajouté et un flux retiré **de même départ et même arrivée** forment un flux modifié (premier trouvé, ordre des sources). Les
positions ne comptent jamais dans l'écart. `boitesModifiees` est un ajout par rapport à la maquette (une boîte renommée ou reliée à une autre
application est un vrai changement d'architecture) ; le panneau l'affiche sur une ligne « ~n boîtes modifiées » comme les flux.

### 2.5 Commandes

| Opération | Route (format cible, entrée dans `CHEMINS`) | Entrée | Sortie | Droits |
| --- | --- | --- | --- | --- |
| `enregistrerSchema` (nouvelle) | `PATCH /initiatives/:initiative/schemas/:niveau` | `{ face: 'actuel'\|'cible', revision: int, contenu: ContenuSchema }` | `{ source, pieces, revision }` | architecte (comme `regenererSchema`) |
| `proposerMiseEnPageSchema` (nouvelle) | `POST /initiatives/:initiative/schemas/:niveau/propose-layout` | `{ contenu: ContenuSchema, consigne?: ≤ 500, precedente?: positions }` | `{ degrade, positions: { cle, x, y }[], explication }` | architecte ; n'écrit rien |
| `retirerCibleSchema` (nouvelle) | `DELETE /initiatives/:initiative/schemas/:niveau/target` | — | `{ ok }` | architecte |
| `regenererSchema` | inchangée | `contenu` **déprécié** (accepté, traité comme `enregistrerSchema` face actuel sans contrôle de version) | inchangée | inchangés |
| `genererSchema` | inchangée | — | positions effacées (disposition automatique) ; la cible n'est pas touchée | inchangés |

**`enregistrerSchema`** :

1. `autoriser('enregistrerSchema', initiative)` ; niveau valide ; initiative chargée.
2. `contenu` lu par zod (strict), puis `erreursSchema(niveau, contenu)` : premier code renvoyé en `validation('contenu', code)`.
3. Applications liées : chaque `application` non nulle doit exister dans le dépôt et être une application (`application_inconnue` sinon). Le nom de
   la boîte reste celui saisi (l'architecte peut écrire « Portail web » pour `APP-031`).
4. Face `cible` : l'actuel doit exister (`schema_absent` sinon).
5. **Contrôle de version** : `revision` doit être celle du fichier de la face (0 si absent), sinon refus `conflit_version` (HTTP 409) avec la révision
   courante et l'auteur de la dernière version. Le front propose de recharger.
6. Écriture : source avec `origine: 'manuel'`, `genereLe` = aujourd'hui, `genese` recopiée (ou posée), `revision + 1`. Face actuelle : pptx redessiné
   (`dispositionDe`) puis joint avec la source, comme aujourd'hui (rien n'est joint si le rendu échoue). Face cible : source seule.

**`proposerMiseEnPageSchema`** (S6, « le modèle propose, l'utilisateur valide, le code écrit ») :

1. `autoriser`, contenu validé comme ci-dessus (c'est l'état de l'éditeur, non enregistré).
2. Données envoyées par le port `Assistant` (`usage: 'schema_mise_en_page'`), délimitées : la consigne du code (zones : personnes à gauche, système
   étudié au centre, externes à droite ; taille des boîtes ; pas de 10 ; aucun chevauchement ; libellés lisibles), la liste des boîtes (clé, type,
   nom) et des flux (départ, arrivée), la consigne libre de l'architecte (une donnée, 500 caractères), et `precedente` pour « Autre proposition »
   (« propose une disposition différente de celle-ci »). Ni description, ni technologies, ni données du référentiel.
3. Sortie zod : `{ positions: { cle, x, y }[] (≤ 40), explication: ≤ 400 }`. Garde-fous du code, qui refusent toute la sortie (`sortie_assistant_invalide`,
   jamais réparée) : même ensemble de clés que le contenu, coordonnées dans les bornes, aucun chevauchement de deux boîtes (190 × 88). Les valeurs
   sont arrondies au pas de 10.
4. Assistant indisponible ou quota épuisé : `degrade: true`, positions de la **mise en page classique** (`miseEnPage` de la maquette, déplacée dans le
   domaine, variante alternée par `precedente`), explication vide. Le front affiche alors « mise en page automatique ».
5. Rien n'est écrit. Appliquer = remplacer les positions dans l'éditeur ; « Annuler » le défait ; « Enregistrer » écrit par `enregistrerSchema`.
6. Limite de débit stricte (10 par minute, comme `genererSchema`). Appel tracé comme tout appel au port `Assistant`.

Provenance (refonte d'API) : `enregistrerSchema` et `retirerCibleSchema` ne sont jamais lancées par l'assistant sans carte et confirmation ; 
`proposerMiseEnPageSchema` n'écrit rien mais appelle le modèle : elle n'est pas proposée à l'assistant ni aux clients externes. Les lignes de
`commandes-assistant.ts` (`COMMANDES_JAMAIS_PROPOSEES`, `EFFETS_COMMANDES`) sont **demandées au fil « Refonte API »**, pas écrites ici.

### 2.6 Lecture

`GET /initiatives/:initiative/schemas/:niveau` (`lireSchema`, chemin cible ; l'ancien `/schemas/:initiative/:niveau` reste en alias déprécié tant
que le front n'a pas migré) rend :

```ts
{ schema: null | {
    source, disposition, pptx, fichierSource,              // inchangés (disposition = dispositionDe)
    revision: number,
    derniereVersion: { genese: { origine, le }, le, origine, par: string },   // par = ajoutePar de la pièce source
    cible: null | { source, disposition, fichier, revision, derniereVersion },
    ecart: EcartSchemas | null,                             // null sans cible
} }
```

Le front affiche le nom de l'auteur par l'annuaire, comme partout ailleurs. Droits : inchangés (`lireSchema`, tous rôles qui lisent la fiche).

### 2.3 bis Schéma libre (Q1)

- `erreursSchema` ne produit plus `relation_vers_soi` ni `relation_dupliquee`. Restent : clé en double, type interdit au niveau, personne liée à une
  application, système unique en C1, au moins un conteneur en C2, flux vers une clé inconnue, plafonds (40 boîtes, 80 flux).
- Disposition : un flux vers soi est une boucle, point de passage `via` au-dessus du coin haut droit de la boîte (départ sur le bord haut, arrivée
  sur le bord droit) ; plusieurs flux identiques sont décalés comme aujourd'hui les flux d'une même paire.
- Écart : les flux sont comparés en **multiensemble** (deux flux identiques comptent deux fois ; un seul retiré dans la cible = un flux retiré).
- Éditeur : `proposerFlux` et `erreurNouveauFlux` ne refusent plus rien (étape G5) ; les textes de refus sont retirés.

### 2.8 Schémas de la fiche application, même composant

Aujourd'hui la fiche application (onglet d'adéquation technique, `SchemasApplication.vue`) dessine ses C1/C2 avec `SchemaSvg`, à partir de
`schemasEvaluation(graphe)` puis `disposer()` (`application/src/requetes/adequation.ts`). Cible :

- **Lecture commune** : la disposition de la fiche application et celle de l'initiative ont la même forme (`Disposition`). `NoeudDispose` gagne
  `application` (`AppId` ou nul, défaut nul) pour que les calques (TIME, criticité, fin de support) colorent les boîtes liées des deux fiches ;
  le service de rendu l'accepte et l'ignore. L'application passe par `dispositionDe` (sans positions : disposition automatique, inchangée).
- **Graphe de l'application → schéma** (`schemasEvaluation`) : le mode d'un échange est repris sur le flux (`mode`), et une boîte liée à une
  application du référentiel reçoit sa `stack` en `technologies` (lue par la requête, jointe « · », coupée à 80).
- **Composant commun** (front) : la toile de l'éditeur (`EditeurSchemaToile`) gagne un mode **lecture** (ni déplacement, ni « + », ni sélection
  qui modifie) ; un composant `VueSchema` l'enveloppe avec la barre des calques, le zoom, la mini-carte et « Exporter en image ». Il sert à la
  **consultation** de l'onglet Architecture de l'initiative et aux C1/C2 de la fiche application, à la place de `SchemaSvg` (gardé seulement s'il
  a d'autres usages, sinon retiré). Les gestes propres à la fiche application (valider le graphe, contradictions, export en slide, « Ouvrir en
  grand ») restent autour du composant.
- Les schémas de l'application restaient **en consultation** dans ce chantier ; le porteur a demandé ensuite de les modifier aussi : § 2.10.

### 2.9 Refaire le graphe depuis une image ou une diapositive (demande du porteur, 14 décembre)

« Je charge un schéma d'un pptx et hop, ça me refait le C1, le C2 ou le flux au propre. » Même principe que la mise en page : **l'IA propose,
l'architecte valide dans l'éditeur, le code écrit** (par `enregistrerSchema`, rien d'autre).

- **Entrée** : une image (png, jpg ; 5 Mo au plus) ou un pptx (20 Mo au plus) avec le numéro de diapositive (1 par défaut). Le fichier n'est
  **jamais stocké** : il est lu, envoyé, puis oublié. Consigne libre facultative (500 caractères).
- **Diapositive pptx** : le service de rendu Python gagne une lecture `lireDiapositive` (python-pptx) qui rend, sans rien dessiner, les formes de la
  diapositive (texte, boîte englobante, forme), les connecteurs (forme de départ, forme d'arrivée, texte) et les images incrustées. Si la diapositive
  a des formes reliées, le modèle reçoit cette **description structurée** (plus fiable qu'une photo, et les positions sont reprises à l'échelle de
  l'éditeur) ; si elle ne contient qu'une image, on traite l'image.
- **Image** : le port `Assistant` gagne des images jointes, à part des données texte : `DemandeAssistant.images?: DonneeImage[]` avec
  `DonneeImage = { nom, image: { type: 'image/png' | 'image/jpeg', octets } }` (pas d'union dans `DonneeAssistant`, que lisent les autres
  usages par `.contenu`). Le nom de l'image figure dans le texte délimité ; les octets partent en bloc image (adaptateurs compatibles OpenAI et
  Anthropic) ; l'adaptateur « aucun » refuse tout appel. Nouvel usage `schema_depuis_image`, niveau `analyse` (lecture visuelle), prompt versionné.
  Le format est reconnu à la **signature des octets** (jamais au nom ni au type annoncé), y compris pour une image incrustée dans un pptx.
- **Lecture d'un pptx** (service Python, `POST /lecture/diapositive`) : tout en mémoire, rien sur disque ; archive bornée avant ouverture
  (200 Mo décompressés et 5 000 entrées au plus : bombe de décompression), XML lu sans résolution d'entités (python-pptx), 200 formes,
  400 connecteurs, 3 images de 5 Mo au plus ; la réponse est revalidée par l'adaptateur puis par l'application.
- **Sortie du modèle** (zod) : boîtes (clé, nom, type, description, technologies, position), flux (départ, arrivée, libellé, technologie, mode),
  et, si l'appelant les demande, des **marques** (`marques: ['maitre']` → `{ maitre: cle[] }` : boîtes indiquées comme maîtres sur l'image, pour le
  fil des données maîtres). Le modèle ne donne **jamais** d'identifiant d'application.
- **Code** : contenu revalidé (`ContenuSchema`, règles du niveau s'il y en a un), positions bornées et arrondies (sans position lisible : mise en
  page classique) ; rapprochement des boîtes avec le référentiel **par le code** (titre normalisé égal à celui d'une application que
  l'utilisateur peut lire, un seul candidat ; sinon boîte libre) ; sortie invalide refusée entière. Sans assistant : refus `assistant_inactif`
  (pas de mode dégradé utile : il n'y a rien à reconstruire sans lecture).
- **Résultat** : `{ contenu, marques, rapprochees: cle[], explication }`, affiché dans l'éditeur comme une proposition (aperçu, Appliquer qui
  **remplace** la face courante, Refuser, « Annuler » le défait) ; rien n'est écrit.
- **Cœur réutilisable** : la lecture du fichier, l'appel et les contrôles sont une fonction d'application sans initiative
  (`reconstruireSchema(deps, { auteur, objet, fichier, niveau?, consigne?, marques? })`), comme le cœur de la mise en page
  (`proposerMiseEnPage(deps, { auteur, objet, contenu, consigne?, precedente? })`) : la commande de l'initiative ne fait que contrôler le droit
  et nommer l'objet tracé ; le fil des données maîtres appelle le même cœur depuis sa propre commande.
- **Route** : `POST /initiatives/:initiative/schemas/:niveau/rebuild-from-file` (`reconstruireSchemaDepuisFichier`), architecte, limite 5 par
  minute, fichier en base64 dans le corps (plafond de corps propre à la route, 30 Mo ; même plafond dans le BFF, sur le chemin par
  ressource qu'envoie le transport du front). Le fichier n'est jamais journalisé (diagnostic : nombre d'images seulement).
- **Éditeur** : bouton « Importer une image ou une diapo » dans la barre (dessin à faire valider avant le code : un PNG d'abord).

### 2.10 Schéma propre à l'application (demande du porteur, 14 décembre : « modifier les schémas partout »)

Décisions du porteur (non rouvertes) : schéma **enregistré sur l'application**, une face (pas de cible) ; le premier enregistrement part du schéma
calculé (genèse « faits ») ; les flux du référentiel apparus depuis la dernière écriture et absents du schéma sont **signalés**, ajoutés seulement au clic ;
la cible d'une initiative ne remplace jamais ce schéma ; droit d'architecte ; même éditeur, mêmes cœurs. Maquette validée : commit `c80bdc7c`.

- **Stockage** : pièce jointe de l'application `schema-<niveau>-<APP>.source.md`, **même format et même relecture** que l'actuel d'une initiative
  (`sourceVersMarkdown`, `sourceDepuisMarkdown` : zod strict, règles du niveau, 200 Ko). Choix : une source déjà connue des outils (historique de l'objet,
  export du référentiel, pièces jointes), pas de nouveau champ ni de nouveau dossier ; le graphe de l'application (`conformite.graphe`) reste la donnée
  d'évaluation, le schéma est un dessin. **Pas de pptx stocké** : « Exporter en slide » dessine à la demande. Une source illisible (modifiée à la main) est
  traitée comme absente : la fiche montre le calculé et le prochain enregistrement la remplace (révision 0).
  Ce nom est **réservé** : `joindreDocument` le refuse sur une application et sur une initiative (un porteur aurait sinon posé le schéma sans le
  droit ni la révision ; fermé aussi pour l'initiative sur décision du porteur, 14 décembre). La maquette écrit ses schémas de démonstration par
  `enregistrerSchema`.
- **Flux connus** : `SourceSchema.fluxReferentiel` (facultatif, absent pour une initiative) garde les **empreintes** (`départ>arrivée>libellé normalisé`,
  `empreinteFlux`, domaine) des flux du schéma calculé au moment de l'écriture. **Flux absents** (`fluxAbsents`, domaine, fonction pure) : flux du schéma
  calculé dont l'empreinte n'est ni dans le schéma enregistré ni dans `fluxReferentiel`, nommés par les boîtes du calculé (`FluxNomme`, comme l'écart).
  Un flux retiré à la main était connu : il n'est pas redemandé. Toute écriture remet `fluxReferentiel` à jour (un flux signalé puis non ajouté n'est plus redemandé).
- **Révision** : comme l'initiative ; `revision` attendue (0 sans source), refus `conflit_version` (409, révision et auteur) avant le rendu puis **sous
  verrou** (`joindrePiecesGenerees` relit l'application et rejoue le contrôle). Écriture : `origine: manuel`, `genereLe` du jour, genèse recopiée ou posée
  à `{ faits, aujourd'hui }`, révision + 1.
- **Lecture** : dans `lireAdequationTechnique` (et son aperçu), `graphe.propres: { c1, c2 }`, nul par niveau sans source ; sinon `{ source, disposition
  (dispositionDe, positions enregistrées), revision, derniereVersion { genese, le, origine, par }, fluxAbsents }`. `graphe.schemas` reste le calculé
  (traits « en question », boîtes ajoutées au clic). La fiche dessine `propres[n] ?? schemas[n]`. Geste servi `gestes.schema` (`enregistrerSchemaApplication`).
- **Commandes** (architecte, `PERMISSIONS` et `controle-acces.test.ts`) :

| Opération | Route | Entrée | Sortie |
| --- | --- | --- | --- |
| `enregistrerSchemaApplication` | `PATCH /applications/:id/schemas/:niveau` | `{ revision, contenu }` (256 Ko, 20/min) | `{ source, revision }` |
| `proposerMiseEnPageSchemaApplication` | `POST /applications/:id/schemas/:niveau/propose-layout` | comme l'initiative (256 Ko, 10/min) | `{ degrade, positions, explication }` |
| `reconstruireSchemaApplicationDepuisFichier` | `POST /applications/:id/schemas/:niveau/rebuild-from-file` | comme l'initiative (30 Mo, 5/min) | `{ contenu, marques, rapprochees, explication }` |

  Contrôles communs dans cet ordre : droit, `AppId`, niveau, application chargée ; contenu par `contenuEditeurValide` (le même que l'initiative : zod,
  règles du niveau, applications citées existantes). Mise en page et import appellent les cœurs `proposerMiseEnPage` et `reconstruireSchema` avec
  l'application comme objet tracé, et le même décodage borné du fichier (`decoderReconstruction`). **Rien n'est écrit par l'IA.** BFF : les deux formes
  de chemin de l'import (`commandes/reconstruireSchemaApplicationDepuisFichier`, `applications/…/rebuild-from-file`) ont le plafond de 30 Mo.
- **Export slide** (`exporterSchemaApplication`, tous rôles) : le schéma enregistré s'il existe, sinon le calculé.
- **Initiative** : aucun lien automatique ; une cible d'initiative ne touche pas la pièce de l'application (test).
- **Front** : `useSchemaApplication` appelle les trois commandes (`api/notation.ts`), relit la fiche après écriture, affiche erreur et conflit dans
  l'éditeur ; « Ajouter au schéma » complète le schéma des flux absents **servis** et enregistre avec la révision lue. Concordance maquette / vrai
  serveur : `scenarioSchemaApplication`.
- **Étapes** : G9 domaine (`fluxReferentiel`, `empreinteFlux`, `fluxAbsents`) ; G10 application et API (stockage, commandes, lecture, export, droits,
  catalogue) ; G11 front et maquette ; relecture. Lignes de `commandes-assistant.ts` à demander au fil « Refonte API » : les trois opérations dans
  `COMMANDES_JAMAIS_PROPOSEES`.

### 2.7 Sécurité

Droits appliqués par le serveur (action ajoutée à `PERMISSIONS` et à `application/tests/controle-acces.test.ts` pour chaque nouvelle opération).
Le modèle ne reçoit que la structure du schéma et la consigne, ne renvoie que des positions, et n'écrit rien. Les sources relues sont revalidées
(fichier modifiable hors application). Corps borné (256 Ko comme `regenererSchema`). Données fictives seulement. Import d'un fichier (§ 2.9) :
architecte seulement, 5 par minute, corps de 30 Mo (API et BFF), aucune écriture, sortie du modèle validée par zod et refusée entière,
jamais d'identifiant d'application venu du modèle.

## 3. Conversion des données

**Aucune conversion de fichiers.** Les champs nouveaux ont une valeur par défaut (`technologies: ''`, `x`/`y`/`mode: null`, `face: 'actuel'`,
`genese: null`, `revision: 0`) : les sources existantes se relisent telles quelles et gardent la disposition automatique jusqu'au premier
enregistrement depuis l'éditeur. Le scénario maquette (`maquette/src/scenario-initiatives.ts`) gagne pour INI-001 un C2 avec positions, technologies,
modes et une cible (pour montrer l'écart des images 04). Seeds de démo : inchangées.

## 4. Découpage en étapes

| Étape | Contenu | Fichiers principaux | Tests ciblés |
| --- | --- | --- | --- |
| G1 Domaine | Champs § 2.1-2.2, `ModeEchange` déplacé, doublon normalisé, `dispositionDe`/`disposerManuel`, `miseEnPage` et `emplacementLibre` déplacés, `ecartSchemas`, constantes de taille | `domaine/src/schemas.ts`, `objets/graphe-architecture.ts` | `domaine/tests/schemas*.test.ts` |
| G2 Écriture | `enregistrerSchema`, `retirerCibleSchema`, révision, fichier cible, technologies à la génération, `regenererSchema.contenu` déprécié | `application/src/commandes/schemas.ts`, `schemas/source.ts`, `schemas/generation.ts`, `securite/permissions.ts`, `api/src/routes-schemas.ts`, `api/src/chemins.ts` | tests du use case + contrôle d'accès + routes |
| G3 Lecture | `lireSchema` enrichi, chemin cible + alias, `dossier/faits.ts` sur `dispositionDe` ; rendu Python (`technologies`, `mode`) | `requetes/schema.ts`, `dossier/faits.ts`, `services/rendu-python/rendu/modeles.py`, `schemas.py`, `dessin_png.py` | tests de la requête + pytest rendu |
| G4 IA | `proposerMiseEnPageSchema` (port `Assistant`, garde-fous, mode dégradé) | `application/src/commandes/schemas-mise-en-page.ts` (nouveau), `routes-schemas.ts`, `chemins.ts` | tests avec assistant en mémoire : sortie valide, clé en trop, chevauchement, indisponible |
| G5 Front | Client `api/schemas.ts`, éditeur branché (positions, cible enregistrée, écart lu, mode et technologies, IA, dernière version, conflit), mentions « simulé » retirées, scénario maquette | `front/app/api/schemas.ts`, `components/schemas/*`, `composables/useEditeurSchema.ts`, `utils/editeur-schema.ts`, `locales/fr/schemas.json`, `maquette/src/scenario-initiatives.ts` | tests socle de l'éditeur, test de concordance maquette / vrai serveur (`maquette/tests/`), build maquette, captures comparées aux 5 PNG |
| G6 Fiche application | § 2.8 : `NoeudDispose.application`, `schemasEvaluation` (mode, technologies), `adequation.ts` sur `dispositionDe` ; mode lecture de la toile, `VueSchema`, branché dans la consultation de l'initiative et dans `SchemasApplication.vue` | `domaine/src/schemas.ts`, `adequation.ts` (domaine et requête), `rendu-python/rendu/modeles.py`, `front/app/components/schemas/`, `components/notation/SchemasApplication.vue`, `components/fiches/OngletSchemas.vue` | tests de la requête d'adéquation, tests socle des composants, captures des deux fiches |
| G8 Import (après validation du PNG) | § 2.9 : port `Assistant` (image), adaptateurs, `lireDiapositive` (Python), `reconstruireSchema`, route, bouton et aperçu de l'éditeur | `application/src/ports/assistant.ts`, `adaptateurs/assistant/`, `services/rendu-python/`, `application/src/commandes/schemas-import.ts`, `routes-schemas.ts`, `chemins.ts`, front éditeur | tests avec assistant factice (image, diapo à connecteurs, diapo image seule, sortie invalide, rapprochement), pytest de la lecture de diapo |
| G7 Relecture | Relecture Opus (droits, garde-fous IA, conflit, accessibilité), `pnpm catalogue:api` | — | — |

Fichiers réservés à la refonte d'API que ce lot ne touche pas : `serveur.ts`, `commandes-assistant.ts`, `catalogue.ts`, `routes-aide.ts`,
`composition.ts` hors l'ajout des deux opérations (une ligne chacune, signalée). `chemins.ts` : trois lignes ajoutées.

## 5. Hors périmètre (noté)

- pptx de la cible et cible dans le dossier d'architecture.
- Historique des versions d'un schéma (seule la dernière est gardée, comme aujourd'hui).
- Vérification par le serveur de la cohérence entre les technologies saisies et le référentiel des technologies.
- Édition à plusieurs en même temps (le contrôle de version refuse, il ne fusionne pas).

## 6. Questions au porteur (une à la fois)

- **Q1** : deux flux dans le même sens entre les deux mêmes boîtes, avec des libellés différents, sont-ils permis ? **Tranchée le 14 décembre 2026**
  par le porteur : « On ne bloque rien, schéma libre ». Aucun refus de flux vers soi ni de flux en double (§ 2.3 bis).
