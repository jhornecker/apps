# UX-E13-L2 — LLD : valeurs sans correspondance, créer par consigne avec les mêmes règles (F04, F05)

> **Changements de contrat (à lire d'abord, à faire en séquence dans le commit de contrat, § 12)**
>
> - **Schémas de stockage de la conversation** (`domaine/src/conversation.ts`) : `Conversation` gagne `correspondances` (vide par défaut) ; `BlocChat` gagne le bloc `correspondance` ; `PropositionBase` gagne `creation` (nulle par défaut) et `prealables` (vide par défaut) ; `BilanEtape.commande` accepte aussi `creerPortefeuille` ; la règle croisée de `Proposition` gagne « une création porte au moins un objet, ni collecte ni modification ». Une conversation écrite avant se relit sans changement (défauts).
> - **Catalogue de saisie** (`domaine/src/catalogue-saisie.ts`) : ajouts **additifs** (aucun champ existant ne change) : `FamilleListe`, `familleListe`, `COMMANDE_CREATION_PARAMETRE`, `COMPLEMENTS_CREATION`, `codeDepuisLibelle`.
> - **Liste blanche de création** (`application/src/chat/creation.ts`) : le schéma `initiative` gagne `portefeuille` et `origine` (que `creerInitiative` accepte déjà).
> - **API** : `POST /chat/messages` accepte `reponse` (réponse à une question de correspondance) ; le flux SSE gagne l'événement `correspondance` ; `SortieConversation` gagne `correspondances` ; `SortieProposition` gagne `creation` et `prealables`. **Aucune route nouvelle** : les confirmations restent `confirmerProposition` et `confirmerModification`.
> - **Port `Assistant`, ports du référentiel, matrice des droits** : **aucun changement**. Aucun nouvel usage, aucun nouveau niveau : la conversation reste `conversation` (`orchestration`), prompt en **version 4**.
> - **Pas d'ADR** (décision du porteur) : les décisions sont dans l'EPIC, les features et ce LLD.

Prérequis : branche `lot/UX-E13-L2`, tirée de `epic/UX-E13-…` à jour (L1 fusionné le 8 décembre 2026 : catalogue, `proposer_modification`, `normaliserValeur`, `ModificationProposee`, « oui » tapé, `tracerSaisie`).

## 1. Objectif

Enlever les impasses de L1 et aligner la création sur la modification : une valeur que Cadre ne connaît pas n'est ni devinée ni ignorée, **le code** pose la question (créer la valeur paramétrée ou en choisir une existante ; pour une liste fixe, la plus proche), retient le choix de l'utilisateur et l'applique (F04). Créer un objet par une phrase suit **les mêmes règles** que le modifier : contexte de la page comme défaut, valeurs traduites par le code, correspondance des valeurs inconnues, carte « champ → valeur » avec alertes de l'écran, reformulation, « oui », trace « via l'assistant », sans formulaire (F05).

Features : [F04](UX-E13-F04-valeurs-sans-correspondance.md), [F05](UX-E13-F05-creer-par-consigne-memes-regles.md). Maquette validée : `docs/maquettes/assistant-saisie/index.html`, **scénario 5** (valeur inconnue, présenté en masse) ; la maquette n'a **pas de scénario de création** : la carte de création reprend la carte de modification des scénarios 1 à 3 (§ 9.2, A1).

### 1.1 Ce que le lot ne couvre pas

| Hors L2 | Pourquoi / où |
| --- | --- |
| Questions **regroupées par valeur** sur plusieurs lignes (« "Digital" : 12 lignes »), tableau avant / après de masse, lignes refusées | F08, F09 (L4, L5). Le schéma porte déjà `occurrences` (1 en L2) et la réponse est rangée par valeur dans la conversation, prête à s'appliquer à toutes les lignes. |
| Deux valeurs inconnues proches (« Digital », « Digitale ») signalées ensemble | Masse seulement (L4, L5). En L2, une question à la fois, une valeur par question. |
| Créer une **origine** | Aucune commande n'existe ; décision par défaut (§ 15, A2, question 6 de l'EPIC) : seul le choix d'une origine existante est offert. |
| Créer en masse (« crée ces 20 applications ») | F09 (question 2 de F05). La création garde son plafond de 10 objets par proposition. |
| Compléments de création autres que la priorité et le démarrage d'une initiative | `COMPLEMENTS_CREATION` est la liste ; l'étendre est une ligne de données plus ses tests (A4). |
| Supprimer un objet, ajouter ou supprimer un lot | Inchangé depuis L1 (A4 du LLD L1). |
| Sources (texte collé, document), Qualification → Valeur | L3. |
| Droits de lecture sur le modèle de données | Toujours `VisibiliteModele` (L1) ; la création la consulte aussi (§ 4). |

## 2. Couches touchées

Chemins relatifs à `cadre-archi-entreprise/packages/`. **C** = commit de contrat ; **B** = dev-back ; **F** = dev-front.

### 2.1 Domaine (`domaine/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `catalogue-saisie.ts` | modifié | C | `FamilleListe`, `familleListe`, `COMMANDE_CREATION_PARAMETRE`, `COMMANDES_PREALABLES`, `CommandePrealable`, `COMPLEMENTS_CREATION`, `codeDepuisLibelle` (§ 3.1) |
| `conversation.ts` | modifié | C | `IdCorrespondance`, `ChoixCorrespondance`, `CorrespondanceValeur`, bloc `correspondance`, `Conversation.correspondances`, `PrealableSaisie`, `PropositionBase.prealables`, `LienAffiche`, `ObjetCree`, `CreationProposee`, `PropositionBase.creation`, `BilanEtape.commande` élargi, règle croisée (§ 3.2) |
| `index.ts` | vérifié | C | exports (le module est déjà exporté) |

### 2.2 Application (`application/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `chat/correspondance.ts` | créé | C (schémas, signatures, bouchons), B (corps) | `ReponseCorrespondance`, `rapprocher`, `resoudreValeur`, `nouvelleCorrespondance`, `reponseTapee`, `retenirReponse`, `resumeCorrespondances` (§ 4) |
| `chat/modification/normaliser.ts` | modifié | B | `choisir` : rapprochement d'écriture voisine (casse, accents, espaces, pluriel) sans question (RG-COR-07) ; `plusProche` (inclusion de mots, puis distance) ; `RefusValeur.valeur_inconnue` gagne `famille` |
| `chat/outils-modification.ts` | modifié | B | une valeur inconnue d'une liste ouvre une **correspondance** (bloc, arrêt du tour) au lieu de rendre l'erreur au modèle ; correspondances retenues appliquées ; préalable `creer_portefeuille` |
| `chat/creation/normaliser-creation.ts` | créé | B | normalisation des champs de création par les mêmes règles (§ 4, RG-CRE-06) |
| `chat/creation/defauts-contexte.ts` | créé | B | `defautsContexte` (RG-CRE-02), pure |
| `chat/creation/carte-creation.ts` | créé | B | `objetsCrees` : lignes, liens, alertes, infos de la carte de création (RG-CRE-03, 05) |
| `chat/creation/complements.ts` | créé | B | séparation des compléments (`COMPLEMENTS_CREATION`), garde sur l'objet simulé, exécution après la création |
| `chat/creation.ts` | modifié | C (schéma `initiative`), B | `portefeuille`, `origine` au schéma `initiative` ; `verifierProposition` : titre en double parmi les objets **visibles** seulement ; titres des liens lus avec la visibilité |
| `chat/outils-creation.ts` | modifié | B | `construireProposition` : défauts du contexte, normalisation, correspondances, compléments, carte (`creation`), plus de `synthese` pour une création nouvelle ; description de `proposer_creation` |
| `chat/modification/alertes.ts` | modifié | B | extraction de `alertePlafondP1(deps, initiativeApres)` partagée par la modification et la création |
| `chat/contexte.ts` | modifié | B | résumé des correspondances de la conversation dans le bloc `contexte` |
| `chat/limites.ts` | modifié | C | `correspondancesConversation: 50`, `valeursExistantes: 100` |
| `commandes/chat.ts` | modifié | C (entrée, événement, ressources), B | `envoyerMessage` accepte `reponse` ; réponse tapée reconnue par le code ; événement `correspondance` |
| `commandes/chat-proposition.ts` | modifié | C (signatures), B | préalables avant les commandes (création et modification) ; compléments après la création ; bilan de création ; `modifierProposition` refuse une création nouvelle (`creation_non_modifiable`) |
| `chat/modification/cas-saisie.ts` | modifié | C | `CasPrealables = { creerPortefeuille }` |
| `requetes/chat.ts` | modifié | C | `PropositionVue.creation`, `.prealables`, `modifiable` ; `ConversationVue.correspondances` ; `vueProposition` |
| `composition.ts` | modifié | C (câblage, bouchons), B | `casPrealables` ; ressources de `envoyerMessage` |
| `index.ts` | modifié | C | exports |

### 2.3 Adaptateurs

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `adaptateurs/assistant/prompts/fr/conversation.md` | modifié | B | version 4 (§ 7.1) |

Aucun autre adaptateur : les conversations sont rangées par l'adaptateur existant, qui valide par le schéma `Conversation` (défauts).

### 2.4 API (`api/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `chat.ts` | modifié | C | `EntreeMessage.reponse` ; `SortieConversation.correspondances` ; `SortieProposition` suit `PropositionBase` (`creation` sans `complements`, `prealables`) ; `formaterEvenement` laisse passer `correspondance` |

### 2.5 Front (`front/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `utils/chat.ts` | modifié | C (types), F (`lireEvenement`) | `BlocCorrespondance`, `CorrespondanceVueApi`, `ChoixCorrespondanceApi`, `ReponseCorrespondanceApi`, `PrealableApi`, `ObjetCreeApi`, `CreationVueApi`, `PropositionVueApi.creation`, `.prealables`, `ConversationVueApi.correspondances`, `BilanEtapeApi.commande`, `EvenementFlux.correspondance` |
| `locales/fr/chat.json` | modifié | C | textes du § 9 |
| `tests/socle/saisie-l2-fixtures.ts` | créé | C (généré) | données des tests front, générées par `application/tests/chat-saisie-l2-fixtures.test.ts` |
| `components/chat/CarteCorrespondance.vue` | créé | F | la question de correspondance (§ 9.1) |
| `components/chat/ChoixFiltrables.vue` | créé | F | liste de choix cliquables, filtrable au-delà de 8 (F04, cas limite) |
| `components/chat/CarteCreation.vue` | créé | F | carte de création (§ 9.2) |
| `components/chat/PiedSaisie.vue` | créé | F | alertes, informations, préalables, bilan, « Oui » / « Corriger » : commun à `CarteModification` et `CarteCreation` |
| `components/chat/CarteModification.vue` | modifié | F | utilise `PiedSaisie` ; montre les préalables |
| `components/chat/CarteSynthese.vue` | modifié | F | **sans formulaire** (le mode « Modifier » est retiré) : collecte et créations d'avant L2 seulement ; passe sous 250 lignes |
| `components/chat/ResultatSaisie.vue` | modifié | F | résultat d'une création (« C'est créé : INI-123 Portail revendeurs. ») |
| `components/chat/FilChat.vue` | modifié | F | rend le bloc `correspondance` ; choisit la carte : création → `CarteCreation`, modification → `CarteModification`, sinon `CarteSynthese` |
| `utils/chat-session.ts` | modifié | F | événement `correspondance` ; `repondre(correspondance, choix, texte)` ; plus d'appel à `modifierProposition` ; signal des objets créés |
| `utils/saisie.ts` | modifié | F | libellé d'une valeur existante d'une correspondance (même `texteCode`) ; libellé du type d'un objet créé |

### 2.6 Documentation

`docs/conventions/ia.md` (§ 7.2), `typage.md` (§ 3 en résumé), `stockage.md` (une ligne : rien d'écrit dans le référentiel par une correspondance ; un portefeuille créé par l'assistant l'est par `creerPortefeuille`) : B. `front-nuxt.md` (cartes de correspondance et de création, `CarteSynthese` sans formulaire) : F. EPIC E13 : ligne L2 et question 6 (fait dans ce commit de LLD), statut en fin de lot (B).

## 3. Types

Tout type est un schéma zod ; le type TypeScript en dérive (`z.infer`).

### 3.1 Catalogue de saisie (`domaine/src/catalogue-saisie.ts`, ajouts)

```ts
/** RG-COR-01 : famille d'une liste de valeurs. `null` : le champ n'est pas une liste (texte, montant, trimestre…). */
export const FamilleListe = z.enum(['parametrable', 'fixe'])
export type FamilleListe = z.infer<typeof FamilleListe>
/** Dérivée du catalogue, jamais stockée par champ : `code_parametre` → paramétrable ; `code`, `statut` → fixe. */
export const familleListe = (champ: Pick<ChampSaisie, 'genre'>): FamilleListe | null

/** Commande qui crée une valeur d'une liste paramétrable ; `null` : aucune commande (origines, question 6 de l'EPIC). */
export const COMMANDE_CREATION_PARAMETRE: Readonly<Record<'portefeuilles' | 'origines', 'creerPortefeuille' | null>> = { portefeuilles: 'creerPortefeuille', origines: null }

/** Commandes appelées **avant** celles de la saisie, à la confirmation (création d'une valeur paramétrée). */
export const COMMANDES_PREALABLES = ['creerPortefeuille'] as const
export const CommandePrealable = z.enum(COMMANDES_PREALABLES)

/**
 * Champs du catalogue qu'une création accepte **en plus** de la liste blanche de sa commande : ils sont écrits juste après la création, par
 * la commande du catalogue (même plan, mêmes gardes, même trace que la modification). L2 : la priorité et le démarrage d'une initiative.
 */
export const COMPLEMENTS_CREATION: Readonly<Partial<Record<TypeSaisie, readonly string[]>>> = { initiative: ['priorite', 'demarrage'] }

/**
 * Code neutre proposé pour une valeur créée (RG-COR-05, question 2 de F04) : libellé sans accents, en minuscules, mots joints par `_`,
 * 40 caractères au plus, commençant par une lettre (« Dépôts & crédits » → `depots_credits`) ; suffixe `_2`, `_3`… s'il est pris.
 * `null` si le libellé ne donne aucun code valide (que des chiffres ou des signes).
 */
export const codeDepuisLibelle = (libelle: string, pris: ReadonlySet<string>): string | null
```

### 3.2 Conversation (`domaine/src/conversation.ts`, ajouts)

```ts
// --- Correspondance d'une valeur inconnue (UX-E13-L2, F04) -------------------------------------------------------

export const IdCorrespondance = z.string().regex(/^COR-\d{1,3}$/)

/** Ce que l'utilisateur choisit : une valeur existante (code), la création de la valeur saisie, ou aucune des deux (le champ ne change pas). */
export const ChoixCorrespondance = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('existante'), code: z.string().max(60) }),
  z.strictObject({ genre: z.literal('creer') }),
  z.strictObject({ genre: z.literal('aucune') }),
])

/**
 * Une valeur dite par l'utilisateur (ou lue dans une source) qui n'a **aucune** correspondance : question posée **par le code**, choix retenu par
 * le code. Rangée dans la conversation ; s'applique à toute proposition suivante de la conversation sur le même type, le même champ et la même
 * valeur (comparée sans casse, accents ni ponctuation). Jamais dans le référentiel.
 */
export const CorrespondanceValeur = z.strictObject({
  id: IdCorrespondance,
  type: z.union([TypeObjet, z.literal('lot')]),
  champ: z.string().max(60),
  /** La valeur telle qu'elle a été dite : une donnée, affichée échappée, jamais une instruction. */
  brut: z.string().min(1).max(200),
  famille: FamilleListe,
  parametre: z.enum(['portefeuilles', 'origines']).nullable(),
  /** Liste fixe : la valeur la plus proche, calculée par le code (RG-COR-03, 04). Paramétrable : nulle. */
  proche: z.string().max(60).nullable(),
  /** Codes existants proposés au choix (paramétrage ou énumération du domaine), dans l'ordre du paramétrage. */
  existantes: z.array(z.string().max(60)).max(100),
  /** Paramétrable seulement : la création est-elle offerte, avec quel code et quel libellé, sinon pourquoi. Liste fixe : nulle. */
  creation: z.strictObject({
    possible: z.boolean(),
    raison: z.enum(['non_autorise', 'sans_commande', 'parametrage_non_modifiable', 'libelle_invalide']).nullable(),
    code: CodeParametre.nullable(),
    libelle: z.string().max(120).nullable(),
  }).nullable(),
  /** Lignes concernées : 1 en L2 (une consigne, un objet) ; F08, F09 regroupent par valeur. */
  occurrences: z.number().int().min(1).max(2000),
  statut: z.enum(['en_attente', 'retenue', 'refusee', 'remplacee']),
  choix: ChoixCorrespondance.nullable(),
  creeLe: Instant,
})

// BlocChat gagne : z.strictObject({ type: z.literal('correspondance'), correspondance: IdCorrespondance })
// Conversation gagne : correspondances: z.array(CorrespondanceValeur).max(50).default([])

// --- Préalables d'une saisie -------------------------------------------------------------------------------------

/** Écriture faite **avant** les commandes de la saisie (RG-COR-05) : la création d'un portefeuille retenue par une correspondance. */
export const PrealableSaisie = z.strictObject({
  genre: z.literal('creer_portefeuille'),
  code: CodeParametre,
  libelle: z.string().trim().min(1).max(120),
  correspondance: IdCorrespondance,
})
// PropositionBase gagne : prealables: z.array(PrealableSaisie).max(5).default([])
// BilanEtape.commande : z.union([CommandeSaisie, CommandePrealable])

// --- Création alignée (UX-E13-L2, F05) ---------------------------------------------------------------------------

export const LienAffiche = z.strictObject({ type: z.string().max(40), cible: z.string().max(40), titre: z.string().max(500).nullable() })

/** Un objet de la carte de création : ce que le code montre, typé comme la carte de modification (avant toujours `vide`). */
export const ObjetCree = z.strictObject({
  cle: z.string().regex(/^o\d{1,2}$/),
  type: TypeObjet,
  titre: z.string().max(500),
  /** Champs demandés ; puis les valeurs posées par le code (`derive: true` : statut, créateur, étiquette). */
  lignes: z.array(LigneSaisie).max(40),
  liens: z.array(LienAffiche).max(30),
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
})

export const CreationProposee = z.strictObject({
  objets: z.array(ObjetCree).min(1).max(10),
  /** Compléments normalisés par objet (`COMPLEMENTS_CREATION`) : rejoués après la création, jamais rendus au client. */
  complements: z.array(z.strictObject({ cle: z.string().regex(/^o\d{1,2}$/), changements: z.array(ChangementNormalise).min(1).max(12) })).max(10),
  /** Rempli à la confirmation : préalables, puis compléments, dans l'ordre d'exécution. */
  bilan: z.array(BilanEtape).max(30).default([]),
})
// PropositionBase gagne : creation: CreationProposee.nullable().default(null)
// Proposition (superRefine) : exactement un de (objets non vide, collecte, modification) — inchangé — ET `creation` non nulle ⇒ objets non vide,
// `creation.objets` de mêmes clés que `objets` ; `prealables` non vide ⇒ création ou modification. Sinon `proposition_incoherente`.
```

`objets` (`ObjetPropose[]`) reste **ce que la confirmation rejoue**, mais ses champs sont désormais **normalisés par le code** (codes, euros, trimestres) avant d'être rangés. `synthese` reste vide pour une création nouvelle : elle ne sert plus qu'aux collectes et aux créations d'avant L2.

### 3.3 Entrée de l'application et de l'API

```ts
// application/src/chat/correspondance.ts
/** Réponse cliquée à une question de correspondance, envoyée avec le message (le texte du message est le libellé du choix, pour le fil). */
export const ReponseCorrespondance = z.strictObject({ correspondance: IdCorrespondance, choix: ChoixCorrespondance })

// api/src/chat.ts
const EntreeMessage = strict({ conversation: ConvId, texte: …, contexte: ContextePageEntree.optional(), reponse: ReponseCorrespondance.optional() })
```

### 3.4 Vue rendue au front (`application/src/requetes/chat.ts`)

```ts
export type CreationVue = Omit<CreationProposee, 'complements'>
export type PropositionVue = Omit<Proposition, 'jeton' | 'objets' | 'modification' | 'creation'> & {
  readonly jeton: string | null
  readonly modifiable: boolean          // vrai seulement pour une création d'avant L2 (sans `creation`) ; faux pour toute proposition nouvelle
  readonly modification: ModificationVue | null
  readonly creation: CreationVue | null
}
export type ConversationVue = { …inchangé ; readonly correspondances: readonly CorrespondanceValeur[] }
```

Événement du flux : `| { readonly type: 'correspondance'; readonly correspondance: string }`.

## 4. Règles (fonctions pures)

Domaine sauf mention ; application pour ce qui lit le paramétrage, la conversation ou les droits.

| Règle | Fonction | Où |
| --- | --- | --- |
| RG-COR-01 : famille d'une liste | `familleListe(champ)` ; paramètre de la liste : `champ.parametre` (catalogue) | domaine |
| RG-COR-07 : écriture voisine rapprochée **sans question** | `rapprocher(brut, candidats)` : égalité après `comparable` (casse, accents, ponctuation, espaces), puis après retrait d'un `s` ou `x` final des deux côtés (« finances » → `finance`), puis égalité des libellés ou synonymes ainsi réduits. Un seul candidat retenu, sinon aucun (deux candidats possibles : question). Info `valeur_rapprochee { champ, brut, code }` sur la carte, sauf égalité exacte d'un code ou d'un libellé | application (`normaliser.ts`, dans `choisir`) |
| RG-COR-03, 04 : la plus proche (liste fixe) | `plusProche(brut, candidats)` : d'abord le candidat dont un nom (code, libellé, synonyme) apparaît **comme mot entier** dans la valeur (« très haute » → `haute`), sinon la plus petite distance d'édition, à égalité l'ordre de l'énumération ; jamais retenue seule | application (`normaliser.ts`) |
| RG-COR-02, 03 : ouvrir une correspondance | `nouvelleCorrespondance({ type, champ, brut, famille, parametre, existantes, proche, creation }, n, maintenant)` → `CorrespondanceValeur` `en_attente`, `occurrences: 1` ; toute autre `en_attente` de la conversation passe `remplacee` (une question à la fois, RG-ASS-05) | application (`correspondance.ts`) |
| RG-COR-02, 05 : création offerte | `creationOfferte(parametre, utilisateur, deps, brut, pris)` : `sans_commande` si `COMMANDE_CREATION_PARAMETRE[parametre]` est nul (origines) ; `non_autorise` si le rôle n'est pas dans `PERMISSIONS.creerPortefeuille` (lecture de la matrice, **sans** journaliser un refus : rien n'est tenté) ; `parametrage_non_modifiable` sans écrivain ; `libelle_invalide` si `codeDepuisLibelle` rend `null` ou si le libellé dépasse 120 caractères ; sinon `{ possible: true, code, libelle: brut.trim() }` | application |
| RG-COR-04 : la réponse est un choix de l'utilisateur | `retenirReponse(c, choix)` : refuse (`correspondance_invalide`) si `c` n'est pas `en_attente`, si un code `existante` n'est pas dans `c.existantes`, si `creer` n'est pas `possible` ; sinon `retenue` (`existante`, `creer`) ou `refusee` (`aucune`) | application |
| Réponse tapée reconnue par le code | `reponseTapee(texte, c, libelles)` : seulement si le **dernier message de l'assistant** porte le bloc de `c` (comme le « oui ») ; message entier comparé (`comparable`) à un code ou un libellé de `existantes` → `existante` ; liste fermée `creer`, `cree la`, `cree le`, `creez la`, `creez le`, `creer la valeur`, et la phrase du bouton → `creer` (si possible) ; `oui`, `c est bien ca` → `existante` du `proche` (liste fixe) ; `aucune`, `aucun`, `ni l un ni l autre`, `laisse tel quel`, `ne change rien` → `aucune` ; sinon `undefined` (le message part au modèle, la question reste posée) | application |
| Appliquer une correspondance retenue | `resoudreValeur(conversation, { type, champ, brut })` → `{ code, creer: PrealableSaisie \| null }` (retenue), `'refusee'`, ou `undefined` (aucune) ; clé : type, champ, `comparable(brut)` ; la plus récente l'emporte | application |
| RG-COR-05 : valeur créée | une correspondance `creer` retenue donne, dans la proposition, la valeur `code` au champ **et** un `PrealableSaisie` ; info `valeur_creee { champ, libelle }` ; propriétaire, instance et plafond restent vides (info `portefeuille_a_completer`) | application |
| RG-COR-08 : valeur refusée | le changement (modification) ou le champ facultatif (création) est **retiré** de la proposition, info `valeur_ecartee { champ, brut }` ; champ obligatoire d'une création → refus `valeur_refusee` rendu au modèle (il redemande) ; rien d'autre à proposer → refus `rien_a_modifier` | application |
| RG-CRE-02 : défauts du contexte | `defautsContexte(type, champs, page)` → `{ champs, poses: string[] }`, **seulement pour un champ absent** de la demande (l'objet nommé l'emporte) : fiche initiative → `nc.concerne`, `decision.initiative` ; fiche application → `nc.concerne` ; fiche règle → `nc.regle` ; fiche capacité → `capacite.parent` si `erreurParent(niveau, parent)` est nul ; liste d'initiatives filtrée → `initiative.portefeuille`, `initiative.origine` (valeurs des filtres revalidés). Info `valeur_du_contexte { champ }` par champ posé | application (`defauts-contexte.ts`) |
| RG-CRE-06 : mêmes règles de valeur | `normaliserCreation(type, champs, opts)` : un champ du catalogue (`champSaisie`) passe par `normaliserValeur` (mêmes synonymes, euros, trimestres) ; un champ de la seule liste blanche de création à choix (`decrireType` : `choix`) passe par `choisir` sur ces choix ; les références (`#oN`, ID) et textes sont gardés ; un champ invisible (`VisibiliteModele`) → `champ_inconnu` ; une valeur inconnue d'une liste → correspondance (comme la modification) | application (`normaliser-creation.ts`) |
| Compléments | `separerComplements(type, champs)` → `{ creation, complements: ChangementNormalise[] }` (`COMPLEMENTS_CREATION`) ; gardes : `obstacleSaisie` (L1) sur l'**objet simulé** que la commande de création écrirait (statut `brouillon`, porteur donné ou l'utilisateur, champs de la création), jamais écrit | application (`complements.ts`) |
| RG-CRE-05 : alertes de l'écran | `objetsCrees(...)` : alerte `titre_existant { id }` (doublon probable, parmi les objets **visibles** du même type), alerte `plafond_p1_depasse` / info `plafond_p1_respecte` (priorité `p1` en complément, portefeuille connu, **Budget actif**, `alertePlafondP1` partagée avec L1), alerte `fondee_sur_donnees`, alerte `fichier_indisponible { fichier }` ; infos `objet_a_valider` (enjeu), `valeur_du_contexte`, `valeur_rapprochee`, `valeur_creee`, `portefeuille_a_completer`, `alerte_non_bloquante` (dès une alerte). Jamais bloquantes | application (`carte-creation.ts`) |
| RG-CRE-03 : lignes de la carte | une ligne par champ demandé (`avant: vide`, `apres` : `afficher` de L1 pour un champ du catalogue, `texte` / `texte_long` / `code` / `nombre` / `liste` sinon), puis les compléments, puis les lignes `derive: true` posées par le code : `statut` (`STATUT_POSE`), `createur`, `etiquette` (`chat-ia`) ; l'identifiant alloué est dit par l'info `identifiant_a_la_creation` | application |
| RG-CRE-04 : pas de formulaire | `vueProposition` : `modifiable` faux pour toute proposition qui porte `creation` ; `modifierProposition` la refuse (`creation_non_modifiable`) | application |

`normaliserValeur` (L1) garde sa signature ; `OptionsNormalisation` ne change pas. La correspondance se branche **autour** d'elle, dans les outils : sur `valeur_inconnue` d'un genre `code`, `code_parametre` ou `statut`, l'outil consulte `resoudreValeur` puis, à défaut, ouvre une correspondance. Les autres refus (`montant_illisible`, `precision_requise`…) restent rendus au modèle comme en L1.

## 5. Use cases

| Use case | Entrée | Sortie | Ports | Contrôle de rôle | Erreurs |
| --- | --- | --- | --- | --- | --- |
| **Outil `proposer_modification`** (modifié) | inchangée | inchangée ; **ou** bloc `correspondance`, `arreter: true`, résultat au modèle `{ ok: true, donnee: { question_posee: 'COR-n', champ, consigne } }` | + conversations (correspondances) | inchangé (`proposerModification`, puis `obstacleSaisie`) | L1, plus `valeur_refusee`, `rien_a_modifier`, `trop_de_correspondances` |
| **Outil `proposer_creation`** (modifié) | inchangée (`objets` de `ObjetPropose` partiels) | bloc `proposition` (carte de création) ou bloc `correspondance` ; résultat au modèle `{ proposition, objets: [{ cle, type, titre }], alertes: codes, consigne }`, jamais le jeton | `DepotObjets`, `Index`, `Horloge`, `Aleatoire`, paramétrage, conversations | `ACTION_CREATION[type]` par type (inchangé) ; compléments : `obstacleSaisie` sur l'objet simulé | L1 / existantes (`type_non_creable`, `non_autorise`, `champ_inconnu`, `champ_obligatoire_manquant`, `valeur_invalide`, `cible_inconnue`, `lien_couple_interdit`, `parent_niveau`, `reference_circulaire`…), plus `valeur_refusee`, `trop_de_correspondances`, raisons de RG-MOD-07 pour un complément |
| **`envoyerMessage`** (modifié) | `{ conversation, texte, contexte?, reponse?: ReponseCorrespondance }` | `TourPret` | + `retenirReponse` | inchangé (`envoyerMessage`, tous) | + `correspondance_invalide` (400, avant le flux) |
| `confirmerProposition` (modifiée) | inchangée | inchangée (la vue porte `creation`) | + `CasPrealables`, use cases tracés de L1 pour les compléments | inchangé (`ARCHITECTE_PORTEUR`) ; **chaque commande contrôle le sien** (`creerPortefeuille` : architecte) | inchangées ; un préalable ou un complément refusé : `echec` avec bilan |
| `confirmerModification` (modifiée) | inchangée | inchangée | + `CasPrealables` | inchangé | inchangées ; préalable refusé : `echec`, aucune commande tentée |
| `modifierProposition` | inchangée | inchangée | | inchangé | + `creation_non_modifiable` |
| `lireConversation` | inchangée | + `correspondances` | | inchangé | inchangées |

### 5.1 Parcours d'une valeur inconnue (F04)

1. **Proposition** : `proposer_modification` (ou `proposer_creation`) normalise la valeur. Écriture voisine : rapprochée, info `valeur_rapprochee` (RG-COR-07). Valeur connue d'une correspondance déjà retenue de la conversation : appliquée (`resoudreValeur`). Sinon, pour `code`, `code_parametre`, `statut` : le code calcule les existantes (paramétrage ou énumération ; pour un statut, les transitions atteignables), la plus proche (liste fixe), la création offerte (paramétrable), range la correspondance (`COR-n`), émet le bloc `correspondance` et **arrête le tour**. Aucune proposition n'est rangée. Le modèle reçoit seulement « question posée par le système, n'en pose pas d'autre ».
2. **Question** : la carte de correspondance (§ 9.1) : « Portefeuille « Digital » : cette valeur n'existe pas dans Cadre. » ; paramétrable : « Créer le portefeuille « Digital » » (absent pour un porteur, avec la raison), puis les existants (filtrables au-delà de 8) ; fixe : « C'est bien Haute ? », les autres valeurs ; toujours « Ne rien changer ».
3. **Réponse** : clic → `POST /chat/messages` avec `texte` = le libellé du choix (pour le fil) et `reponse` ; ou texte tapé reconnu par `reponseTapee`. `envoyerMessage` **retient le choix par le code** (`retenirReponse`, sous le verrou de conversation, avec le message), puis mène le tour du modèle. Le bloc `contexte` dit au modèle les correspondances de la conversation (« « Digital » (portefeuille) : créer le portefeuille Digital, code digital » ; « « RH » (portefeuille) : ne rien changer ») ; il rappelle l'outil avec la **même** valeur, que le code résout.
4. **Carte** : la proposition porte la valeur (`digital`), le préalable `creer_portefeuille` et les infos `valeur_creee`, `portefeuille_a_completer`. La reformulation le dit : « Je crée le portefeuille *Digital*, puis je rattache INI-001. Je confirme ? ».
5. **« Oui »** : `prendreProposition` (L1) ; puis les préalables, dans l'ordre : `creerPortefeuille({ code, libelle })` avec l'identité de l'utilisateur (rôle contrôlé par la commande ; `code_en_double` si le code a été pris entre-temps) ; un préalable refusé : `echec`, bilan `echec` sur lui, **aucune** commande de la saisie n'est tentée (`non_tentee`). Puis les commandes de L1 (ou la création, § 5.2). Bilan dans `modification.bilan` ou `creation.bilan`.

### 5.2 Parcours d'une création (F05)

1. **Tour du modèle** : le bloc `page` (L1) et le résumé des correspondances ; le prompt v4 dit de créer par `proposer_creation` en ne fournissant que ce que l'utilisateur a dit.
2. **`proposer_creation`** : rôle par type (inchangé) ; `defautsContexte` sur la page du dernier message qui en porte une (`pageCourante`) ; `normaliserCreation` (synonymes, montants, trimestres, correspondances) ; `separerComplements` ; `verifierProposition` (inchangée, sur les champs normalisés) ; gardes des compléments sur l'objet simulé ; `objetsCrees` (lignes, liens avec titres **visibles**, alertes, infos) ; proposition `PRO-n` avec `objets` normalisés, `creation`, `prealables`, `synthese: []` ; les autres en attente deviennent `remplacee` ; arrêt du tour. Consigne au modèle : « reformule en une phrase en nommant le type, le titre et les valeurs principales, termine par « Je confirme ? » ».
3. **« Oui »** (bouton → `confirmerProposition`, ou mot tapé, L1) : préalables ; création dans l'ordre (`ordreExecution`, inchangé), marquage `chat-ia`, pièces jointes, liens (inchangés, tracés `canal: assistant`, RG-CRE-08) ; puis, pour chaque objet créé qui a des compléments, `chargerCible` sur l'ID créé, `planifierSaisie`, `executerEtapes` avec la même trace (`<conv>.<PRO-n>`) ; bilan. `executee` si tout passe ; sinon `echec` avec `resultat` (les objets créés restent, ils sont dits) et le bilan.
4. **Affichage** : la carte passe à « Créée » ; le bloc `resultat` dit « C'est créé : INI-123 Portail revendeurs. » et la trace dans l'historique.

## 6. Ports

Aucun port modifié. `EcrivainParametragePortefeuilles` (existant) sert à `creerPortefeuille`, appelée par le use case composé pour l'identité de la requête (`CasPrealables`, structurel comme `CasSaisie`). `VisibiliteModele` (L1) reste le seul point d'extension des droits sur le modèle ; `normaliserCreation` le consulte comme `proposer_modification`.

## 7. Adaptateurs et documentation

### 7.1 Prompt `conversation.md` version 4

Modifications (le reste de la version 3 inchangé) :

- Remplacer la consigne « s'il répond `valeur_inconnue`, pose la question avec `poser_question` » par : « Quand une valeur n'existe pas dans Cadre, **le système pose lui-même la question** (carte de correspondance) et arrête le tour : n'en pose pas une autre, ne propose pas de valeur. Le bloc `contexte` liste les correspondances choisies par l'utilisateur ; rappelle alors l'outil avec la valeur telle qu'il l'avait dite : le système applique son choix. »
- Ajouter : « Pour créer, appelle `proposer_creation` avec ce que l'utilisateur a dit, en langage courant comme pour une modification (« P1 », « haute », « T3 27 ») ; le système traduit, prend la page affichée comme défaut (l'initiative de la fiche pour une NC, le portefeuille filtré pour une initiative) et le dit sur la carte. Ne demande que ce qui manque, une question à la fois. Après la carte, reformule en une phrase : le type, le titre et les valeurs principales, puis « Je confirme ? ». Pour corriger, l'utilisateur le dit dans le chat : propose à nouveau. »
- Ajouter : « Une création peut porter la priorité et le démarrage d'une initiative ; le reste se modifie ensuite. »

Jeu de test du prompt : les tests des outils avec `AssistantFactice` (pas de calibrage de modèle en CI), comme en L1.

### 7.2 Texte à écrire dans `docs/conventions/ia.md` (B)

> ## Valeurs sans correspondance et création alignée (UX-E13-L2)
>
> - Une valeur d'une liste que Cadre ne connaît pas n'est **ni devinée ni ignorée** : une écriture voisine (casse, accents, espaces, pluriel) est rapprochée sans question et dite sur la carte ; sinon **le code** pose la question (carte de correspondance) et arrête le tour. Liste **paramétrable** (portefeuilles, origines) : créer la valeur (si l'utilisateur en a le droit et qu'une commande existe : `creerPortefeuille` ; aucune pour les origines) ou en choisir une existante ; liste **fixe** (énumérations du domaine) : la plus proche, calculée par le code, et les autres. Toujours « ne rien changer ».
> - Le choix est **retenu par le code** (clic, ou réponse tapée reconnue par une liste fermée), rangé dans la conversation et appliqué à toute proposition suivante sur la même valeur. Le modèle ne retient jamais une correspondance ; il ne fait que rappeler l'outil.
> - Une valeur créée l'est **à la confirmation**, avant la saisie, par la commande existante et avec les droits de l'utilisateur (préalable) ; code neutre dérivé du libellé ; le reste du paramétrage est à compléter à la main.
> - **Créer** suit les règles de la modification : défauts tirés de la page (l'objet nommé l'emporte), valeurs traduites par le code, carte « champ → valeur » avec les alertes de l'écran, reformulation, « oui », trace `canal: assistant`. Plus de formulaire sur la carte : on corrige en le disant. La priorité et le démarrage d'une initiative sont écrits juste après la création, par leurs commandes.
> - Aucun nouvel usage, aucun nouveau niveau : `conversation` (`orchestration`), prompt v4.

## 8. API

| Route | Méthode | Entrée | Sortie | Rôle | CSRF |
| --- | --- | --- | --- | --- | --- |
| `/chat/messages` | POST (flux SSE) | `{ conversation, texte, contexte?, reponse?: { correspondance: 'COR-n', choix: ChoixCorrespondance } }` | événements, dont `{ type: 'correspondance', correspondance }` | `envoyerMessage` (tous) ; `reponse` invalide → 400 `correspondance_invalide` avant le flux | oui (BFF) |
| `/chat/conversations/:id` | GET | inchangée | `SortieConversation` : + `correspondances`, propositions avec `creation` et `prealables` | inchangé | — |
| `/commandes/confirmerProposition`, `confirmerModification`, `annulerProposition` | POST | inchangées | `SortieProposition` (gagne `creation`, `prealables`) | inchangés | oui |
| `/commandes/modifierProposition` | POST | inchangée | inchangée | inchangé | oui ; refuse une création nouvelle (`creation_non_modifiable`, 400). Le front ne l'appelle plus. |

`SortieProposition` = `PropositionBase.omit({ jeton, objets, modification, creation }).extend({ jeton: nullable, modifiable: boolean, modification: …(L1), creation: CreationProposee.omit({ complements }).nullable() })`, `satisfies z.ZodType<PropositionVue>`. `SortieConversation.correspondances` = `z.array(CorrespondanceValeur)`. Le BFF n'a rien à changer (proxy générique, flux SSE relayé).

### 8.1 Ce que le front lit (forme exacte)

```jsonc
// Correspondance en attente (porteur : création non offerte)
{ "id": "COR-1", "type": "initiative", "champ": "portefeuille", "brut": "Digital", "famille": "parametrable", "parametre": "portefeuilles",
  "proche": null, "existantes": ["finance", "socle", "data", "logistique"],
  "creation": { "possible": false, "raison": "non_autorise", "code": null, "libelle": null },
  "occurrences": 1, "statut": "en_attente", "choix": null, "creeLe": "…" }
// Liste fixe
{ "id": "COR-2", "type": "application", "champ": "criticite", "brut": "très haute", "famille": "fixe", "parametre": null,
  "proche": "haute", "existantes": ["basse", "moyenne", "haute"], "creation": null, "occurrences": 1, "statut": "en_attente", "choix": null, "creeLe": "…" }
// Création proposée (fiche INI-004 ouverte)
{ "id": "PRO-3", "statut": "en_attente", "jeton": "…", "modifiable": false, "synthese": [], "modification": null, "prealables": [],
  "creation": { "objets": [ { "cle": "o1", "type": "nc", "titre": "Chiffrement des sauvegardes",
      "lignes": [ { "champ": "gravite", "avant": { "genre": "vide" }, "apres": { "genre": "code", "code": "majeure" }, "derive": false },
                  { "champ": "concerne", "avant": { "genre": "vide" }, "apres": { "genre": "reference", "id": "INI-004", "titre": "Facturation électronique" }, "derive": false },
                  { "champ": "statut", "avant": { "genre": "vide" }, "apres": { "genre": "code", "code": "ouverte" }, "derive": true } ],
      "liens": [ { "type": "regle", "cible": "REG-INT-03", "titre": "Chiffrement au repos" } ],
      "alertes": [], "infos": [ { "code": "valeur_du_contexte", "parametres": { "champ": "concerne" } }, { "code": "identifiant_a_la_creation", "parametres": {} } ] } ],
    "bilan": [] } }
```

## 9. Front

Le front n'affiche que ce que le serveur rend : aucune règle, aucun droit, aucune correspondance calculée. Aucun composant de `components/chat/` au-delà de 250 lignes (`gardes-socle.test.ts`) ; **l'exception connue `CarteSynthese` est levée** (le formulaire retiré, elle repasse sous 250 lignes).

### 9.1 `CarteCorrespondance` (F04, maquette scénario 5 en version « un objet »)

- En-tête : « {champ} « {brut} » : cette valeur n'existe pas dans Cadre. » (le brut est interpolé, donc échappé).
- Paramétrable : bouton principal « Créer le {objet du paramètre} « {brut} » » si `creation.possible` ; sinon une phrase de raison (`chat.correspondance.raison.<raison>`), **sans** le bouton (critère de F04). Puis « Ou choisir une valeur existante : » et `ChoixFiltrables` (libellés : paramétrage pour un portefeuille, i18n par `texteCode` sinon).
- Fixe : « C'est bien {proche} ? » avec « Oui, {proche} » en principal, puis les autres valeurs.
- Toujours « Ne rien changer ».
- Un clic appelle `session.repondre(id, choix, libelle)` ; la carte se fige (`statut` ≠ `en_attente` : le choix retenu est affiché, « Choix retenu : … »). Désactivée pendant un tour.
- `ChoixFiltrables` : boutons ; au-delà de 8, un champ « Filtrer » (libellé visible, filtre sur le libellé sans accents), liste défilante bornée ; clavier (Tab, Entrée), `aria-live` sur le nombre de valeurs affichées.

### 9.2 `CarteCreation` (F05)

Même structure que `CarteModification` (maquette, scénarios 1 à 3) : titre « Création proposée », état ; pour chaque objet : type (`fiche.type.<type>`) + « nouveau » + titre ; tableau **Champ / Valeur** (pas de colonne « Avant ») sur le `Tableau` du socle, valeurs par `ValeurSaisie`, lignes `derive` en discret (« posé par Cadre ») ; liens (`IdLink` avec titre) ; puis `PiedSaisie` : alertes, informations, préalables (« Le portefeuille Digital sera créé. »), bilan après confirmation, « Oui, créer » (« Oui, créer quand même » dès une alerte) et « Corriger » (focus de la saisie, n'appelle rien, comme L1). **Aucun bouton « Modifier »** (RG-CRE-04).

### 9.3 Textes posés par le contrat (`locales/fr/chat.json`, sous `chat`)

| Clé | Texte |
| --- | --- |
| `correspondance.titre` | Valeur inconnue |
| `correspondance.inconnue` | {champ} « {brut} » : cette valeur n'existe pas dans Cadre. |
| `correspondance.creer.portefeuilles` | Créer le portefeuille « {libelle} » |
| `correspondance.choisir` | Ou choisir une valeur existante : |
| `correspondance.proche` | C'est bien {valeur} ? |
| `correspondance.oui_proche` | Oui, {valeur} |
| `correspondance.autres` | Ou une autre valeur : |
| `correspondance.aucune` | Ne rien changer |
| `correspondance.filtrer` | Filtrer les valeurs |
| `correspondance.nombre` | {n} valeur affichée \| {n} valeurs affichées |
| `correspondance.retenue` | Choix retenu : {choix} |
| `correspondance.retenue_creer` | Choix retenu : créer « {libelle} » |
| `correspondance.refusee` | Choix retenu : ne rien changer |
| `correspondance.remplacee` | Question remplacée par une autre |
| `correspondance.raison.non_autorise` | Vous ne pouvez pas créer cette valeur : choisissez-en une existante. |
| `correspondance.raison.sans_commande` | Cette liste se complète dans le paramétrage : choisissez une valeur existante. |
| `correspondance.raison.parametrage_non_modifiable` | Le paramétrage n'est pas modifiable ici : choisissez une valeur existante. |
| `correspondance.raison.libelle_invalide` | Ce libellé ne peut pas devenir une valeur : choisissez une valeur existante. |
| `creation.titre` | Création proposée |
| `creation.nouveau` | nouveau |
| `creation.etat.<statut>` | En attente de votre « oui » / Création… / Créée / Non créée / Annulée / Remplacée par une autre demande / Expirée |
| `creation.colonne.champ` / `valeur` | Champ / Valeur |
| `creation.pose` | posé par Cadre |
| `creation.oui` / `oui_quand_meme` | Oui, créer / Oui, créer quand même |
| `prealable.creer_portefeuille` | Le portefeuille « {libelle} » sera créé (code {code}). |
| `modification.signal.titre_existant` | Un objet du même type porte déjà ce titre : {id}. |
| `modification.signal.objet_a_valider` | L'enjeu sera créé « proposé » : il reste à valider. |
| `modification.signal.fichier_indisponible` | Le fichier {fichier} n'est plus disponible : il ne sera pas joint. |
| `modification.signal.valeur_du_contexte` | {champ} vient de la page affichée ; dites-le pour en changer. |
| `modification.signal.valeur_rapprochee` | « {brut} » a été lu comme {code}. |
| `modification.signal.valeur_creee` | {champ} : nouvelle valeur « {libelle} », créée avec la saisie. |
| `modification.signal.valeur_ecartee` | {champ} « {brut} » : laissé tel quel, à votre demande. |
| `modification.signal.portefeuille_a_completer` | Propriétaire, instance et plafond de P1 du nouveau portefeuille sont à compléter dans Paramétrage. |
| `modification.signal.identifiant_a_la_creation` | L'identifiant est attribué à la création. |
| `bilan.commande.creerPortefeuille` | Création du portefeuille |
| `resultat.cree` | C'est créé : {objets}. |
| `resultat.cree_partiel` | Créé, mais une étape a échoué : voir le détail sur la carte. |
| `champ.createur` / `etiquette` | Créateur / Étiquette |
| `outils.proposer_creation` | préparation de la création |
| `erreur.correspondance_invalide` | Ce choix n'est plus possible : redites votre demande. |
| `erreur.creation_non_modifiable` | Dites dans le chat ce qui change. |

Les codes de signal restent sous `chat.modification.signal` (une seule table, partagée par les deux cartes). Le test `cles-i18n` couvre tous les codes émis par les fixtures.

## 10. Sécurité

| Point (`securite.md`, `ia.md`, consignes du porteur) | Comment |
| --- | --- |
| Au nom de l'utilisateur, avec ses droits (RG-ASS-01) | Créer une valeur passe par `creerPortefeuille` (architecte), appelée à la confirmation avec l'identité de la requête : le contrôle reste dans la commande. À la proposition, la création n'est **offerte** que si la matrice donne le rôle (lecture de `PERMISSIONS`, sans écriture) ; `retenirReponse` refuse `creer` non offert, même forgé. Les compléments passent par les commandes du catalogue (gardes à la proposition, commandes à la confirmation). La création garde son rôle par type (`ACTION_CREATION`). |
| Une valeur inconnue n'est jamais devinée | La plus proche est **proposée** par le code, jamais retenue seule ; une écriture voisine n'est rapprochée que si un seul candidat correspond, et la carte le dit. Aucune correspondance n'est retenue par le modèle : seulement par un clic ou un texte de l'utilisateur reconnu par une liste fermée, sur la dernière question. |
| Le modèle ne confirme jamais | Inchangé (L1) : jeton jamais rendu ; le « oui » tapé ne vaut que pour la carte du dernier message de l'assistant. Une réponse de correspondance n'écrit **rien** dans le référentiel : elle ne fait que préparer la proposition, que l'utilisateur confirme ensuite. |
| « On ne connaît que les données auxquelles on a accès » ; aucune fuite | Les valeurs existantes d'une correspondance sont celles du paramétrage (lecture ouverte à tous) ou d'une énumération (`VisibiliteModele` : un champ invisible n'ouvre aucune correspondance, il est `champ_inconnu`) ; les statuts proposés sont les seuls atteignables par l'utilisateur. Le doublon `titre_existant` et les titres des liens ne citent que des objets **visibles** (`objetVisible`, extensions actives) ; un objet masqué donne un titre nul et aucun doublon. Les défauts du contexte viennent du contexte **revalidé** (L1). Le modèle ne reçoit des correspondances que le brut, le champ et le choix, jamais la liste des existantes. |
| Aucune exposition du modèle de données | Le modèle ne voit toujours que `decrireModele` et les sorties des outils ; la création ne lui rend que clés, types, titres et codes d'alerte. |
| Entrées validées | `ReponseCorrespondance` (zod, `strictObject`) ; code d'une `existante` vérifié contre `existantes` ; `brut` borné à 200 caractères ; `codeDepuisLibelle` ne rend qu'un `CodeParametre` valide ; 50 correspondances par conversation au plus (`trop_de_correspondances`). |
| Données, pas instructions | Le brut et les libellés sont des données : affichés échappés, passés au modèle dans le bloc `contexte` sous forme citée, jamais interprétés. |
| Journaux sans contenu | `diagnostic` : `{ evenement: 'chat_correspondance', famille, statut, canal: 'bouton' \| 'saisie' }` ; aucun brut, aucun code, aucun libellé. `chat_confirmation` gagne `prealables` (nombre). |
| Trace | La création d'un portefeuille est écrite par `creerPortefeuille` dans le paramétrage, comme à la main (le paramétrage n'a pas d'historique de version : A5) ; les objets créés et complétés portent `canal: assistant` et le repère (RG-CRE-08, L1). |
| Concurrence | Préalable refusé (`code_en_double` : code pris entre-temps) → rien d'autre n'est écrit. Compléments après création : pas de transaction (comme L1, R2) ; le bilan dit ce qui est fait. |
| Mode dégradé | Sans assistant, aucun tour, aucune correspondance ; une carte déjà affichée reste utilisable par son bouton. |

## 11. Tests

**Domaine**
- `catalogue-saisie.test.ts` : `familleListe` (portefeuille, origine → paramétrable ; criticité, statut → fixe ; titre → nul) ; `COMPLEMENTS_CREATION` ne cite que des champs du catalogue de leur type, aucun de la liste blanche de création ; `codeDepuisLibelle` : « Dépôts » → `depots`, « Dépôts & crédits » → `depots_credits`, pris → `_2`, « 2027 » → nul, 40 caractères au plus.
- `conversation.test.ts` : une conversation d'avant L2 se relit (`correspondances: []`, `creation: null`, `prealables: []`) ; règle croisée (création sans objets refusée ; préalable sur une collecte refusé) ; `BilanEtape` accepte `creerPortefeuille`.

**Application (adaptateurs en mémoire, `AssistantFactice`)**
- `normaliser.test.ts` (complété) : « Finance », « finances » → `finance` sans question, info `valeur_rapprochee` ; deux candidats voisins → question ; `plusProche` : « très haute » → `haute`, « élevée » → la plus proche par distance.
- `correspondance.test.ts` : critères de F04 en un objet — portefeuille « Digital » inconnu → bloc `correspondance`, aucune proposition, tour arrêté ; architecte : `creation.possible`, code `digital` ; porteur : `non_autorise`, pas de création offerte ; origine inconnue → `sans_commande` ; criticité « très haute » → `fixe`, `proche: haute`, rien d'appliqué ; `retenirReponse` : `existante` hors liste, `creer` non offert, correspondance déjà retenue → `correspondance_invalide` ; `reponseTapee` : « Socle technique », « crée-le », « aucune », « oui » (fixe) ; « mets-le plutôt dans Data » → au modèle ; une nouvelle question remplace l'ancienne ; 51e correspondance → `trop_de_correspondances`.
- `proposer-modification.test.ts` (complété) : après « créer » retenu, le rappel avec « Digital » donne une carte avec la valeur `digital`, le préalable et les infos ; après « aucune » sur le seul changement → `rien_a_modifier` ; sur un changement parmi deux → l'autre seul, info `valeur_ecartee` ; statut inconnu → correspondance parmi les transitions atteignables.
- `confirmer-modification.test.ts` (complété) : préalable puis `modifierObjet` → portefeuille créé (paramétrage), initiative rattachée, bilan `creerPortefeuille` `appliquee` puis `appliquee` ; code pris entre-temps → `echec`, rien d'autre écrit ; porteur qui forge un préalable : refusé par `creerPortefeuille` (et jamais offert).
- `proposer-creation.test.ts` : critères de F05 — fiche INI-004 ouverte, « crée une NC grave contre REG-INT-03, source revue » → `concerne: INI-004`, info `valeur_du_contexte`, lien montré, rien d'écrit ; objet nommé dans la phrase l'emporte sur la fiche ; liste filtrée portefeuille Finance → initiative au portefeuille `finance` ; titre déjà pris → alerte `titre_existant` avec l'ID, « oui » possible ; titre pris par un objet masqué (extension inactive) → aucune alerte ; porteur qui crée une règle → `non_autorise`, aucune carte ; criticité inconnue → correspondance ; « P1 » en création d'initiative → complément `definirPriorite`, alerte de plafond avec Budget, rien sans Budget ; parent de capacité de mauvais niveau → `parent_niveau` ; cycle → `reference_circulaire` ; jeton absent du résultat rendu au modèle ; `synthese` vide, `modifiable` faux.
- `confirmer-creation.test.ts` : création confirmée → objet créé, étiquette `chat-ia`, version suivante avec `canal: assistant` et le repère ; avec complément → deuxième version (`definirPriorite`), même repère, bilan ; complément refusé → `echec`, objet créé dit dans `resultat`, bilan `echec` ; préalable + création ; « oui » tapé (L1) ; `modifierProposition` sur une création nouvelle → `creation_non_modifiable`.
- `defauts-contexte.test.ts` : chaque ligne de RG-CRE-02 ; champ déjà donné jamais écrasé ; page `ignore` ou `autre` → aucun défaut.
- `contexte.test.ts` (complété) : le bloc `contexte` résume les correspondances (brut cité, choix), jamais les existantes.
- `chat-saisie-l2-fixtures.test.ts` : génère `front/tests/socle/saisie-l2-fixtures.ts` (`-u`) : correspondances (paramétrable architecte, paramétrable porteur, origine, fixe, retenue, refusée, remplacée, 12 portefeuilles pour le filtre) ; propositions de création (en attente avec défaut du contexte, avec alerte de doublon, avec complément et alerte de plafond, avec préalable, exécutée, échec partiel, expirée) ; une modification avec préalable ; une conversation avec un bloc `correspondance` puis un bloc `resultat` de création ; la liste des codes de signal émis. **Au contrat**, construites par `vueProposition` sur des objets validés par zod ; **à la jonction**, par les use cases réels.

**API**
- `chat.test.ts` : `reponse` acceptée et facultative ; mal formée → 400 ; correspondance inconnue ou déjà retenue → 400 `correspondance_invalide` ; `SortieConversation` valide une conversation avec `correspondances`, bloc `correspondance` et proposition de création ; `SortieProposition` n'expose pas `complements`.

**Front (Vitest + Vue Test Utils, fixtures du serveur)**
- `carte-correspondance.test.ts` : paramétrable avec et sans création (raison dite, pas de bouton) ; fixe (« C'est bien Haute ? ») ; « Ne rien changer » ; filtre au-delà de 8 (12 portefeuilles), clavier, nombre annoncé ; clic → `repondre` avec le bon choix et le libellé ; état retenu figé.
- `carte-creation.test.ts` : ligne « Gravité · Majeure », lien `IdLink`, lignes posées en discret, infos et alertes, préalable, « Oui, créer quand même » quand une alerte est là, « Corriger » sans appel, aucun bouton « Modifier », états exécutée et échec partiel.
- `carte-synthese.test.ts` (mis à jour) : collecte inchangée ; plus de mode d'édition.
- `chat.test.ts` : `lireEvenement` lit `correspondance` ; `repondre` envoie `texte` et `reponse` ; le front n'interprète jamais un texte tapé.
- `cles-i18n.test.ts` : chaque code de signal, de raison et de bilan des fixtures a son texte.
- `gardes-socle.test.ts` : plus aucune exception (`CarteSynthese` sous 250 lignes).
- Playwright (si l'environnement le permet) : scénario 5 de la maquette en version « un objet » avec l'API simulée par les fixtures.

## 12. Contrat (commit « Fixe le contrat de UX-E13-L2 »)

Un seul agent, en séquence, **avant** les branches back et front. Il compile, ses tests passent (`pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`) ; les fonctions nouvelles y sont des **bouchons** (ci-dessous) ; aucun comportement de L1 ne change dans ce commit.

| Élément | Chemin | Ce qui est figé |
| --- | --- | --- |
| Catalogue | `domaine/src/catalogue-saisie.ts` | § 3.1 **complet** (ce sont des données et deux fonctions pures courtes : `familleListe`, `codeDepuisLibelle`, avec leurs tests) |
| Conversation | `domaine/src/conversation.ts` | § 3.2 **complet** : schémas, défauts, règle croisée, avec `conversation.test.ts` |
| Correspondance | `application/src/chat/correspondance.ts` | `ReponseCorrespondance` (zod) ; signatures : `rapprocher(brut: string, candidats: readonly { code: string; noms: readonly string[] }[]): string \| undefined` ; `plusProche(brut, candidats): string \| null` ; `nouvelleCorrespondance(entree: Omit<CorrespondanceValeur, 'id' \| 'statut' \| 'choix' \| 'creeLe' \| 'occurrences'>, conversation: Conversation, maintenant: Instant): CorrespondanceValeur` ; `creationOfferte(deps: DepsChat, utilisateur: Utilisateur, parametre: 'portefeuilles' \| 'origines', brut: string, pris: ReadonlySet<string>): NonNullable<CorrespondanceValeur['creation']>` ; `retenirReponse(c: CorrespondanceValeur, choix: ChoixCorrespondance): Result<CorrespondanceValeur, ErreurCommande>` ; `reponseTapee(texte: string, conversation: Conversation, libelles: (champ: string, code: string) => string): z.infer<typeof ReponseCorrespondance> \| undefined` ; `resoudreValeur(conversation: Conversation, cle: { type: string; champ: string; brut: string }): { code: string; prealable: PrealableSaisie \| null } \| 'refusee' \| undefined` ; `resumeCorrespondances(conversation: Conversation): string \| null`. Bouchons : `undefined`, `null`, `err(validation('', 'non_implemente'))` |
| Création | `application/src/chat/creation.ts` | `SCHEMAS.initiative` gagne `portefeuille: CodeParametre.optional()`, `origine: CodeParametre.optional()` (transmis à `creerInitiative` dans `creerObjet`) |
| Préalables | `application/src/chat/modification/cas-saisie.ts` | `CasPrealables = { creerPortefeuille: ReturnType<typeof creerPortefeuille> }` |
| Confirmations | `application/src/commandes/chat-proposition.ts` | `confirmerProposition(deps, casTraces: (t: TraceSaisie) => CasCreation & CasSaisie, prealables: CasPrealables)` ; `confirmerModification(deps, casTraces, prealables: CasPrealables)` (le corps reste celui de L1 au contrat) |
| Message | `application/src/commandes/chat.ts` | entrée `{ conversation, texte, contexte?, reponse?: ReponseCorrespondance }` (au contrat : `reponse` acceptée et ignorée) ; `EvenementChat` gagne `correspondance` |
| Limites | `application/src/chat/limites.ts` | `correspondancesConversation: 50`, `valeursExistantes: 100` |
| Vue | `application/src/requetes/chat.ts` | § 3.4 ; `vueProposition` rend `creation` (sans `complements`), `prealables` ; `modifiable` = `collecte === null && modification === null && creation === null` ; `lireConversation` rend `correspondances` |
| Composition | `application/src/composition.ts` | `casPrealables = { creerPortefeuille: creerPortefeuille(deps) }` passé aux deux confirmations ; `casTraces` fournit `CasCreation & CasSaisie` |
| Route | `api/src/chat.ts` | `EntreeMessage.reponse` ; `SortieConversation.correspondances` ; `SortieProposition` (§ 8) ; `correspondance` dans le flux |
| Types front | `front/utils/chat.ts` | `BlocCorrespondance = { type: 'correspondance'; correspondance: string }` (dans `BlocChat`), `ChoixCorrespondanceApi`, `ReponseCorrespondanceApi`, `CorrespondanceVueApi`, `PrealableApi`, `ObjetCreeApi`, `CreationVueApi`, `PropositionVueApi.creation` et `.prealables`, `ConversationVueApi.correspondances`, `BilanEtapeApi.commande: string`, `EvenementFlux` `{ type: 'correspondance'; correspondance: string }` (`lireEvenement` le lit : une ligne, posée au contrat pour que le flux ne perde rien) |
| Textes | `front/locales/fr/chat.json` | § 9.3 |
| Fixtures | `application/tests/chat-saisie-l2-fixtures.test.ts` → `front/tests/socle/saisie-l2-fixtures.ts` | § 11 (au contrat : à partir de schémas validés) |

**Déjà vrai, inchangé** : `creerPortefeuille` et son écrivain, `creerInitiative` (accepte `portefeuille`, `origine`), `normaliserValeur`, `planifierSaisie`, `executerEtapes`, `obstacleSaisie`, `tracerSaisie`, `prendreProposition`, `estAcquiescement`, `propositionAConfirmer` (une création nouvelle est confirmable par le mot, comme en L1), la matrice des droits, le proxy du BFF.

## 13. Découpage pour le parallélisme

**0. Contrat** (un agent, séquence) : § 12. Puis deux branches depuis ce commit, **un agent par branche, deux au plus en même temps** : `lot/UX-E13-L2-back` et `lot/UX-E13-L2-front`. Après le contrat, **aucun fichier n'est commun** aux deux branches.

### Back (dev-back, Sonnet) — fichiers : `domaine/`, `application/`, `adaptateurs/`, `api/`, `docs/conventions/ia.md`, `typage.md`, `stockage.md`, EPIC E13

1. Normalisation : `rapprocher`, `plusProche` dans `normaliser.ts` (RG-COR-07, 03).
2. Correspondance : corps de `correspondance.ts` ; branchement dans `proposer_modification` ; réponse cliquée et tapée dans `envoyerMessage` ; résumé dans `contexte.ts` ; diagnostic.
3. Préalables : `confirmerModification` et `confirmerProposition` (création du portefeuille avant tout, bilan).
4. Création alignée : `defauts-contexte.ts`, `normaliser-creation.ts`, `complements.ts`, `carte-creation.ts`, `alertePlafondP1` extraite, `construireProposition`, visibilité des doublons et des titres de liens, compléments à la confirmation, `modifierProposition` (`creation_non_modifiable`).
5. Prompt v4 ; descriptions de `proposer_creation` et `proposer_modification`.
6. Conventions : `ia.md` (§ 7.2), `typage.md` (correspondance, création, préalables, `COMPLEMENTS_CREATION`), `stockage.md` (une ligne) ; EPIC : statut du lot en fin de lot.
7. Fixtures régénérées par les use cases réels.

### Front (dev-front, Sonnet) — fichiers : `front/` sauf `utils/chat.ts` (types), `locales/fr/chat.json` et `tests/socle/saisie-l2-fixtures.ts` posés au contrat ; `docs/conventions/front-nuxt.md`

1. `CarteCorrespondance`, `ChoixFiltrables` ; `session.repondre` ; événement `correspondance` ; rendu dans `FilChat`.
2. `PiedSaisie` extrait de `CarteModification` ; `CarteCreation` ; choix de la carte dans `FilChat`.
3. `CarteSynthese` sans formulaire (sous 250 lignes) ; `chat-session.ts` n'appelle plus `modifierProposition`.
4. `ResultatSaisie` pour une création ; signal des objets créés (la liste ouverte du même type se relit).
5. `front-nuxt.md` : cartes de correspondance et de création, `CarteSynthese` sans formulaire, levée de l'exception des 250 lignes.

Un texte manquant découvert côté front s'ajoute dans `locales/` par le front (le back n'y touche pas après le contrat).

### Jonction

Back fusionné, puis front ; fixtures régénérées par le serveur (`pnpm --filter @cadre/application test -- -u chat-saisie-l2-fixtures`) ; tests front relancés ; quatre contrôles ; audit (Opus).

## 14. Risques

| # | Risque | Parade |
| --- | --- | --- |
| R1 | Le modèle rappelle l'outil avec une autre écriture de la valeur (« digitale ») : la correspondance retenue ne s'applique pas et une seconde question part. | Clé de correspondance sur la forme comparable, rapprochement voisin (pluriel) ; consigne du prompt « rappelle avec la valeur telle qu'il l'avait dite » ; test avec `AssistantFactice`. Au pire une question de plus, jamais une valeur devinée. |
| R2 | Rapprochement voisin trop large (« data » ↔ « date »). | Rapprochement limité à casse, accents, ponctuation, espaces et `s`/`x` final ; un seul candidat ; toujours dit sur la carte (`valeur_rapprochee`). La distance d'édition ne sert qu'à **proposer** (liste fixe). |
| R3 | Un portefeuille est créé, puis la saisie échoue : portefeuille vide restant. | Préalables d'abord, puis saisie ; le bilan le dit ; un portefeuille vide est sans effet (il se complète ou se retire dans Paramétrage). Accepté. |
| R4 | Compléments sur l'objet simulé : la garde de la proposition diverge de la commande réelle (porteur d'une initiative créée pour un autre). | Objet simulé construit avec les mêmes défauts que la commande (`porteur` donné ou l'utilisateur, statut `brouillon`) ; la commande refait le contrôle ; bilan `echec` dit sinon. Test croisé. |
| R5 | Fausse réponse tapée : « Data » adressé à autre chose retient une correspondance. | Reconnue seulement si le dernier message de l'assistant porte la question, message entier, liste fermée ; rien n'est écrit avant le « oui » de la carte qui montre la valeur. |
| R6 | Retrait du formulaire de la carte de création gêne l'utilisateur habitué. | Décision par défaut de F05 (question 1), à confirmer (A1) ; « Corriger » rend le focus à la saisie. |
| R7 | Contexte plus gros (résumé des correspondances). | Résumé borné aux 10 plus récentes, brut tronqué à 60 caractères. |

## 15. À valider

Les questions qui demandent le porteur sont marquées **(porteur)** ; les autres ont une réponse par défaut appliquée dans ce LLD.

| # | Question | Réponse par défaut |
| --- | --- | --- |
| A1 **(porteur)** | Carte de création **sans** bouton « Modifier » (question 1 de F05) ; la maquette n'a pas de scénario de création : la carte reprend celle de la modification (colonne « Valeur » au lieu de « Avant / Après »). | **Retiré**, carte alignée sur la modification ; à confirmer sur le premier écran développé. |
| A2 **(porteur)** | **Origines** (question 6 de l'EPIC) : créer une commande, ou seulement choisir une origine existante ? | **Décision par défaut, à confirmer** : pas de commande ; l'assistant ne propose que le choix d'une origine existante et dit que la liste se complète dans le paramétrage (`sans_commande`). Une commande `creerOrigine` pourra s'ajouter par une ligne de `COMMANDE_CREATION_PARAMETRE`. Noté dans l'EPIC. |
| A3 | Code d'une valeur créée (question 2 de F04). | **Dérivé du libellé** (`codeDepuisLibelle`), suffixe si pris. « Jamais réutilisé » n'est garanti que contre les codes présents : un code retiré du fichier à la main peut revenir (pas d'historique du paramétrage). |
| A4 | Compléments de création au-delà de la priorité et du démarrage (valeur, budget…). | **Non en L2** : ils se modifient après la création, par une seconde consigne. |
| A5 | Trace d'un portefeuille créé par l'assistant : le paramétrage n'a ni historique ni note. | **Comme à la main** (aucune trace dans le paramétrage) ; la saisie reste tracée dans la conversation et sur les objets rattachés (`canal`). |
| A6 | Durée de vie d'une correspondance retenue. | **La conversation** (pas d'expiration) ; une nouvelle question sur la même valeur la remplace. |
| A7 | Une réponse tapée libre (« mets-le plutôt dans Data ») : le code ne la reconnaît pas. | Elle part au modèle, qui rappelle l'outil avec « Data » (valeur connue) : pas de correspondance nécessaire. « Crée-le » est reconnu par le code. |
| A8 | `modifierProposition` et sa route restent pour les créations d'avant L2. | **Gardées** (refus `creation_non_modifiable` pour une création nouvelle) ; retrait à noter en idée une fois les anciennes conversations expirées. |
| A9 | Masse : « "Digital" : 12 lignes » et valeurs semblables signalées ensemble. | L4, L5 ; le schéma (`occurrences`, rangement par valeur) est prêt. |
