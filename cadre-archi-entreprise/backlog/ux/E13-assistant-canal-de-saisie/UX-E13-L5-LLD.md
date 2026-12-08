# UX-E13-L5 — LLD : mise à jour en masse depuis une source libre (F09) — version 3

> **Version 2 (8 décembre 2026), après le retour du porteur** : « L'interaction doit surtout concerner les problèmes. En cas de problèmes > 5, régénérer un fichier Excel qui met en exergue les problèmes, reformaté dans le bon format, et permet un arbitrage. » Décision du porteur : les lignes sans problème sont appliquées tout de suite, sur le « oui » unique du résumé.
>
> **À lire d'abord : ce qui n'est pas tranché ou pas vérifié**
>
> - **Le fichier arbitré n'est pas appliqué par la collecte UX-E11 telle qu'elle est** (écart à la demande, § 6.4). La collecte est réservée à l'architecte (`importerCollecte`). Elle ne connaît que 4 feuilles (portefeuilles, applications, initiatives, lots). Elle ne touche jamais la priorité. Elle **crée** un objet pour une ligne sans ID. Elle refuse toute colonne inconnue (`colonne_inconnue`). Proposition : le fichier est **au format Cadre** (même écrivain que les gabarits : clés en ligne 1, libellés en ligne 2, codes neutres, euros, `AAAA-Tn`). Au redépôt, le code le reconnaît et l'applique par le chemin de F09 : résumé court (`CarteMasse` de L4 en mode `resume`, D-L5-9), « oui », droits par ligne, sans appel au modèle. C'est « l'aperçu puis oui » habituel, mais pas le code de la collecte (question 1).
> - **L4 est fusionné** dans `epic/UX-E05-refonte-adherences` (8 décembre 2026, avec l'arrêt et la reprise d'une application orpheline, et `MasseVue.affichage` servi `resume` au-delà de 20 lignes). Le contrat L5 part de cet état ; à relire contre le code fusionné avant de le poser (§ 13).
> - **Aujourd'hui, un classeur libre ne peut pas être déposé.** `deposerFichierChat` le refuse (`gabarit_inconnu`). **Le lecteur xlsx refuse toute formule.** Les deux sont à changer (§ 6.1, § 7.1).
> - **L'écrivain xlsx** n'a ni surlignage ni liste de validation par cellule (styles fixes, listes par colonne seulement). Il est à étendre (§ 7.1). Aucun fichier généré n'a été ouvert dans Excel.
> - **Classeur 3YP** non ouvert (données client). Ses colonnes par année n'ont pas de champ dans Cadre : elles seront « non utilisées ».
> - **Maquette** : version 3, refaite selon D-L5-9 et **validée par le porteur le 8 décembre 2026** : `docs/maquettes/assistant-arbitrage/` (`index.html`, scénarios 24 à 28 ; `arbitrage.html`, imitation du fichier à modifier ; captures à 1440 px).
> - **D-L5-1 à D-L5-9 validées par le porteur** (8 décembre 2026), dont D-L5-9 : la question d'une colonne douteuse est comptée dans le seuil de 5 ; au-delà de 5 colonnes douteuses, elles sont ignorées et dites.
> - Aucun code exécuté, aucun test lancé.
>
> **Changements de contrat (en séquence, § 12)**
>
> - Port `Assistant` : **un** usage, `colonnes_source` (`analyse`).
> - Port `LecteurClasseur` : option `formules: 'valeur_en_cache'`, attribut `masquee` ; adaptateur `LecteurCsv`.
> - Port `EcrivainClasseur` : `MiseEnForme` (cellules surlignées, listes de validation par cellule ou par plage, largeurs).
> - Domaine : `FORMATS_FICHIER_CHAT` + `csv` ; `source-tableau.ts` (profils, correspondance, problèmes, arbitrage) ; `Conversation.tableaux` ; `MasseProposee.origine` de genre `source` (dépend du L4).
> - Matrice : `preparerMasseSource` (`SAUF_LECTEUR`) ; `telechargerArbitrage` (`TOUS`, sa conversation).
> - API : `GET …/propositions/:p/arbitrage.xlsx` ; `reponseColonnes` dans `POST /chat/messages`.
> - Pas d'ADR.

## 1. Objectif

Mettre à jour des dizaines d'objets depuis un classeur, un csv, un tableau collé ou une liste de mail. Le code lit la source. Le modèle ne voit que les en-têtes et un profil des colonnes, et propose la correspondance « colonne → champ ». Le code vérifie, convertit, rapproche les lignes et classe chaque ligne : **sûre**, **à problème** ou **non modifiable**. Le chat montre un résumé chiffré et **seulement les problèmes**. Jusqu'à 5 problèmes, ils se règlent dans le chat. Au-delà, Cadre ne pose aucune question : il produit un **fichier d'arbitrage** au format Cadre, que l'utilisateur remplit dans Excel et redépose. Les lignes sûres sont appliquées tout de suite, sur un seul « oui ».

Feature : [F09](UX-E13-F09-masse-depuis-une-source.md). EPIC, question 11 : aucune correspondance figée dans le code.

### 1.1 Hors L5

Créer les lignes sans correspondance (F05). Réutiliser une correspondance de colonnes (idée notée). `.eml`, `.msg`, image (idées notées). Montants par année. Effacer par une cellule vide. Lots en masse. Plusieurs types dans une feuille. Suggestion de valeur par le modèle (étape B de la version 1, retirée).

## 2. Ce qui compte comme problème

**Constante** : `SEUIL_PROBLEMES_CHAT = 5` (`application/src/chat/limites.ts`, `LIMITES_CHAT.problemesChat`). Un problème est **une décision que seul l'utilisateur peut prendre**. On compte une décision, pas une ligne.

| Cas | Problème ? | Comment on le compte | Décisions possibles |
| --- | --- | --- | --- |
| Valeur inconnue d'une liste (« Digital », « Très haute ») | oui | **une par valeur distincte et par colonne** (« Digital » sur 12 lignes = 1) | valeur existante, créer la valeur (paramétrable, si permis : F04), ignorer ces lignes |
| Nom ambigu (plusieurs objets visibles de ce nom) | oui | une par ligne | un des candidats, ignorer |
| Nom proche (aucun exact, un seul voisin) | oui | une par ligne | le candidat, ignorer |
| ID et nom qui désignent deux objets | oui | une par ligne | l'un, l'autre, ignorer |
| Cellule illisible (montant à centimes, date impossible, trimestre illisible) | oui | une par ligne | corriger la valeur, ignorer le champ, ignorer la ligne |
| Même objet deux fois avec des valeurs différentes | oui | une par objet | une des lignes, ignorer |
| Colonne incertaine (unité contradictoire, jour et mois indécidables, ajouter ou remplacer les sous-enveloppes, en-têtes incertains, type à confirmer) | oui (D-L5-9) | **une question directe par colonne douteuse**, posée **en premier**, car toute conversion en dépend ; **comptée dans le seuil** | les réponses de la question (ex. « euros », « milliers d'euros », « ne pas utiliser cette colonne ») |
| Sans correspondance (aucun objet visible de cet ID ou de ce nom) | **non** | listée (« 16 lignes sans objet dans Cadre : ignorées ») | aucune dans le chat ; dans le fichier, si fichier il y a, l'utilisateur peut saisir un ID |
| Refus pour droit, statut final, état incompatible, exercice clos, transition interdite | **non, pas arbitrable** | comptée à part (« 30 non modifiables ») | aucune |
| Inchangée (déjà à cette valeur, cellules vides) | non | comptée | aucune |

**Un objet invisible** est « sans correspondance », jamais « refusé ». Il n'est jamais un candidat. Rien de lui n'apparaît, ni dans le chat ni dans le fichier.

**Refus pour droit** : il apparaît dans le résumé chiffré (« 30 non modifiables : initiatives d'un autre porteur »), puis dans le détail replié avec sa raison (L4, filtre « refusées »). Il n'est pas dans le fichier d'arbitrage : il n'y a rien à décider. La feuille `lisez-moi` en donne le nombre.

## 3. Parcours

1. **Dépôt** (`F1`) et « mets à jour avec ce fichier ». Le code choisit : un classeur au gabarit de collecte part vers la collecte UX-E11 (inchangée), un **fichier d'arbitrage** Cadre part au § 3.6, sinon c'est une source libre.
2. **Lecture et correspondance** : lecture par le code. Étape A (`colonnes_source`) : en-têtes et profils seulement. Vérification par le code (§ 5).
3. **Colonnes** : une **question directe** par colonne douteuse, une à la fois (« La colonne « Montant » est-elle en euros ou en milliers d'euros ? » [Euros] [Milliers d'euros] [Ne pas utiliser cette colonne]). Aucune carte de colonnes. **Plus de 5 colonnes douteuses** : aucune question ; ces colonnes sont **non utilisées**, le résumé le dit en une phrase (« 7 colonnes non utilisées, car incertaines : redites-moi lesquelles utiliser »), et l'utilisateur peut relancer en nommant les champs. Une colonne sûre n'est jamais montrée ni demandée.
4. **Classement des lignes** (§ 5) et compte des problèmes.
5. **Cas « au plus 5 questions en tout »** (colonnes douteuses et problèmes de lignes, D-L5-9) : des **questions directes**, une à la fois, chacune une phrase en clair et des boutons. Valeur inconnue : « « Digital » (12 lignes) n'existe pas dans Cadre. » [Créer le portefeuille « Digital »] [Socle technique] [Autre portefeuille…] [Ne rien changer pour ces lignes] (`CarteCorrespondance` de L2, qui est déjà une question à boutons). Nom ambigu : « Ligne 37, « Passerelle API » : quelle initiative ? » [INI-021 Passerelle API] [INI-034 Passerelle API v2] [Ignorer cette ligne]. Nom proche, ID et nom incohérents, cellule illisible, double : même forme (bloc `question` posé **par le code**, `CarteQuestion` existante). Chaque réponse est retenue par le code. Puis le **résumé court** et un « oui ».
6. **Cas « plus de 5 questions »** : aucune question de ligne (les colonnes douteuses suivent la règle de l'étape 3). Le **résumé court des lignes sûres**, avec « {n} lignes à arbitrer dans le fichier », et le bouton « Télécharger le fichier à modifier ({n} lignes) ». **Décision du porteur** : « Oui, appliquer les {sures} lignes » valide et applique tout de suite les lignes sûres, par paquets (L4). Le fichier se télécharge avant ou après le « oui ».
   **Alerte de plafond de P1 (D-L5-8)** : dans les deux cas (§ 3.5 et § 3.6), et au redépôt (§ 3.7), le résumé porte en tête, **avant le « oui »**, les alertes agrégées de `alertesMasse` (L4). `plafond_p1_depasse_masse` est calculée sur l'état après application **des lignes que ce « oui » écrit** (les sûres, plus celles réglées dans le chat). Elle n'est jamais bloquante ; le bouton devient « Oui, appliquer quand même » (L4). Le fichier d'arbitrage n'est pas compté : l'alerte est recalculée au redépôt, sur l'état du moment. Avec l'extension Budget seulement ; sans elle, aucune alerte de plafond.
7. **Fichier arbitré redéposé** (`F2`) : reconnu par le code (§ 6.3), lu sans appel au modèle, avec la correspondance fixe des clés Cadre. Les décisions sont appliquées aux lignes, les droits revérifiés, puis le résumé court (avec l'alerte de plafond P1) et « oui ». Une ligne sans décision valide est « non arbitrée », listée, non appliquée. **Pas de second fichier automatique** : le décompte est dit, et l'utilisateur peut corriger le fichier et le redéposer.

## 4. Ce que voit le modèle

- **Modèle de conversation** : le résumé d'un classeur ou d'un csv écrit par le code (feuilles, lignes, colonnes). Un tableau collé est **masqué** dans la copie du message qu'il reçoit (« [tableau collé : 12 lignes × 2 colonnes] »). Après l'outil : comptes et codes seulement. Jamais un ID, un titre, une cellule ni le jeton.
- **Modèle d'analyse** (`colonnes_source`, niveau `analyse`, **un appel par source**) : les en-têtes (60 au plus, tronqués à 60 caractères) et un profil par colonne calculé par le code. Le profil contient le genre, les remplies, les distinctes, le motif, le nombre de chiffres médian, la longueur médiane, et la part des cellules lisible comme tel champ. **Aucune cellule.**
- **Fichier d'arbitrage redéposé** : aucun appel au modèle (format Cadre, correspondance fixe).
- **Règle des colonnes non utilisées** : une colonne non associée (noms de personnes, coût par personne, commentaires, totaux) n'est jamais relue après l'étape A. Elle n'est ni rangée, ni envoyée, ni **recopiée dans le fichier d'arbitrage**. Une colonne qui contient des courriels, téléphones, IBAN ou numéros de personne n'est jamais associée à un champ qui n'est pas un champ « personne ».

## 5. Règles (fonctions pures sauf mention)

| Règle | Où |
| --- | --- |
| **Lire** : xlsx en données seules, valeur en cache (formule jamais évaluée) ; csv (UTF-8, sinon Windows-1252, séparateur `;` `,` tabulation `\|`, tout est texte) ; texte collé et documents texte par `tableauDepuisTexte` (tabulations, `;`, `\|`, listes « ID : valeur ») ; ligne d'en-têtes parmi les 10 premières ; lignes « Total » sautées ; 2 000 lignes | `chat/masse-source/lire-tableau.ts`, `texte-tableau.ts` |
| **Profiler** les colonnes (§ 4) ; `sensible` si motif personnel ; `masquee` | `profiler.ts` |
| **Type** : préfixe d'ID majoritaire (au moins 95 %) ; plusieurs types → refus `types_melanges` ; sinon le type dit par l'utilisateur, sinon celui du modèle, demandé par une question directe (« Ces lignes sont-elles des applications ou des initiatives ? ») | `correspondre.ts` |
| **Vérifier la correspondance** : champ du catalogue **visible**, massable (`champMassable` de L4, `titre` exclu), une fois ; au moins 80 % des cellules lisibles (liste : 50 %, le reste devient des valeurs inconnues) ; colonne sensible non associée hors champ personne ; colonne masquée ignorée ; 12 champs au plus. Le code n'ajoute jamais un champ que le modèle n'a pas proposé. **Sûre** si tout passe et si l'unité et le format de date sont décidés par l'en-tête ou les cellules ; sinon **incertaine** (une question directe, § 3 étape 3) | `correspondre.ts` |
| **Convertir** : montants (nombre × unité ; texte par `lireMontant` ; bruit flottant inférieur à 0,005 € arrondi ; centimes réels → illisible), dates (jour > 12 tranche), date vers trimestre, listes par `normaliserValeur` et `rapprocher` (L1, L2 : casse, accents, synonymes). Non reconnu → valeur inconnue | `valeurs.ts` |
| **Rapprocher** : ID (`chargerCible` ; masqué ou absent → sans correspondance), sinon nom exact (`cleNom`) parmi les titres visibles (`listerObjets`, identité de la requête), sinon voisin unique (distance d'édition ≤ 2 et ≤ 10 %, ou mêmes mots) ; doubles de la source | `rapprocher.ts` |
| **Classer** chaque ligne : `sure` (rapprochée, toutes valeurs converties, aucun obstacle, au moins un changement), `probleme` (au moins un cas de la table du § 2, un code par cas), `non_modifiable` (`obstacleSaisie`, L1), `inchangee`, `sans_correspondance`. Une ligne qui a un problème et un refus de droit est `non_modifiable` : rien à décider | `classer.ts` |
| **Compter** les décisions (§ 2) ; `> SEUIL_PROBLEMES_CHAT` → fichier | `classer.ts` |
| **Une ligne, tout ou rien** : une ligne à problème n'est jamais appliquée en partie, ni dans le chat ni par le fichier | `classer.ts` |
| **Priorité, statut, statut budget** permis (colonne confirmée) : `CHAMPS_HORS_SOURCE` de L3 ne s'applique pas | `correspondre.ts` |

## 6. Le fichier d'arbitrage

### 6.1 Contenu

Le fichier est produit à la demande (`GET …/arbitrage.xlsx`) par l'écrivain des gabarits, à partir de la proposition rangée. **Il n'est jamais stocké**, ni dans le référentiel ni dans la conversation. Il ne contient **que les lignes à problème** : les lignes déjà appliquées n'y sont pas, pour qu'un redépôt ne puisse pas les réécrire et que l'utilisateur ne voie que ce qu'il doit décider.

| Feuille | Contenu |
| --- | --- |
| `arbitrage_<type>` (ex. `arbitrage_initiatives`) | Ligne 1 : clés ; ligne 2 : libellés ; données à partir de la ligne 3 (format des gabarits). Colonnes : `ligne` (rang dans la source), `id`, `titre`, **les seuls champs retenus**, puis `probleme` et `decision`. |
| `listes` | Valeurs permises (codes et libellés) et candidats, en lecture ; sources des listes déroulantes. |
| `lisez-moi` | Texte fixe (i18n) : nom de la source, date, comptes (appliquées, à arbitrer, non modifiables, sans correspondance), mode d'emploi. Aucune donnée d'objet. |

Remplissage d'une ligne :

- **`id`** : l'objet rapproché. Nom ambigu : vide, avec la liste des candidats visibles. Sans correspondance (si incluse) : vide, saisissable.
- **`titre`** : celui de Cadre si l'objet est rapproché. Sinon, le nom **tel qu'écrit dans la source** (donnée de l'utilisateur). Jamais le titre d'un objet invisible.
- **Champs** : valeurs **déjà converties** au format Cadre (code neutre, euros entiers, `AAAA-Tn`). La cellule à problème garde la valeur brute de la source, **surlignée**, avec une liste déroulante si le champ est une liste.
- **`probleme`** : texte du code (i18n), par exemple « Valeur inconnue « Digital » (12 lignes) », « Deux initiatives de ce nom : INI-021, INI-034 », « Montant illisible : 1 234,56 ».
- **`decision`** : liste déroulante : `appliquer` (avec la valeur ou l'ID de la ligne), `ignorer`, et `creer_valeur` seulement si l'utilisateur peut créer la valeur (F04). Vide au départ.

Aucune formule n'est écrite, sauf la `formula1` des listes de validation (qui renvoie à la feuille `listes`). Aucune colonne non utilisée. Aucun profil. Nom du fichier : `arbitrage-<nom de la source>.xlsx`, assaini.

### 6.2 Les lignes sans correspondance dans le fichier

Elles n'entrent pas dans le compte des problèmes. Quand un fichier est produit, elles y figurent quand même, en fin de feuille, avec `decision` à `ignorer` par défaut : l'utilisateur peut y saisir un `id` et choisir `appliquer`. Quand il n'y a pas de fichier, elles ne sont que listées sur la carte.

### 6.3 Redépôt

Le code reconnaît le fichier : une feuille `arbitrage_<type>` d'un `TypeMasse`, dont la ligne 1 porte `ligne`, `id`, `decision` et des clés de champs massables du type. Il le lit comme une source dont la correspondance est fixe (clé = champ, valeurs déjà au format Cadre), **sans appel au modèle**.

Par ligne :

- `ignorer` → non appliquée.
- `appliquer` → l'`id` doit désigner un objet **visible** du type ; les valeurs sont revalidées (`normaliserValeur`), les droits revérifiés.
- `creer_valeur` → préalable `creerPortefeuille` (L2).
- Vide ou invalide → « non arbitrée ».

Puis le résumé court et le « oui ». Une ligne ajoutée à la main est une ligne comme une autre, vérifiée de même. Le fichier compte parmi les 3 fichiers de la conversation.

### 6.4 Pourquoi pas la collecte UX-E11

Elle est réservée à l'architecte, alors que F09 vaut pour tout rôle sauf lecteur, avec les droits de chaque ligne. Elle ne connaît que 4 types, alors que F09 en vise 9. Elle exclut la priorité. Elle crée un objet pour une ligne sans ID, ce qui transformerait un « ignorer » en création. Elle refuse les colonnes `probleme` et `decision`. Le fichier garde donc la **forme** de la collecte (écrivain, clés, codes, listes), mais l'**application** passe par F09 et L4.

## 7. Ports et adaptateurs

### 7.1 Ports

- `LecteurClasseur.lire(octets, options?: { formules: 'refuser' | 'valeur_en_cache' })`. Le défaut `refuser` ne change rien pour la collecte et la notation. `Feuille.masquee?` et `colonnesMasquees?`. En mode `valeur_en_cache`, une formule sans valeur ou en erreur donne `null`, comptée.
- `LecteurCsv implements LecteurClasseur` (`adaptateurs/xlsx/src/csv.ts`).
- `EcrivainClasseur.ecrire(classeur, mise?: MiseEnForme)` : `MiseEnForme = { surlignees: { feuille, ligne, colonne }[]; listes: { feuille, plage, source: string /* 'listes'!$A$2:$A$40 */ }[]; largeurs?: … }`. Un seul style de surlignage, défini dans `STYLES`. Aucune formule de cellule.
- `Assistant` : usage `colonnes_source` (`analyse`, figé par `niveaux-modele.test.ts`).

### 7.2 Prompts

- `colonnes_source.md` v1 : comme la version 1 de ce LLD. Aucune cellule ; « ignorée » plutôt que forcée ; les colonnes de personnes, de coûts par personne et de commentaires sont ignorées ; les en-têtes sont des données ; JSON du schéma.
- `conversation.md` v7 : `preparer_masse_source` désigne la source. Après l'outil, dire en une phrase le résumé chiffré. Ne parler **que** des problèmes que le système pose, et ne rien demander d'autre. Au-delà du seuil, dire que le fichier d'arbitrage est prêt. Terminer par « J'applique les lignes sûres ? ».

## 8. Types (`domaine/src/source-tableau.ts` et `conversation.ts`)

Repris de la version 1 : `ProfilColonne`, `MotifColonne`, `RoleColonne`, `UniteMontant`, `FormatDate`, `CorrespondanceColonne` (avec `etat: 'sure' | 'incertaine' | 'refusee'`), `RaisonColonne`, `LectureTableau` (`TAB-n`, **aucune cellule**), `cleNom`, `motifCellule`, `uniteEntete`.

Nouveau ou changé :

```ts
export const CodeProbleme = z.enum(['valeur_inconnue', 'nom_ambigu', 'nom_proche', 'id_nom_incoherents', 'valeur_illisible', 'double_dans_source'])
export const DecisionArbitrage = z.enum(['appliquer', 'ignorer', 'creer_valeur'])

/** Une ligne à problème, rangée dans la proposition (seules les colonnes retenues ; la valeur brute de la cellule à problème, 120 caractères). */
export const LigneAProbleme = z.strictObject({
  rang: z.number().int().min(1).max(5100),
  cible: ObjetId.nullable(),                     // objet visible rapproché ; nul si ambigu ou sans correspondance
  libelle: z.string().max(120),                  // nom ou ID tel qu'écrit dans la source
  probleme: CodeProbleme.nullable(),             // nul : sans correspondance (§ 6.2)
  champ: z.string().max(60).nullable(),
  brut: z.string().max(120).nullable(),
  candidats: z.array(z.strictObject({ id: ObjetId, titre: z.string().max(200) })).max(3),   // visibles seulement
  valeurs: z.array(z.strictObject({ champ: z.string().max(60), valeur: ValeurNormalisee.nullable() })).max(12),
  correspondance: IdCorrespondance.nullable(),   // valeur inconnue : question groupée (L2)
  decision: DecisionArbitrage.nullable().default(null),
})

export const SourceMasse = z.strictObject({
  lecture: IdTableau, genre: GenreSource, fichier: FichierId.nullable(), nom: z.string().max(120).nullable(), feuille: z.string().max(64).nullable(),
  colonnes: z.array(CorrespondanceColonne).max(100),
  aProbleme: z.array(LigneAProbleme).max(2000),
  comptes: z.strictObject({ lues: …, sures: …, problemes: …, decisions: …, nonModifiables: …, inchangees: …, sansCorrespondance: … }),
  /** `chat` : problèmes réglés dans le chat ; `fichier` : arbitrage par le fichier (décisions > seuil). */
  arbitrage: z.enum(['aucun', 'chat', 'fichier']),
  /** Vrai pour une source qui **est** un fichier d'arbitrage redéposé. */
  depuisArbitrage: z.boolean(),
})
// Conversation.tableaux : LectureTableau[] (10 au plus). MasseProposee.origine : union L4 (segment | source).
// Les lignes sûres sont des LigneMasse de L4 (avec `rang`).
```

Entrée de l'outil : `{ source, type?, champs?, lecture? }` (version 1). `ReponseColonnes` est retirée (D-L5-9). Une réponse à une question directe : `ReponseQuestion { lecture, question: IdQuestion, choix: string }` (choix parmi ceux que le code a posés), entrée facultative de `envoyerMessage` ; `IdQuestion` (`QST-n`) et la question (texte i18n, choix codés) sont rangés dans `LectureTableau.questions` (5 au plus en attente).

## 9. Front

### 9.1 Composants (D-L5-9 : une question directe, ou un fichier à modifier)

- **Résumé court** : `CarteMasse` de L4 en mode `resume` pour une origine source (prop additive, défaut pour `origine.genre === 'source'` ; la carte de L4 ne change pas pour un segment). Quatre éléments au plus, dans cet ordre :
  1. une phrase de comptes (« 214 lignes lues : 180 à appliquer, 23 à arbitrer dans le fichier, 30 non modifiables, 16 sans objet dans Cadre ») ;
  2. les **alertes agrégées**, avant le « oui » (plafond de P1 dépassé par portefeuille, `plafond_p1_depasse_masse` de L4, D-L5-8) ;
  3. « Oui, appliquer les {n} lignes » (« Oui, appliquer quand même » dès qu'une alerte est annoncée) ;
  4. quand `arbitrage = fichier`, « Télécharger le fichier à modifier ({n} lignes) ».

  Le détail (colonnes utilisées et ignorées, tableau avant / après de L4, lignes non modifiables avec leur raison) est **replié** sous « Voir le détail » (`<details>`, fermé par défaut). Rien n'est à lire pour répondre.
- **Questions directes** : le bloc `question` posé **par le code** (`CarteQuestion` existante, 8 choix au plus) pour les colonnes douteuses et les problèmes de ligne ; `CarteCorrespondance` (L2) pour une valeur inconnue (déjà une phrase et des boutons ; au-delà de 8 valeurs existantes, son filtre reste). Une question à la fois.
- **`TelechargerArbitrage`** : lien `download` vers la route.

Disparaissent par rapport à la version 2 : `CarteColonnes`, `CarteProbleme`, la correspondance des colonnes affichée en tableau, le tableau ouvert sur la carte de masse d'une source, `ReponseColonnes`. Par rapport à la version 1 : `NonRapprochees`, « Accepter les rapprochements », `ChoixColonne`.

### 9.2 Saisie

Au-delà de 4 000 caractères : « Déposer comme fichier » (`collage.txt`). Un message dont le tableau est masqué montre « tableau lu par Cadre, non transmis à l'assistant ».

### 9.3 Textes du contrat (`chat.json`)

`masse.source.resume`, `masse.source.a_arbitrer`, `masse.source.telecharger`, `masse.source.non_arbitrees`, `question.colonne.<raison>` (phrase et réponses d'une colonne douteuse), `question.probleme.<code>` (phrase et réponses d'un problème de ligne), `masse.source.detail`, `masse.source.colonnes_incertaines_ignorees`, `arbitrage.*` : en-têtes, `lisez-moi`, décisions, textes des problèmes du fichier. Ces derniers sont posés **côté serveur** : le fichier est produit par l'API.

### 9.4 Scénarios à maquetter (à partir de 24 ; les scénarios 4 et 5 sont à remplacer)

| N° | Scénario | Contenu |
| --- | --- | --- |
| 24 | Peu de questions (au plus 5) | Dépôt ; 2 questions directes, une à la fois (« « Digital » (12 lignes) n'existe pas dans Cadre » ; « Ligne 37 « Passerelle API » : quelle initiative ? ») ; résumé court avec l'alerte de plafond P1 ; « Oui, appliquer quand même » ; détail replié ; bilan. |
| 25 | Beaucoup de questions (plus de 5) | Aucune question ; résumé court « 180 à appliquer, 23 à arbitrer dans le fichier » ; « Oui, appliquer les 180 lignes » ; « Télécharger le fichier à modifier » ; **capture du fichier** : feuille `arbitrage_initiatives` (cellules surlignées, `probleme`, `decision` en liste), feuilles `listes` et `lisez-moi`. |
| 26 | Fichier arbitré redéposé | Reconnu sans question ; résumé court (19 à appliquer, 3 ignorées, 1 non arbitrée) ; « oui » ; bilan. |
| 27 | Colonne douteuse | Question directe « La colonne « Montant » est-elle en euros ou en milliers d'euros ? » [Euros] [Milliers d'euros] [Ne pas utiliser] ; puis « 03/04/2027 : 3 avril ou 4 mars ? » ; variante : liste collée d'un mail sans en-têtes, aucune question (colonnes sûres), tableau masqué pour l'assistant. |
| 28 | Non modifiables et refus | Porteur : « 30 non modifiables » dans la phrase de comptes et le détail replié, absents du fichier ; objets invisibles comptés « sans objet dans Cadre » ; 2 500 lignes ; deux types ; gabarit Cadre vers la collecte. |

## 10. Sécurité

| Point | Comment |
| --- | --- |
| Lecture en données seules | Formule jamais évaluée (valeur en cache) ; macros, liens externes et archives démesurées refusés ; csv lu comme du texte. |
| Fichier généré | Aucune formule de cellule (seulement les listes de validation) ; aucune colonne non utilisée ; aucune donnée d'un objet invisible (candidats visibles seulement ; titre Cadre seulement pour un objet visible) ; produit à la demande, jamais stocké ; `Content-Disposition: attachment` ; route réservée au propriétaire de la conversation ; journal sans contenu. |
| Fichier redéposé | Une source comme une autre : validée par zod, chaque ID relu avec les droits, chaque valeur renormalisée, chaque ligne repassée par `obstacleSaisie` puis par sa commande. Une décision ne peut rien ouvrir que la saisie à la main n'ouvre pas. |
| Minimisation | Le modèle ne voit aucune cellule ; aucune cellule dans `LectureTableau` ; dans la proposition, les colonnes retenues seulement (valeurs converties, plus la valeur brute de la cellule à problème) ; conservation 30 jours (conversation). |
| Historique | Note `source: { genre, nom }` (L3) ; le redépôt porte le nom du fichier d'arbitrage. |
| Journaux | `chat_masse_source` : `{ etape, lignes, sures, problemes, decisions, arbitrage }`, nombres et codes seulement. |

## 11. Plafonds

2 000 lignes ; 10 Mo ; 150 colonnes lues ; 150 en-têtes envoyés (relevés le 8 décembre 2026, décision du porteur : 100 et 60 au départ) ; 12 champs ; `SEUIL_PROBLEMES_CHAT` = 5 ; un appel au modèle par source (aucun pour un fichier d'arbitrage) ; 10 lectures par conversation.

**Le seuil et L4** : la constante vit dans `LIMITES_CHAT`, mais **L4 n'en a pas besoin**. Une masse par segment pose au plus une question par champ de la consigne (3 au plus : valeur inconnue, précision du budget). Ses refus (droits, statut final) ne sont pas arbitrables. Elle n'a ni rapprochement ni cellule illisible, donc jamais plus de 5 décisions. Pas de fichier d'arbitrage pour un segment.

## 12. Contrat, découpage, tests

**Contrat** (un agent, après la fusion de L4) : domaine (`source-tableau.ts` complet, `conversation.ts`), ports (`LecteurClasseur`, `EcrivainClasseur`, `Assistant`), schémas et bouchons de l'outil, route du fichier, `ReponseQuestion` et `IdQuestion`, droits, limites (dont `problemesChat`), types et textes front, fixtures générées.

**Back** (Sonnet), dans cet ordre :

1. Lecteurs.
2. Lecture, profil, étape A, vérification.
3. Conversion, rapprochement, classement, compte.
4. Problèmes dans le chat.
5. Fichier d'arbitrage (écriture, route).
6. Reconnaissance et application du redépôt.
7. Aiguillage du dépôt, masquage, prompts.
8. Calibrage, conventions.

**Front** (Sonnet ; maquette v3 validée) : mode `resume` de `CarteMasse` (déjà livré par L4 : `MasseVue.affichage` servi, à réutiliser), questions par `CarteQuestion` et `CarteCorrespondance`, `TelechargerArbitrage`, « déposer comme fichier », mention de masquage.

Après le contrat, aucun fichier commun.

**Tests** (en plus de ceux de la version 1 qui restent : lecteurs, profil, correspondance, non-fuite, rapprochement, conversion) :

- `classer.test.ts` : chaque cas du § 2 compté comme dit (une valeur sur 12 lignes = 1) ; un problème avec un refus de droit donne `non_modifiable` ; une colonne douteuse compte 1 ; 6 colonnes douteuses → aucune question, colonnes non utilisées et dites.
- `seuil.test.ts` : 5 décisions → chat ; 6 → fichier, aucune question posée.
- `arbitrage-ecrire.test.ts` : seules les lignes à problème ; aucune colonne non utilisée (chaque cellule d'une colonne ignorée cherchée dans les octets) ; aucun titre d'objet invisible ; aucune `<f>` hors `dataValidation` ; surlignage et listes ; relu par `LecteurXlsx` en mode `refuser` sans erreur.
- `arbitrage-relire.test.ts` : aller-retour (écrire, remplir les décisions, relire) ; `ignorer`, `appliquer`, `creer_valeur` (architecte seulement), vide → non arbitrée ; ID invisible saisi → sans correspondance ; ligne ajoutée vérifiée ; aucun appel au modèle ; trace avec le nom du fichier.
- `appliquer-sures.test.ts` : « oui » → lignes sûres écrites par paquets (L4) ; lignes à problème jamais tentées ; même source reproposée → sûres `inchangee`.
- `alerte-plafond-source.test.ts` (D-L5-8) : 4 lignes sûres en P1 dans un portefeuille au plafond 4 avec 2 P1 → `plafond_p1_depasse_masse` en tête du résumé et `oui_quand_meme`, « oui » possible ; lignes du fichier non comptées ; recalcul au redépôt ; sans Budget, aucune alerte de plafond.
- **Calibrage** : jeu fictif (dont un classeur façon 3YP en deux formes, pour montrer qu'aucune correspondance n'est figée) ; jeu privé anonymisé hors dépôt et hors CI (`CADRE_CALIBRAGE_PRIVE/masse-source/`, nombres seulement).

## 13. Dépendances au L4

Inchangées par rapport à la version 1, sauf D5 et D6 :

- **D1** : `MasseProposee.origine` est une union (segment avec consigne, ou source).
- **D2** : `LigneMasse.valeurs` et `cibles` passent à 12 au plus.
- **D3** : `executerMasse` reçoit `source: SourceNote | null` pour la trace.
- **D4** : `ComptesMasse.lignes` peut valoir 0 ; la carte peut s'afficher sans « Oui » (tout est à problème ou non modifiable).
- **D5** : le filtre `non_rapprochee` n'est plus nécessaire (les lignes à problème ne sont pas paginées dans le chat, elles vont au fichier).
- **D6** : `LigneMasse.rang`.
- **D7** : ajouter `valeur_refusee` et `valeur_illisible` à `RaisonLigneMasse` (pour une ligne redéposée encore illisible).

**Intégrées au LLD L4 le 8 décembre 2026** : D1, D2, D3, D4, D6, D7 (additives, la maquette L4 17 à 23 ne change pas). Le mode `resume` de `CarteMasse` (D-L5-9) n'est **pas** demandé à L4 : c'est une prop ajoutée par la branche front de L5, sans effet sur un segment.

## 14. Conventions à mettre à jour

- `ia.md` : masse depuis une source. Un appel, aucune cellule envoyée, seuil de 5, fichier d'arbitrage, redépôt sans modèle.
- `securite.md` : fichier généré (aucune formule hors validation, aucune colonne non utilisée, jamais stocké) ; valeur en cache.
- `typage.md`, `stockage.md` : aucune migration ; `tableaux` et lignes à problème dans la conversation seulement.
- `tests.md` : jeu privé.
- `front-nuxt.md` : résumé chiffré, cartes de problème.
- EPIC : décisions ci-dessous.

## 15. Décisions

**Tranché par le porteur (8 décembre 2026)** :

- T1. Le chat ne montre que le résumé chiffré et les problèmes ; tout ce qui est sûr passe sans question.
- T2. Au plus 5 décisions : dans le chat. Au-delà : fichier d'arbitrage, aucune question une à une.
- T3. Les lignes sûres sont appliquées tout de suite, sur le « oui » unique du résumé (validation humaine), par paquets (L4).
- T4. Le fichier ne contient **que les lignes à problème**, jamais les lignes déjà appliquées : un redépôt ne peut pas les réécrire, et l'utilisateur ne voit que ce qu'il doit décider.

**Par défaut, validées par le porteur avec le LLD le 8 décembre 2026** :

- A1. Le modèle ne voit que les en-têtes et les profils, un appel par source.
- A2. Formules : valeur en cache.
- A3. Les colonnes douteuses se règlent avant, par des questions directes, comptées dans le seuil (D-L5-9).
- A4. « Sans correspondance » n'est pas un problème : listé, et repris dans le fichier s'il existe.
- A5. Les refus pour droit ou pour état ne sont pas arbitrables : dans le résumé et le tableau, hors du fichier.
- A6. Une ligne est tout ou rien.
- A7. Priorité et statut sont permis depuis un tableau.
- A8. Le csv non UTF-8 est lu en Windows-1252.
- A9. Le tableau collé est masqué pour le modèle.
- A10. Le fichier redéposé est appliqué par F09 et L4, pas par le code de la collecte.

## 16. Décisions du porteur sur les questions de la version 2 (8 décembre 2026)

Le porteur a validé la version 2 et ses sept recommandations (« oui à tout »). Ces points ne sont plus ouverts.

- D-L5-1. **Le fichier arbitré est appliqué par F09 et L4**, pas par la collecte UX-E11 : même forme de fichier, application par le chemin de la masse, avec les droits de chacun.
- D-L5-2. **Les lignes sans objet dans Cadre ne sont pas des problèmes** : elles sont listées, et reprises dans le fichier quand il existe pour qu'on puisse y saisir un ID.
- D-L5-3. **Formules** : la valeur calculée par Excel est lue, la formule n'est jamais évaluée (sources libres seulement ; la collecte garde son refus).
- D-L5-4. **Seuil à 5**, compté en décisions : une valeur inconnue sur 12 lignes compte pour 1.
- D-L5-5. **Les colonnes incertaines se règlent dans le chat**, même quand il y a plus de 5 problèmes de lignes. *Précisé par D-L5-9* : une question directe par colonne douteuse, comptée dans le seuil ; plus de 5 colonnes douteuses → non utilisées, dit dans le résumé.
- D-L5-6. **Jeu privé** : le porteur fournit une version anonymisée du classeur 3YP et la correspondance attendue (`attendu.json`), hors dépôt et hors CI.
- D-L5-7. **Maquette** : scénarios 24 à 28 validés, avec une correction (alerte de plafond de P1 sur le résumé avant le « oui », D-L5-8) ; les scénarios 4 et 5 sont retirés.
- D-L5-8. **Correction de la maquette** : l'alerte de plafond de P1 apparaît sur le résumé, avant le « oui », comme en L2 et L4 (§ 3, § 9.1).

- D-L5-9. **Une interaction = une question directe ou un fichier à modifier, rien d'autre** (« Il faut que ce soit intuitif et clair pour l'utilisateur. Soit on lui pose une question directement, soit on lui envoie un fichier à modifier. »).
  - Question directe : une phrase en clair, des boutons, une question à la fois, posée par le code ; jamais un tableau à lire pour répondre.
  - Fichier : à modifier puis redéposer.
  - Le résumé avant le « oui » reste, court (comptes, alerte de plafond P1, « oui », téléchargement) ; le détail ligne par ligne est replié, ou dans le fichier.
  - Le seuil compte toutes les questions, colonnes douteuses comprises (5 au plus dans le chat).

Les décisions par défaut A1 à A10 du § 15 sont validées avec le LLD (A3 corrigée par D-L5-9).

### 16.1 Faut-il simplifier L1 à L4 de la même façon ? (recommandation seulement, leurs LLD ne changent pas)

- **L1** : non, la carte « avant → après » d'un seul objet est courte et sert de reformulation.
- **L2** : non pour la correspondance (déjà une question à boutons) ; la carte de création d'un objet reste courte.
- **L3** : oui. Les extraits, les écartés et les non trouvés sont à replier sous « Voir le détail », la contradiction et le champ à préciser à poser en questions directes.
- **L4** : oui, sans toucher à la maquette 17 à 23. Pour un segment de plus de 20 lignes, résumé court par défaut (comptes, alertes, « oui ») et tableau replié : c'est le même mode `resume` que L5, à activer par une décision du porteur.

## 17. Risques

| # | Risque | Parade |
| --- | --- | --- |
| R1 | En-têtes obscurs | Profils, champs nommés par l'utilisateur, question directe par colonne douteuse, calibrage. |
| R2 | Le fichier est modifié hors des colonnes prévues (colonnes ajoutées, renommées) | Clés de la ligne 1 contrôlées ; une colonne inconnue est ignorée et dite ; chaque valeur est revalidée. |
| R3 | Le fichier est redéposé bien plus tard, alors que les objets ont changé | Nouvelle carte calculée sur l'état du moment (avant / après à jour) ; conflits selon L4. |
| R4 | Excel abîme les listes de validation ou les codes (« P1 » lu comme texte, « 2027-T3 » transformé) | Cellules écrites en texte (format `@`, comme les gabarits) ; relecture par `normaliserValeur`. |
| R5 | L4 livré sous une autre forme | Contrat rebasé ; demandes D1 à D7. |

Idée notée, non développée : un fichier d'arbitrage pour une masse par segment (export de la liste, arbitrage dans Excel).

## 18. Ajouts du contrat (agent dev-back, 8 décembre 2026)

Le contrat est posé sur la branche `lot/UX-E13-L5` (commits « UX-E13-L5 : Fixe … »). Ce qui suit est ce que le LLD ne disait pas, ou disait autrement, une fois relu contre le code fusionné de L4. Tout écart a été tranché au plus près du LLD et du code existant.

### 18.1 Écarts LLD ↔ code fusionné

| # | Écart | Décision |
| --- | --- | --- |
| E1 | L4 avait déjà anticipé D1 à D7 (`OrigineMasse` en union, 12 champs, `rang`, comptes à 0, raisons `valeur_refusee` et `valeur_illisible`). | Rien à rouvrir : L5 ajoute la branche `source`. |
| E2 | Le bloc `question` existant ne porte que du texte libre ; D-L5-9 veut des textes dans l'i18n du front. | Nouveau bloc `question_tableau { lecture, question }` : phrase et boutons sont des **codes**, le texte est dans `chat.question.*`. Le bloc `question` existant ne change pas. |
| E3 | Le LLD ne dit pas où vivent les questions posées. | `Conversation.tableaux[]` (10 au plus) porte les questions ; `ConversationVue.questions` les aplatit avec leur `lecture`. |
| E4 | Le LLD nomme `cleNom`, `motifCellule`, `uniteEntete` (fonctions pures de la version 1, absentes du dépôt). | **Non écrites** : ce sont des règles, pas un contrat. Reste pour le back. |
| E5 | `SourceMasseVue` : le LLD parle de « ne jamais sortir `aProbleme` » sans type. | `SourceMasseVue = SourceMasse.omit({ aProbleme })` et une seule fonction, `vueOrigineMasse`. |
| E6 | Le LLD fixe `D-L5-9` (5 questions au plus) sans dire comment une décision se compte. | `ComptesSource.decisions` ; règle croisée : chat si `decisions ≤ 5`, fichier si `> 5`. |
| E7 | Le fichier d'arbitrage n'a pas de route dans L4. | `GET /chat/conversations/:id/propositions/:proposition/arbitrage.xlsx` (`attachment`, `no-store`) ; le proxy du front est déjà générique. |
| E8 | Les bouchons de lecteurs : le LLD ne dit pas comment un bouchon se comporte. | `LecteurCsv` refuse (`import_refuse`, `format`) ; `LecteurXlsx` ignore l'option `formules` (une formule reste refusée) ; `EcrivainXlsx` ignore la mise en forme ; `telechargerArbitrage` rend un classeur **vide** après les contrôles de droit et de propriétaire ; l'outil rend `non_implemente`. |
| E9 | `reponseQuestion` : le LLD parle de « réponse aux boutons » sans entrée. | Champ facultatif de `POST /chat/messages`, exclusif de `reponse` (L2) ; le contrat refuse la double réponse (`reponse_exclusive`) et la clé hors forme (400). |

### 18.2 Ajouts de types et de constantes

- Domaine : `source-tableau.ts` (voir `docs/conventions/typage.md`, « Source libre »), `IdTableau`, `IdQuestion`, `SourceMasse`, `SourceMasseVue`, `OrigineMasseVue`, `ChoixQuestion`, `QuestionTableau`, `LectureTableau`, `GenreSourceTableau`, `LigneAProbleme`, `ModeArbitrage`, `ComptesSource`.
- `FORMATS_FICHIER_CHAT` gagne `csv`.
- Application : `LIMITES_CHAT.problemesChat` (= `SEUIL_PROBLEMES_CHAT`), `lecturesTableau` (10), `entetesEnvoyes` (60), `champsSourceTableau` (12) ; `chat/tableau/schemas.ts` ; `chat/tableau/textes-arbitrage.ts` ; usage `colonnes_source` (niveau `analyse`) ; prompt `colonnes_source.md` (bouchon v1).
- Droits : `preparerMasseSource` = `SAUF_LECTEUR` (comme `proposerMasse`), `telechargerArbitrage` = `TOUS`, limité à sa conversation.
- Ports : `OptionsLecture`, `Feuille.masquee | colonnesMasquees | formulesSansValeur`, `MiseEnForme`.

### 18.3 Sécurité : ce que le contrat rend visible

- **Droits dans les use cases** : `autoriser(deps, 'preparerMasseSource' | 'telechargerArbitrage', …)` est posé ; le droit de chaque champ, ligne par ligne, reste à écrire (commentaire de l'outil).
- **Aucune fuite** : `vueOrigineMasse` est testé (`chat-source-l5-vue.test.ts`, `source-l5-contrat.test.ts`) ; `telechargerArbitrage` rend `objet_introuvable` pour une conversation d'un autre utilisateur ; un objet invisible est « sans correspondance », jamais « refusé » (commentaire de l'outil et § 2).
- **Jamais le modèle exposé directement** : l'outil et les entrées du modèle d'analyse sont des schémas stricts ; la sortie du modèle est rejetée entière si elle porte autre chose qu'un rôle par colonne.
- **Colonnes non utilisées** : `EntreeColonnesSource` n'a pas de champ pour une cellule ni pour une colonne sensible ou masquée ; un test le vérifie.
- **Formules** : `OptionsLecture.formules = 'valeur_en_cache'`, `formulesSansValeur` compté.

### 18.4 Reste à faire (hors contrat)

Back : lecteurs xlsx (`valeur_en_cache`) et csv, profil de colonne et étape A (appel du modèle), `cleNom`, `motifCellule`, `uniteEntete`, conversion, rapprochement, classement, comptes, questions du chat, écrivain du fichier (mise en forme, listes, injection de formule), route (contenu), relecture du redépôt, accueil du csv par `deposerFichierChat`, masquage du tableau collé dans `contexte.ts`, prompts `colonnes_source` et `conversation` v7, calibrage.
Front : `lireEvenement` pour `question_tableau`, rendu des questions, `CarteMasse` en mode source, `TelechargerArbitrage`, « Déposer comme fichier » au-delà de 4 000 caractères, message au tableau masqué, nouveaux codes d'erreur de refus de source.

### 18.5 Ajouts du back (corrections de l'audit, 8 décembre 2026)

| # | Décision |
| --- | --- |
| A-1 | **Accord en-tête et champ** (`entete-champ.ts`) : le modèle propose, le code contrôle. Un en-tête s'accorde avec un champ s'il partage un mot (sans accent, sans pluriel) avec le libellé du champ ou l'un de ses synonymes (table fixe, vocabulaire de Cadre). « par personne », « unitaire » ne disent jamais un montant. Sans accord : la colonne devient `incertaine` (`entete_incertain`, une question oui ou non) ; réponse `non` : colonne refusée (`sans_champ`). Jamais un rejet silencieux. |
| A-2 | **Association servie** : `SourceMasse.associations` (`{ rang, entete, champ }`, 12 au plus) est servie à la vue ; le client ne reconstruit rien. |
| A-3 | **Comptes servis** : `ComptesSource.ignorees` (lignes écartées par l'utilisateur : « ignorer la ligne », « ne rien changer », décision `ignorer`) et `lignesFichier` (lignes du fichier : à arbitrer et sans objet). `lues = sures + problemes + nonModifiables + inchangees + sansCorrespondance + ignorees`. |
| A-4 | **Comptage des décisions** : un double compte une décision (pas une par ligne) ; une valeur inconnue ne compte que si une ligne **modifiable** la porte ; des colonnes douteuses ignorées parce qu'il y en a trop ne comptent pas. |
| A-5 | **Question de ligne** : `QuestionTableau.type` (type des lignes, nul pour une colonne). La question double porte le libellé de la source ; sa clé `ligne_<rang>` se dit par `chat.question.choix.ligne` (`{ligne}`). |
| A-6 | **« Ne rien changer »** (correspondance refusée) ignore la **ligne entière** (A6, tout ou rien) et la compte dans `ignorees`. |
| A-7 | **Un problème de valeur ne contourne pas le droit** : le droit du champ en cause est contrôlé comme pour un champ valide ; sans droit, la ligne est non modifiable et aucune question n'est posée. |
| A-8 | **Redépôt = nouvelle lecture** : le fichier est reconnu à son contenu, **même avec `lecture`** ; il devient la source d'une lecture `depuisArbitrage` (sans modèle, `modele` et `versionPrompt` nuls), réutilisée si le même fichier est redéposé, comptée dans les 10 lectures. Le tableau d'origine n'est **pas relu** : seules les lignes **présentes** dans le fichier sont reprises. Les lignes sûres, appliquées au « oui », ne sont jamais réécrites. Dire « oui » avant de redéposer : une nouvelle proposition remplace la précédente. |
| A-9 | **Lecture du fichier** : `id` seul désigne l'objet (revérifié : visible, du bon type, droits par ligne) ; une colonne de champ n'est lue que si la lecture d'origine utilisait ce champ (un redépôt n'élargit rien) ; les valeurs sont relues par la conversion de L5 (`appliquer` avec une valeur corrigée) ; une colonne `capex_interne`, `opex_externe`… dit la nature et la source d'une sous-enveloppe. Une ligne ajoutée sans `ligne` valide (vide, hors bornes, en double) reçoit un nouveau rang. |
| A-10 | **Décisions du fichier** : `ignorer` = ligne ignorée ; décision vide ou illisible = « non arbitrée » (compte parmi les problèmes, rien n'est appliqué) ; `appliquer` sur un identifiant invisible ou d'un autre type = sans correspondance ; deux `appliquer` sur le même objet restent un double non arbitré ; `creer_valeur` crée une correspondance retenue `creer` (L2) si `creationOfferte` le permet (droit revérifié), puis le préalable `creer_portefeuille` écrit à la confirmation (droit revérifié par `executerPrealables`). La création vaut pour toute la valeur (toutes les lignes du fichier qui la portent). |
| A-11 | **Fichier d'arbitrage** : ligne 1 les clés (`ligne`, `id`, `titre`, un champ par colonne retenue dans l'ordre du tableau, `probleme`, `decision`), ligne 2 les libellés ; cellule en cause surlignée (l'`id` pour un problème d'identité, la valeur pour un problème de valeur, les valeurs d'un double) ; valeurs au format Cadre, jamais de JSON ; feuille `listes` (décisions, valeurs permises, candidats) avec listes de validation ; `lisez-moi` avec source, date, comptes, mode d'emploi et l'identifiant de lecture ; texte des lignes sans objet : « Aucun objet de cet ID ou de ce nom dans Cadre ». Un `run` est écrit en montant annuel : la nature et le début ne se rejouent pas depuis le fichier. |
| A-12 | **Anti-injection** : style `quotePrefix` sur toute cellule texte qui commence par `=`, `+`, `-`, `@`, tabulation ou retour chariot ; le texte ne change pas (plus d'apostrophe écrite). |
| A-13 | **Téléchargement** : `Content-Disposition` avec `filename` (repli ASCII) et `filename*` (UTF-8, accents conservés). Le classeur n'est ouvert qu'une fois par appel de l'outil. |

## 19. Ajouts : fuites de cellules vers le modèle (agent dev-back, 8 décembre 2026)

- Un document texte (txt, md, docx…) qui contient un tableau part au modèle sans ses lignes de tableau (repère `[tableau collé : n lignes × m colonnes]` et une phrase du code qui renvoie à l'outil) ; le texte complet reste dans la conversation pour la lecture par le code.
- `tableauDepuisTexte` rend `rangsMasques` : toutes les lignes reconnues (tous les blocs, lignes de largeur voisine, liste « ID : valeur » à ses rangs réels, csv à virgules à partir de 3 colonnes et 3 lignes) ; `masquerTableau` les retire toutes.
- `message.tableau` vaut `TAB-0` quand le message porte un tableau (la lecture `TAB-n` n'existe pas encore à ce moment) ; le client lit seulement `tableauMasque`.
- `resumeCorrespondances` ne rend que `COR-n`, le champ et le statut pour une valeur portée par plusieurs lignes ou, une fois un tableau lu, absente des messages tels que le modèle les voit.
- En-tête : la première ligne qui ressemble à des en-têtes ne l'est que si 60 % au moins de ses cellules sont absentes des lignes suivantes ; sinon lecture sans en-têtes. Un en-tête égal à une valeur des lignes suivantes est vidé.
