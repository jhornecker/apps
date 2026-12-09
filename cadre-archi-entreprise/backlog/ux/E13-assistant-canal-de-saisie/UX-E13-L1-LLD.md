# UX-E13-L1 — LLD : contexte de la page, modifier un objet par consigne, trace « via l'assistant » (F01, F02, F03)

> **Changements de contrat (à lire d'abord, à faire en séquence dans le commit de contrat, § 12)**
>
> - **Schémas de stockage de la conversation** (`domaine/src/conversation.ts`) : `MessageChat` (rôle `utilisateur`) gagne `contexte` (nul par défaut) ; `BlocChat` gagne le bloc `resultat` ; `PropositionBase` gagne `modification` (nulle par défaut) et la règle croisée de `Proposition` devient « exactement un des trois : objets, collecte, modification ». Une conversation écrite avant se relit sans changement (défauts).
> - **Note d'écriture** (`domaine/src/historique.ts`) : `NoteModification` gagne `canal` et `saisie`, facultatifs et nuls par défaut. Aucune migration (stockage.md : fichier compagnon `.note.yaml`). L'adaptateur `fichiers` doit écrire ces deux clés (il recopie aujourd'hui `action`, `motif`, `snapshot` un par un).
> - **Nouveau module du domaine** `domaine/src/catalogue-saisie.ts` : le catalogue des champs saisissables (RG-MOD-01). C'est une donnée partagée par le chat, l'API et les fixtures du front.
> - **Matrice des droits** (`application/src/securite/permissions.ts`) : deux actions nouvelles (`proposerModification`, `confirmerModification`) dont les rôles sont **l'union des rôles des commandes du catalogue** (test d'égalité, pas une liste propre au chat) ; `annulerProposition` passe à `TOUS` (elle n'écrit que dans la conversation de l'utilisateur).
> - **API** : `POST /chat/messages` accepte `contexte` ; nouvelle commande `POST /commandes/confirmerModification` ; `GET /objets/:id/historique` accepte `canal` ; le flux SSE gagne l'événement `resultat`.
> - **Port `Assistant`** : **aucun changement**. Aucun nouvel usage dans ce lot : la conversation reste `conversation` (niveau `orchestration`) ; le « oui » tapé est reconnu par le code, sans appel au modèle.
> - **Pas d'ADR** (décision du porteur) : les décisions sont dans l'EPIC, les features et ce LLD.

Prérequis : branche `lot/UX-E13-L1` à jour de `epic/UX-E13-…` (base `epic/UX-E05-refonte-adherences`, UX-E12-L4 fusionné : `rang` et la page Priorisation n'existent plus).

## 1. Objectif

Faire du panneau de l'assistant un **canal de saisie** pour un objet à la fois : il connaît la page affichée (F01), comprend une consigne en langage courant sur n'importe quel champ que l'utilisateur saisit à la main, reformule sur une carte du code en nommant l'objet, attend un « oui » (bouton ou mot tapé, reconnu par le code) et enregistre en appelant **les commandes existantes**, avec les droits de l'utilisateur (F02). Chaque écriture est la saisie de l'utilisateur, tracée « via l'assistant » dans l'historique, sans migration (F03).

Features : [F01](UX-E13-F01-contexte-de-la-page.md), [F02](UX-E13-F02-modifier-un-objet-par-consigne.md), [F03](UX-E13-F03-historique-et-tracabilite.md). Maquette validée : `docs/maquettes/assistant-saisie/index.html`, scénarios 1, 2, 3.

### 1.1 Ce que le lot ne couvre pas

| Hors L1 | Pourquoi / où |
| --- | --- |
| Valeur sans correspondance : créer la valeur ou choisir une existante | F04 (L2). En L1, une valeur inconnue est **refusée** par le code (`valeur_inconnue`, avec les codes proches) et l'assistant pose la question ; rien n'est deviné. |
| Création alignée (contexte, alertes, même carte) | F05 (L2). La création garde sa carte `CarteSynthese` ; elle gagne seulement le « oui » tapé (P5 est général) et la trace `canal` (RG-TRC-06). |
| Sources (texte collé, document), Qualification → Valeur | F06, F07 (L3). `repondreQualification` n'est **pas** au catalogue L1. |
| Masse par segment ou par source | F08, F09 (L4, L5). Le contexte de liste est envoyé et revalidé (F01), mais une demande sur « ces initiatives » est refusée en L1 (`masse_hors_lot`) : l'assistant dit qu'il ne traite qu'un objet à la fois. |
| Ajouter ou supprimer un lot, supprimer un objet | Pas en L1 (§ 13, A4). Modifier un lot (titre, livrables, taille, démarrage, équipe, statut) est couvert. |
| Gestes de campagne (étalement, ajustement, retenue, annotation, % transverses, reste à faire) | Gestes d'arbitrage, pas de la fiche ; hors catalogue L1 (A5). |
| Décider une décision (accepter, refuser) | Reste au décideur, par son geste (F02, RG-MOD-10). |
| Droits de lecture sur le modèle de données | Posés **plus tard** sur `decrireModele` ; le point d'extension existe (§ 3.4, § 6.2). |
| Annuler une saisie | Idée notée dans l'EPIC (question 8), non développée. |

## 2. Couches touchées

Chemins relatifs à `cadre-archi-entreprise/packages/`. **C** = posé par le commit de contrat ; **B** = dev-back ; **F** = dev-front.

### 2.1 Domaine (`domaine/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `catalogue-saisie.ts` | créé | C | `TYPES_SAISIE`, `TypeSaisie`, `CibleSaisie`, `COMMANDES_SAISIE`, `CommandeSaisie`, `GenreSaisie`, `AMBIGUITES_SAISIE`, `ChampSaisie`, `CATALOGUE_SAISIE`, `champSaisie`, `ORDRE_COMMANDES` (§ 3.1) |
| `conversation.ts` | modifié | C | `ContextePage`, `ValeurAffichee`, `LigneSaisie`, `SignalSaisie`, `BilanEtape`, `ChangementNormalise`, `ModificationProposee`, bloc `resultat`, `MessageChat.contexte`, `PropositionBase.modification`, règle croisée (§ 3.2) |
| `historique.ts` | modifié | C | `CanalSaisie`, `RepereSaisie`, `NoteModification.canal` et `.saisie` (§ 3.3) |
| `index.ts` | modifié | C | export de `catalogue-saisie.ts` |

### 2.2 Application (`application/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `chat/modele/decrire-modele.ts` | créé | C (signature, schémas), B (corps) | **la fonction d'exposition du modèle** `decrireModele`, `VisibiliteModele`, `visibiliteModele`, `carteModele` (§ 3.4, § 6.2) |
| `chat/modele/libelles-modele.ts` | créé | B | libellés métier **pour le modèle** (types, champs, valeurs, ambiguïtés) et synonymes admis (RG-MOD-04) ; texte écrit par le code, comme les descriptions d'outils |
| `chat/modification/normaliser.ts` | créé | B | traduction pure du langage courant vers les valeurs de Cadre (§ 4) |
| `chat/modification/planifier.ts` | créé | B | changements normalisés → étapes de commandes (`planifierSaisie`), lignes avant / après (§ 4) |
| `chat/modification/gardes.ts` | créé | B | contrôle **sans écriture** du droit de l'utilisateur sur chaque champ, par les prédicats des commandes (§ 4, RG-MOD-07) |
| `chat/modification/alertes.ts` | créé | B | alertes et informations de la carte, calculées par les fonctions du domaine (RG-MOD-08) |
| `chat/modification/trace.ts` | créé | C (signature), B | `tracerSaisie` : enveloppe du port `DepotObjets` qui pose `canal` et `saisie` (F03) |
| `chat/modification/executer.ts` | créé | B | exécution des étapes par les use cases composés (RG-MOD-09) |
| `chat/outils-modification.ts` | créé | C (déclaration), B | outil `proposer_modification` ; `OUTILS_MODIFICATION` |
| `chat/outils-creation.ts` | modifié | B | `decrire_type` délègue à `decrireModele` (accepte tout `TypeSaisie`, créable ou non) ; description de `proposer_creation` : `decision`, `instance` (RG-MOD-14) |
| `chat/contexte-page.ts` | créé | C (signature), B | `revaliderContexte`, `blocPage` (F01) |
| `chat/acquiescement.ts` | créé | B | `estAcquiescement` (P5), pure |
| `chat/contexte.ts` | modifié | B | bloc de données `page` ; résumé des propositions dans le bloc `contexte` |
| `chat/registre.ts` | modifié | B | description de `lire_fiche` avec des ID réels (`DEC-004`, `INS-03`) (RG-MOD-14) |
| `chat/limites.ts` | modifié | C | `changementsSaisie: 12` |
| `chat/deps.ts` | inchangé | — | |
| `commandes/chat.ts` | modifié | C (types d'événement, entrée), B | `envoyerMessage` accepte `contexte` ; « oui » tapé ; événement `resultat` |
| `commandes/chat-proposition.ts` | modifié | C (signature), B | `confirmerModification` ; `prendreProposition` partagé ; `confirmerProposition` reçoit une fabrique de use cases tracés |
| `requetes/chat.ts` | modifié | C | `PropositionVue.modification`, `vueProposition` |
| `historique/usecases.ts` | modifié | C (entrée), B | `lireHistoriqueObjet` accepte `canal` |
| `commandes/budget-initiative.ts` | modifié | B | export d'un prédicat `obstacleInitiative(i, utilisateur, action, garde)` (la garde de `modifierInitiative`, sans écrire) |
| `commandes/lots.ts` | modifié | B | export d'un prédicat `peutModifierLots(i, utilisateur)` (la garde de `modifierLots`) |
| `securite/permissions.ts` | modifié | C | `proposerModification`, `confirmerModification`, `annulerProposition: TOUS` |
| `composition.ts` | modifié | C (câblage, stubs), B | `OUTILS_MODIFICATION` dans `extras` ; `confirmerModification` ; fabrique `casTraces` |
| `index.ts` | modifié | C | exports |

### 2.3 Adaptateurs

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `adaptateurs/fichiers/src/depot-fichiers.ts` | modifié | B | `#ecrireNote` écrit `canal` et `saisie` (omis s'ils sont nuls) |
| `adaptateurs/assistant/prompts/fr/conversation.md` | modifié | B | version 3 (§ 7.2) |
| `application/src/contrats/depot-objets.contrat.ts` | modifié | B | une note avec `canal` et `saisie` se relit à l'identique |

`DepotObjetsMemoire` (tests) garde la note telle quelle : rien à changer, le contrat le vérifie.

### 2.4 API (`api/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `chat.ts` | modifié | C | `EntreeMessage.contexte` ; commande `confirmerModification` ; `SortieConversation` et `SortieProposition` suivent `PropositionBase` |
| `routes.ts` | modifié | C | `GET /objets/:id/historique` : paramètre `canal` |
| `sorties.ts` | inchangé | — | `SortieHistoriqueObjet` lit déjà `NoteModification` : `canal` et `saisie` sortent d'eux-mêmes |
| `chat.ts` (`formaterEvenement`) | vérifié | B | l'événement `resultat` passe tel quel (sérialisation générique) |

### 2.5 Front (`front/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `utils/chat.ts` | modifié | C (types), F (`lireEvenement`) | `ContextePageApi`, `ModificationVueApi`, `BlocResultat`, `EvenementFlux.resultat` |
| `utils/historique.ts` | modifié | C | `NoteApi.canal`, `.saisie` |
| `locales/fr/chat.json`, `historique.json` | modifiés | C | textes du § 9 |
| `tests/socle/modification-fixtures.ts` | créé | C (généré) | données des tests front, générées par `application/tests/chat-modification-fixtures.test.ts` |
| `composables/useContextePage.ts` | créé | F | la page déclare son contexte ; le panneau le lit |
| `utils/contexte-page.ts` | créé | F | construction pure de `ContextePageApi` et de son libellé |
| `utils/saisie.ts` | créé | F | affichage d'une `ValeurAffichee` (clé i18n d'un code par type et champ), choix du libellé du « oui » |
| `utils/chat-session.ts` | modifié | F | envoi du contexte ; `confirmerModification` ; événement `resultat` ; « Corriger » ; signal d'objet enregistré |
| `layouts/default.vue` | modifié | F | panneau latéral à droite |
| `components/chat/PanneauChat.vue` | modifié, découpé | F | coque du panneau (361 lignes aujourd'hui : sous 250 après découpage) |
| `components/chat/EnteteChat.vue` | créé | F | en-tête (titre, Historique, Nouvelle, Réduire) |
| `components/chat/FilChat.vue` | créé | F | fil des messages et des blocs |
| `components/chat/BandeauContexte.vue` | créé | F | « Fiche INI-007 · onglet Synthèse » (RG-CTX-08) |
| `components/chat/CarteModification.vue` | créé | F | carte de reformulation (RG-MOD-06) |
| `components/chat/ValeurSaisie.vue` | créé | F | une valeur avant ou après |
| `components/chat/ResultatSaisie.vue` | créé | F | « C'est enregistré … » (bloc `resultat`) |
| `pages/fiches/[id].vue` | modifié | F | déclare `{ page: 'fiche', objet, onglet }` ; se relit quand l'assistant a enregistré sur cet objet |
| `components/socle/ListeObjets.vue` | modifié | F | déclare `{ page: 'liste', type, statut, filtres }` et son nombre affiché |
| `pages/arbitrage.vue` | modifié | F | déclare `{ page: 'campagne', campagne }` |
| `components/fiches/OngletHistorique.vue`, `components/socle/Historique.vue` | modifiés | F | « Saisie de {auteur}, via l'assistant », filtre |

### 2.6 Documentation

`docs/conventions/ia.md`, `typage.md`, `stockage.md` (B) ; `front-nuxt.md` (F) ; EPIC E13 : ligne L1 « LLD écrit » (B, en fin de lot). Texte de `ia.md` au § 7.3.

## 3. Types

Tout type est un schéma zod ; le type TypeScript en dérive (`z.infer`). Aucun type écrit à la main à côté.

### 3.1 Catalogue des champs saisissables (`domaine/src/catalogue-saisie.ts`, RG-MOD-01)

```ts
/** Types que l'assistant saisit en L1 (EPIC : objets concernés) ; `lot` = lot d'une initiative. Exercice, technologie, évaluation : hors périmètre. */
export const TYPES_SAISIE = ['initiative', 'lot', 'application', 'decision', 'nc', 'capacite', 'regle', 'enjeu', 'gap', 'instance'] as const
export const TypeSaisie = z.enum(TYPES_SAISIE)

/** Un objet du référentiel ou un lot d'initiative (`INI-009-L1`). */
export const CibleSaisie = z.union([ObjetId, LotIniId])

/** Commandes existantes par lesquelles passe toute saisie de l'assistant : code = nom de l'action de la matrice et du use case. */
export const COMMANDES_SAISIE = [
  'modifierObjet', 'modifierRegle', 'mettreAJourApplication',
  'definirPriorite', 'noterValeur',
  'definirSousEnveloppes', 'definirRunInitiative', 'definirDemarrage', 'definirStatutBudget',
  'changerStatut', 'modifierLot', 'changerStatutLot',
] as const
export const CommandeSaisie = z.enum(COMMANDES_SAISIE)

/** Ordre d'application d'une consigne à plusieurs commandes (RG-MOD-09) : statut en dernier, budget avant le statut budget. */
export const ORDRE_COMMANDES: readonly CommandeSaisie[] = [
  'modifierObjet', 'modifierRegle', 'mettreAJourApplication', 'modifierLot', 'definirDemarrage', 'definirPriorite', 'noterValeur',
  'definirSousEnveloppes', 'definirRunInitiative', 'definirStatutBudget', 'changerStatutLot', 'changerStatut',
]

/** Forme de la valeur attendue : décide de la normalisation (§ 4) et de l'affichage (`ValeurAffichee`). */
export const GenreSaisie = z.enum([
  'texte', 'texte_long', 'code', 'code_parametre', 'nombre', 'montant', 'trimestre', 'date', 'liste_textes',
  'sous_enveloppes', 'run', 'note_valeur', 'note_taille', 'statut', 'reference',
])

/** Ambiguïtés connues (RG-MOD-05) : le code refuse la proposition tant qu'elles ne sont pas levées (`precision_requise`). */
export const AMBIGUITES_SAISIE = [
  'source_sous_enveloppe',      // capex ou opex de projet : interne (régie) ou externe (forfait, centre de services) ?
  'nature_sous_enveloppe',      // capex ou opex ?
  'ajout_ou_remplacement',      // l'initiative a déjà des sous-enveloppes : ajouter cette ligne ou remplacer le chiffrage ?
  'opex_projet_ou_run',         // « opex » : sous-enveloppe opex du projet, ou run annuel après livraison ? (portée par les deux champs)
] as const
export const AmbiguiteSaisie = z.enum(AMBIGUITES_SAISIE)

export const ChampSaisie = z.strictObject({
  champ: z.string().regex(/^[a-z][A-Za-z]{1,40}$/),
  commande: CommandeSaisie,
  genre: GenreSaisie,
  /** Codes permis d'un genre `code` ; `null` pour les autres genres. */
  valeurs: z.array(z.string()).nullable(),
  /** Liste paramétrable (`code_parametre`) : lue au paramétrage, jamais figée ici. */
  parametre: z.enum(['portefeuilles', 'origines']).nullable(),
  /** Extension qui fait exister le champ ; sans elle, le champ n'existe pas pour le modèle (« aucune trace »). */
  extension: z.enum(['budget', 'capacite']).nullable(),
  ambiguites: z.array(AmbiguiteSaisie),
})
export type ChampSaisie = z.infer<typeof ChampSaisie>

/** La seule description des champs que l'assistant peut saisir, par type. */
export const CATALOGUE_SAISIE: Readonly<Record<TypeSaisie, readonly ChampSaisie[]>>
export const champSaisie = (type: TypeSaisie, champ: string): ChampSaisie | undefined
```

**Contenu, sans duplication** (construit, pas recopié) :

- Champs de `modifierObjet` : **dérivés de `CHAMPS_MODIFIABLES`** (`modifiable.ts`) pour `initiative`, `decision`, `gap`, `enjeu`, `capacite`, `nc`, `instance`, sauf `valeur` de l'initiative (routée par `noterValeur`). `regle` → commande `modifierRegle`, `application` → `mettreAJourApplication` (mêmes listes). Genre et valeurs dérivés du schéma zod du type (`z.toJSONSchema` de la propriété, comme `decrireType`), avec une petite table de genres spéciaux (`portefeuille`, `origine` → `code_parametre` ; `echeance`, `dateSouhaitee` → selon leur schéma ; `corps`, `critere`, `etatActuel`, `etatCible` → `texte_long` ; champs de `CHAMPS_CAPACITE` → `extension: 'capacite'`).
- Champs dédiés de l'initiative : `priorite` (`code`, `PRIORITES`, `definirPriorite`) ; `valeurMetier`, `urgence`, `reductionRisque`, `effetLevier` (`note_valeur`), `taille` (`note_taille`), `natureValeur` (`code`, liste), `valeurAttendue` (`texte_long`) → `noterValeur` ; `sousEnveloppes` (`sous_enveloppes`, `budget`, ambiguïtés `source_sous_enveloppe`, `nature_sous_enveloppe`, `ajout_ou_remplacement`, `opex_projet_ou_run`) ; `run` (`run`, `budget`, `opex_projet_ou_run`) ; `demarrage` (`trimestre`, `definirDemarrage`, sans extension) ; `statutBudget` (`code`, `StatutBudget`, `budget`) ; `statut` (`statut`, `changerStatut`).
- `statut` (genre `statut`, `changerStatut`) pour tous les types de `TYPES_SAISIE` sauf `lot` ; ses valeurs ne sont pas figées : ce sont les transitions directes (`statutsDirects`), filtrées pour l'utilisateur à la proposition.
- `lot` : `titre`, `livrables`, `dureeTrimestres`, `demarrage`, `equipe` → `modifierLot` ; `statut` (`StatutLot`) → `changerStatutLot`.

### 3.2 Conversation (`domaine/src/conversation.ts`)

```ts
/** Contexte de page **revalidé par le serveur** (F01), rangé avec le message de l'utilisateur. Jamais un texte libre de la page. */
export const ContextePage = z.discriminatedUnion('page', [
  z.strictObject({ page: z.literal('fiche'), objet: CibleSaisie, type: z.union([TypeObjet, z.literal('lot')]), titre: z.string().max(500), statut: z.string().max(40), onglet: z.string().regex(/^[a-z_]{1,30}$/).nullable() }),
  z.strictObject({ page: z.literal('liste'), type: TypeObjet, statut: z.string().max(40).nullable(), filtres: z.record(z.string().max(40), z.string().max(80)), nombre: z.number().int().min(0), ignores: z.array(z.string().max(40)).max(10) }),
  z.strictObject({ page: z.literal('campagne'), campagne: CampagneId }),
  z.strictObject({ page: z.literal('autre') }),
  /** Contexte envoyé mais refusé (identifiant inconnu, masqué, mal formé) : rien n'en est gardé. */
  z.strictObject({ page: z.literal('ignore') }),
])

/** Valeur montrée sur la carte : typée, le front la met en forme (Intl, i18n). Jamais un libellé écrit par le serveur. */
export const ValeurAffichee = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('vide') }),
  z.strictObject({ genre: z.literal('texte'), texte: z.string().max(500) }),
  z.strictObject({ genre: z.literal('texte_long'), extrait: z.string().max(300), longueur: z.number().int().min(0) }),
  z.strictObject({ genre: z.literal('code'), code: z.string().max(60) }),                // libellé : (type, champ, code) côté front
  z.strictObject({ genre: z.literal('codes'), codes: z.array(z.string().max(60)).max(30) }),
  z.strictObject({ genre: z.literal('nombre'), nombre: z.number() }),
  z.strictObject({ genre: z.literal('montant'), euros: z.number().int() }),
  z.strictObject({ genre: z.literal('trimestre'), trimestre: Trimestre }),
  z.strictObject({ genre: z.literal('date'), date: DateIso }),
  z.strictObject({ genre: z.literal('liste'), elements: z.array(z.string().max(200)).max(50) }),
  z.strictObject({ genre: z.literal('sous_enveloppes'), lignes: z.array(z.strictObject({ montant: z.number().int(), nature: NatureMontant, source: SourceMontant, libelle: z.string().max(120).nullable() })).max(20), total: z.number().int() }),
  z.strictObject({ genre: z.literal('run'), annuel: z.number().int(), nature: NatureRun, debut: DebutRun }),
  z.strictObject({ genre: z.literal('reference'), id: z.string().max(40), titre: z.string().max(500).nullable() }),
])

/** Une ligne « avant → après » ; `derive` : ligne calculée par le code (ex. coût total demandé), pas demandée. */
export const LigneSaisie = z.strictObject({ champ: z.string().max(60), avant: ValeurAffichee, apres: ValeurAffichee, derive: z.boolean() })

/** Alerte (RG-MOD-08) ou information de la carte : code neutre et paramètres ; le texte est dans `locales/fr`. */
export const SignalSaisie = z.strictObject({ code: z.string().regex(/^[a-z_]{2,60}$/), parametres: z.record(z.string().max(30), z.union([z.string().max(200), z.number()])) })

export const BilanEtape = z.strictObject({
  commande: CommandeSaisie,
  statut: z.enum(['appliquee', 'inchangee', 'echec', 'non_tentee']),
  erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional(), detail: z.string().max(200).optional() }).nullable(),
})

/** Un changement **normalisé par le code** (codes, euros, trimestres) : ce que la confirmation rejoue. */
export const ChangementNormalise = z.strictObject({ champ: z.string().max(60), valeur: ValeurNormalisee })
// ValeurNormalisee : union de string (≤ 20 000), number, boolean, null, string[] (≤ 30), sous-enveloppes [{ montant, nature, source, libelle }] (≤ 20),
// run { annuel, nature, debut }, et { mode: 'ajouter' | 'remplacer', lignes } pour `sousEnveloppes`. Schéma posé au contrat, à côté.

export const ModificationProposee = z.strictObject({
  cible: CibleSaisie,
  type: TypeSaisie,
  titre: z.string().max(500),
  /** Empreinte de l'objet (de l'initiative, pour un lot) lue à la proposition (RG-MOD-12). */
  empreinte: z.string().min(1).max(64),
  changements: z.array(ChangementNormalise).min(1).max(12),
  lignes: z.array(LigneSaisie).max(40),
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
  /** Rempli à la confirmation, une entrée par commande, dans `ORDRE_COMMANDES`. */
  bilan: z.array(BilanEtape).max(12).default([]),
})

// BlocChat gagne : z.strictObject({ type: z.literal('resultat'), proposition: IdProposition })
// MessageChat (utilisateur) gagne : contexte: ContextePage.nullable().default(null)
// PropositionBase gagne : modification: ModificationProposee.nullable().default(null)
// Proposition (superRefine) : exactement un de (objets non vide, collecte, modification) ; sinon `proposition_incoherente`.
```

### 3.3 Note d'écriture (`domaine/src/historique.ts`, F03)

```ts
export const CanalSaisie = z.enum(['assistant'])
/** Repère d'une saisie de l'assistant : la conversation et sa proposition. Plusieurs écritures d'une même saisie le partagent (RG-TRC-05). */
export const RepereSaisie = z.string().regex(/^CNV-[0-9a-f]{12}\.PRO-\d{1,3}$/)

export const NoteModification = z.strictObject({
  action: ActionModification,
  motif: …inchangé,
  snapshot: …inchangé,
  /** Posé par le code du chat seulement (`tracerSaisie`), jamais par le client ni par le modèle. Nul : saisie à la main. */
  canal: CanalSaisie.nullable().default(null),
  saisie: RepereSaisie.nullable().default(null),
})
```

Une note d'avant se relit telle quelle (défauts). Le compagnon YAML écrit `canal` et `saisie` seulement s'ils ne sont pas nuls.

### 3.4 Exposition du modèle de données (`application/src/chat/modele/decrire-modele.ts`)

```ts
/**
 * Point d'extension des droits sur le modèle (décision du 8 décembre 2026 : « on ne connaît que les données auxquelles on a accès »).
 * L1 : tout est visible, sauf ce qu'une extension inactive fait disparaître. Les droits viendront ici, sans toucher à `decrireModele`.
 */
export type VisibiliteModele = {
  readonly typeVisible: (type: TypeSaisie) => boolean
  readonly champVisible: (type: TypeSaisie, champ: ChampSaisie) => boolean
}
export const visibiliteModele: (deps: DepsExtensions, utilisateur: Utilisateur) => VisibiliteModele   // L1 : `utilisateur` reçu, non utilisé

export const DemandeModele = z.discriminatedUnion('niveau', [
  z.strictObject({ niveau: z.literal('carte') }),
  z.strictObject({ niveau: z.literal('type'), type: TypeSaisie }),
])

export const DescriptionChampModele = z.strictObject({
  champ: z.string(), libelle: z.string(), genre: GenreSaisie,
  valeurs: z.array(z.strictObject({ code: z.string(), libelle: z.string(), synonymes: z.array(z.string()) })).nullable(),
  unite: z.enum(['euros', 'euros_par_an', 'trimestre', 'trimestres', 'note_1_5', 'note_fibonacci']).nullable(),
  ambiguites: z.array(z.strictObject({ code: AmbiguiteSaisie, question: z.string(), choix: z.array(z.strictObject({ code: z.string(), libelle: z.string() })) })),
  /** Champ obligatoire à la création, ou `null` s'il ne s'écrit pas à la création par le chat. */
  creation: z.strictObject({ obligatoire: z.boolean() }).nullable(),
})
export const DescriptionTypeModele = z.strictObject({
  type: TypeSaisie, libelle: z.string(), identifiant: z.string(),   // ex. « INI-nnn », « INI-nnn-Ln »
  creable: z.boolean(), modifiable: z.array(DescriptionChampModele), creation: z.array(DescriptionChampModele),
})
export const DescriptionModele = z.strictObject({ types: z.array(DescriptionTypeModele) })

export type DepsDescriptionModele = DepsExtensions & { portefeuilles?: LecteurParametragePortefeuilles | undefined; visibilite: VisibiliteModele }
export const decrireModele: (deps: DepsDescriptionModele, demande: z.infer<typeof DemandeModele>) => Promise<z.infer<typeof DescriptionModele>>
/** Carte courte du modèle (RG-MOD-02) : une ligne par type, dérivée de `decrireModele({ niveau: 'carte' })`. */
export const carteModele: (d: z.infer<typeof DescriptionModele>) => string
```

`decrireModele` est le **seul chemin** par lequel le modèle découvre le modèle de données : la carte du bloc de contexte et l'outil `decrire_type` en dérivent ; il ne rend **aucune donnée d'objet**, seulement des types, des champs, des codes et des libellés métier (jamais un nom de fichier, une clé YAML, un nom de colonne d'index ou un schéma zod brut). Les valeurs d'une liste paramétrable (portefeuilles, origines) sont lues au paramétrage (lecture ouverte à tout rôle, `lirePortefeuilles: TOUS`).

### 3.5 Contexte envoyé par le front (`api/src/chat.ts`, F01)

```ts
export const ContextePageEntree = z.discriminatedUnion('page', [
  z.strictObject({ page: z.literal('fiche'), objet: z.string().max(40), onglet: z.string().max(30).optional() }),
  z.strictObject({ page: z.literal('liste'), type: TypeObjet, statut: z.string().max(40).optional(), filtres: z.record(z.string().max(40), z.string().max(80)).optional() }),
  z.strictObject({ page: z.literal('campagne'), campagne: z.string().max(20) }),
  z.strictObject({ page: z.literal('autre') }),
])
const EntreeMessage = strict({ conversation: ConvId, texte: …, contexte: ContextePageEntree.optional() })
```

Le schéma est **déclaré dans l'application** (`chat/contexte-page.ts`) et réutilisé par la route (une seule source).

### 3.6 Vue rendue au front (`application/src/requetes/chat.ts`)

```ts
export type ModificationVue = Omit<ModificationProposee, 'empreinte' | 'changements'>
export type PropositionVue = Omit<Proposition, 'jeton' | 'objets' | 'modification'> & {
  readonly jeton: string | null
  readonly modifiable: boolean            // faux pour une collecte ET pour une modification (« Corriger » passe par le chat)
  readonly modification: ModificationVue | null
}
```

Événement du flux : `| { readonly type: 'resultat'; readonly proposition: string }`.

## 4. Règles (fonctions pures)

Domaine sauf mention ; application pour ce qui porte du texte pour le modèle ou lit le dépôt.

| Règle | Fonction | Où |
| --- | --- | --- |
| RG-MOD-01 : un champ saisissable a une commande, un genre, ses valeurs, son extension, ses ambiguïtés | `CATALOGUE_SAISIE`, `champSaisie` | domaine |
| RG-MOD-04 : « 1 », « P1 », « haute » → `p1` ; « 500 k », « 1,2 M€ », « 50 000 € » → euros entiers ; « T3 27 », « 3e trimestre 2027 », « 2027-T3 » → `2027-T3` ; jamais de valeur devinée | `normaliserValeur(champ, brut, { valeursParametre, synonymes }): Result<ValeurNormalisee, RefusValeur>` | application (`normaliser.ts`), synonymes dans `libelles-modele.ts` |
| Refus de normalisation | `RefusValeur` : `valeur_inconnue { proches: string[] }` (3 au plus, distance d'édition sur les libellés et synonymes), `montant_illisible`, `trimestre_illisible`, `precision_requise { ambiguite, choix }`, `hors_echelle` | application |
| RG-MOD-05 : ambiguïtés levées avant toute carte | `ambiguitesRestantes(champ, valeur, objet)` : sous-enveloppe sans `source` ou sans `nature` explicites ; `sousEnveloppes` sans `mode` alors que l'initiative en a déjà | application |
| Défauts acceptés et dits | `run` sans `nature` ni `debut` : défauts du domaine (`autre`, `livraison`) **et** information `valeur_par_defaut` sur la carte (maquette, scénario 2) | application |
| RG-MOD-03 : plan d'écriture | `planifierSaisie(type, objet, changements): readonly { commande, entree }[]` : regroupe par commande, dans `ORDRE_COMMANDES` ; `sousEnveloppes` en mode `ajouter` = lignes actuelles + nouvelles ; `noterValeur` reçoit les seules clés changées | application |
| Lignes de la carte | `lignesSaisie(type, objet, changements, contexte)` : une ligne par champ, `ValeurAffichee` avant et après, plus les lignes dérivées (coût total demandé : `coutTotalDemande` du domaine) | application |
| Valeur identique (cas limite F02) | aucune ligne ne change → refus `deja_a_cette_valeur` (pas de carte, rien n'est écrit) | application |
| RG-MOD-07 : droit sur chaque champ, sans écrire | `obstacleSaisie(objet, utilisateur, champ, valeur, deps)` par commande, **avec les prédicats des commandes** : `modifierObjet` → `champsModifiablesPour` ; `definirPriorite`, `noterValeur` → `peutModifierPriorisation` ; budget → `obstacleInitiative` (exporté de `budget-initiative.ts`) + extension Budget + `exerciceModifiable` ; `changerStatut` → `statutsAtteignablesPour(...).includes(vers)` ; lots → `peutModifierLots` ; `modifierRegle`, `mettreAJourApplication` → matrice + `estModifiable` ; toujours `PERMISSIONS[commande]` d'abord. Raisons : `non_autorise`, `pas_sur_cet_objet`, `statut_final`, `etat_incompatible`, `exercice_clos`, `champ_non_modifiable`, `transition_interdite` | application (`gardes.ts`) |
| RG-MOD-08 : alertes | `alertesSaisie(...)` : `plafond_p1_depasse { portefeuille, plafond, nombre }` (`etatPlafond` sur les initiatives avec le changement simulé ; **seulement avec Budget**, comme le Flash) et l'information `plafond_p1_respecte` ; `statut_budget_incoherent { statut }` (`statutBudgetCoherent`) ; `lot_avant_demarrage { lot }` (`lotsAvantDemarrage`) ; `fondee_sur_donnees` quand le tour a lu des données non fiables. Jamais bloquantes | application (`alertes.ts`) |
| RG-MOD-11 : une proposition en attente à la fois | toute nouvelle proposition (création ou modification) passe les autres `en_attente` à `remplacee` (règle existante, gardée) | application |
| P5 : « oui » reconnu par le code | `estAcquiescement(texte)` : texte entier, minuscules, sans accents ni ponctuation, espaces réduits, dans une liste fermée (`oui`, `ok`, `d accord`, `je confirme`, `confirme`, `c est bon`, `vas y`, `oui quand meme`, `oui vas y`, `oui merci`, `valide`, `yes`) ; « oui mais en P2 » n'en est **pas** un (il part au modèle) | application (`acquiescement.ts`) |
| RG-CTX-03 : objet nommé l'emporte | consigne du prompt (le modèle choisit `objet`) ; le code n'impose rien d'autre que la revalidation de l'objet choisi, et la carte nomme toujours l'objet (RG-CTX-04) | prompt |
| RG-TRC-02 : canal posé par le code | `tracerSaisie(depot, { saisie, action })` : `ecrire(objet, auteur, note)` → `depot.ecrire(objet, auteur, { ...(note ?? noteAction(action)), canal: 'assistant', saisie })` ; les autres méthodes du port passent telles quelles | application (`trace.ts`) |

Une commande qui écrit sans note (`modifierObjet`, `noterWsjf`) reçoit par `tracerSaisie` une note `{ action: <commande> }` : la saisie de l'assistant est **toujours** tracée, même là où la saisie à la main ne l'est pas. Le motif n'est pas posé en L1 (A3).

## 5. Use cases

| Use case | Entrée | Sortie | Ports | Contrôle de rôle | Erreurs |
| --- | --- | --- | --- | --- | --- |
| **Outil `proposer_modification`** (`OutilChat`, jamais MCP) | `{ objet: CibleSaisie, changements: { champ: string ≤ 60, valeur: ValeurSaisie }[] (1..12), mode?: 'ajouter' \| 'remplacer' }` ; `ValeurSaisie` = texte (≤ 20 000), nombre, booléen, `null`, liste de textes, ou objets de sous-enveloppe / run en codes et montants (textes ou nombres) | `SortieOutilChat` : bloc `proposition`, `arreter: true`, résultat JSON au modèle `{ proposition, objet: { id, titre }, lignes (texte simple), alertes (codes), consigne }` ; jamais le jeton | `DepotObjets`, `Index`, `Horloge`, `Aleatoire`, paramétrage | action `proposerModification` (offre de l'outil) ; puis `obstacleSaisie` par champ | `objet_introuvable`, `type_hors_saisie`, `champ_inconnu` (inexistant, ou extension inactive), `champ_non_modifiable`, `valeur_inconnue`, `montant_illisible`, `trimestre_illisible`, `hors_echelle`, `precision_requise`, `deja_a_cette_valeur`, raisons de RG-MOD-07, `masse_hors_lot`, `trop_de_propositions`, `non_configure` |
| **`decrire_type`** (étendu) | `{ type: TypeSaisie }` | `{ ok, donnee: DescriptionTypeModele }` | paramétrage | `envoyerMessage` (tout rôle) | `type_hors_saisie` |
| **`confirmerModification`** (nouveau) | `{ conversation, proposition, jeton }` | `Result<PropositionVue, ErreurCommande>` | conversations, et les use cases tracés | `confirmerModification` (union des rôles des commandes) ; **puis chaque commande contrôle le sien** | `objet_introuvable`, `etat_incompatible` (déjà faite, expirée), `jeton_invalide`, `conflit_modification` (empreinte), `proposition_incoherente` (pas une modification) ; une commande refusée : statut `echec` ou bilan partiel (pas d'erreur du use case) |
| `confirmerProposition` | inchangée | inchangée | + use cases tracés (RG-TRC-06) | inchangé (`ARCHITECTE_PORTEUR`) | + `proposition_incoherente` pour une modification |
| `annulerProposition` | inchangée | inchangée | | **`TOUS`** (sa propre conversation) | inchangées |
| `modifierProposition` | inchangée | inchangée | | inchangé | refuse une modification (`modification_non_modifiable`) |
| `envoyerMessage` | `{ conversation, texte, contexte?: ContextePageEntree }` | `TourPret` | + `revaliderContexte` (use cases `lireFiche`, `listerObjets` composés pour l'identité) | inchangé | inchangées ; un contexte invalide **n'est jamais une erreur** (`page: 'ignore'`) |
| `revaliderContexte` (fonction, pas un use case exposé) | `ContextePageEntree`, `CasOutils` | `ContextePage` | `lireFiche`, `listerObjets` | ceux de `lireFiche` et `listerObjets` | — |
| `lireHistoriqueObjet` | `{ id, limite?, canal?: 'assistant' }` | inchangée (la note porte `canal`, `saisie`) | | inchangé | inchangées |

### 5.1 Parcours proposition → « oui » → commandes

1. **Message** : `envoyerMessage` contrôle et range le message avec son `contexte` revalidé (`fiche` : `ObjetId` ou `LotIniId` parsé, puis `lireFiche` avec l'identité ; inconnu, masqué ou refusé → `ignore` ; `liste` : filtres hors `COLONNES_LISTE[type]` retirés et listés dans `ignores`, `nombre` par `listerObjets` ; `campagne` : `CampagneId` parsé, Budget actif, exercice existant).
2. **« Oui » tapé** (avant tout appel au modèle) : si `estAcquiescement(texte)` et que le **dernier message de l'assistant** porte le bloc d'une proposition `en_attente` (création ou modification, pas une collecte), le code confirme lui-même : `confirmerModification` ou `confirmerProposition` avec le jeton lu dans la conversation (sous le verrou de conversation). Il range un message de l'assistant **sans texte** avec le bloc `{ type: 'resultat', proposition }`, émet `resultat`, puis `fin`. Le modèle n'est pas appelé. Sinon, le tour part au modèle.
3. **Tour du modèle** : bloc `contexte` (date, rôles, carte du modèle `carteModele`, carte de création, résumé des propositions de la conversation et de leur issue) et bloc de données `page` (le `ContextePage` du dernier message qui en porte un, sous forme de données délimitées : un titre d'objet est une donnée, jamais une instruction).
4. **`decrire_type`** au besoin, **`poser_question`** pour chaque `precision_requise` ou `valeur_inconnue` (choix cliquables rendus par l'erreur).
5. **`proposer_modification`** : `objet` revalidé (existe, type de `TYPES_SAISIE`, non masqué) ; chaque champ cherché dans le catalogue **visible** (`visibiliteModele`) ; normalisé ; ambiguïtés levées ; `obstacleSaisie` par champ ; lignes et alertes ; empreinte (`empreinteObjet` de l'objet, de l'initiative pour un lot). Rien n'est écrit. La proposition (`PRO-n`, jeton de 48 hex, 30 minutes) est rangée ; les autres en attente deviennent `remplacee`. Le tour s'arrête ; le modèle a reçu la consigne : « reformule en une phrase en nommant {id} {titre}, finis par « Je confirme ? », n'écris jamais que c'est enregistré ».
6. **« Oui »** (bouton → `POST /commandes/confirmerModification`, ou mot tapé → étape 2) : `prendreProposition` (jeton à temps constant, `en_attente` → `en_cours` sous le verrou, expiration). Relecture de l'objet : empreinte différente → `echec` avec `conflit_modification`, rien n'est écrit. Sinon, `planifierSaisie` sur l'objet relu, puis, **dans `ORDRE_COMMANDES`**, chaque commande est appelée par les use cases composés avec `tracerSaisie(depot, { saisie: '<conv>.<PRO-n>', action: commande })` : même identité, même contrôle de rôle, mêmes états refusés, même validation zod. Un échec arrête la suite : les étapes suivantes sont `non_tentee`, les précédentes restent `appliquee` et sont **dites** (RG-MOD-09). Statut final : `executee` si tout est `appliquee` ou `inchangee`, sinon `echec` (le bilan dit ce qui est passé). `budget` : `exercice` non transmis (exercice courant, règle existante).
7. **Affichage** : la carte passe à « Enregistrée » (ou dit l'échec), le bloc `resultat` dit ce qui est fait ; la fiche ouverte sur cet objet se relit.

## 6. Ports

### 6.1 Ports existants

Aucun port modifié. `DepotObjets.ecrire(objet, auteur, note?)` porte déjà la note ; `tracerSaisie` est une **enveloppe** du port dans l'application (pas un adaptateur), qui ne change ni sa signature ni son contrat.

### 6.2 Point d'extension des droits sur le modèle (pas un port en L1)

`VisibiliteModele` (§ 3.4) est l'unique endroit où les droits sur le modèle de données se poseront. Pour les poser plus tard : remplacer `visibiliteModele(deps, utilisateur)` par une version qui lit les droits de l'utilisateur (type et champ), sans toucher à `decrireModele`, à `carteModele`, à `decrire_type` ni à `proposer_modification` (qui consultent la même visibilité : un champ invisible y est `champ_inconnu`). Si ces droits viennent d'un stockage, `VisibiliteModele` deviendra un port ; sa forme ne change pas.

## 7. Adaptateurs

### 7.1 Fichiers

`#ecrireNote` : `const { action, motif, snapshot, canal, saisie } = valide.data` ; clés nulles omises. `#lireNote` inchangé (le schéma lit les deux clés, défauts nuls). Un compagnon d'avant se relit sans changement. Test de contrat : écrire une note `{ action: 'definirPriorite', canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-3' }`, la relire à l'identique ; écrire sans canal, relire `canal: null`.

### 7.2 Assistant : prompt `conversation.md` version 3

Modifications (le reste inchangé) :

- Retirer « Tu ne peux ni modifier, ni supprimer, ni changer le statut d'un objet existant ».
- Ajouter : « Le bloc `page` dit ce que l'utilisateur a sous les yeux (fiche, liste, campagne) : c'est le sujet par défaut d'une demande. Un objet nommé dans la phrase l'emporte toujours. Sans page ni objet nommé, demande l'objet. »
- Ajouter : « Pour modifier un objet existant, appelle `proposer_modification` avec l'identifiant et les changements tels que l'utilisateur les a dits (texte, codes, montants) : le système traduit et vérifie. S'il répond `precision_requise` ou `valeur_inconnue`, pose la question avec `poser_question` et les choix rendus, une à la fois. N'invente jamais une valeur. En cas de doute sur un champ, appelle d'abord `decrire_type`. Après la carte, reformule en une phrase en nommant l'objet par son identifiant et son titre, et termine par « Je confirme ? ». Tu n'enregistres jamais rien : seul l'utilisateur confirme, par le bouton « Oui » ou en tapant « oui ». Ne dis jamais que c'est enregistré tant que le contexte ne l'indique pas. »
- Ajouter : « Une demande sur plusieurs objets à la fois (« ces initiatives », « tous les budgets ») n'est pas encore possible : dis-le et propose de traiter un objet. »
- Vocabulaire (RG-MOD-14) : types `decision` et `instance` ; identifiants d'exemple `INI-009`, `DEC-004`, `REG-INT-03`, `G-03`, `ENJ-02`, `CAP-12`, `APP-001`, `INS-03`, `NC-002`, `INI-009-L1` ; « ADR » = décision de type `adr`.

Rien n'est envoyé au fournisseur hors de ce qui l'est déjà (blocs délimités). Le jeu de test du prompt : les tests de l'outil avec `AssistantFactice` (pas de calibrage de modèle en CI).

### 7.3 Texte à écrire dans `docs/conventions/ia.md` (B)

> ## Saisie par l'assistant (UX-E13-L1)
>
> - L'assistant **modifie** un objet existant par proposition : `proposer_modification` n'écrit rien ; il valide, traduit le langage courant en valeurs de Cadre (codes, euros, trimestres) par le code, vérifie les droits de l'utilisateur par les prédicats des commandes et montre une carte « avant → après » avec les alertes de l'écran.
> - **La confirmation de l'humain vaut validation** (décision du porteur du 8 décembre 2026) : une modification confirmée est écrite directement, sans statut « proposé ». Elle passe **toujours par les commandes existantes**, avec l'identité et les droits de l'utilisateur ; le contrôle reste dans chaque use case. La règle « tout ce que l'IA produit est un brouillon » vaut pour les textes et les propositions de l'assistant, pas pour une saisie que l'utilisateur a confirmée.
> - Le « oui » : bouton de la carte, ou mot tapé, **reconnu par le code** (`estAcquiescement`) ; le modèle n'est alors pas appelé. Le jeton de la proposition n'est jamais rendu au modèle ; 30 minutes de validité ; une nouvelle proposition remplace celle en attente.
> - **Modèle de données** : le modèle ne le découvre que par `decrireModele` (carte courte du bloc de contexte, outil `decrire_type`) : types, champs, valeurs permises, ambiguïtés connues, en libellés métier ; jamais un fichier, une clé YAML, l'index ou un schéma brut. Les droits sur le modèle se poseront sur `VisibiliteModele`.
> - **Contexte de page** : le front envoie la page, l'objet et les filtres affichés ; le serveur les revalide (existence, droits de lecture, filtres connus) et les passe au modèle comme **données délimitées** (bloc `page`). Un objet nommé dans la phrase l'emporte.
> - **Trace** : chaque écriture porte la note `canal: assistant` et le repère de la saisie (`saisie`), posés par le code (`tracerSaisie`) ; l'auteur est l'utilisateur. Une création par le chat les porte aussi (version qui suit la création).
> - Aucun nouvel usage, aucun nouveau niveau : la conversation reste `conversation` (`orchestration`).

## 8. API

| Route | Méthode | Entrée | Sortie | Rôle | CSRF |
| --- | --- | --- | --- | --- | --- |
| `/chat/messages` | POST (flux SSE) | `{ conversation, texte, contexte?: ContextePageEntree }` | événements, dont `{ type: 'resultat', proposition }` | `envoyerMessage` (tous) | oui (BFF) |
| `/commandes/confirmerModification` | POST | `{ conversation: ConvId, proposition: string ≤ 10, jeton: string ≤ 64 }` | `SortieProposition` | `confirmerModification`, puis chaque commande | oui ; `limiteStricte(30, 60_000)` |
| `/commandes/confirmerProposition`, `annulerProposition`, `modifierProposition` | POST | inchangées | `SortieProposition` (gagne `modification`) | inchangés, sauf `annulerProposition` : tous | oui |
| `/chat/conversations/:id` (lecture) | GET | inchangée | `SortieConversation` : propositions avec `modification`, blocs `resultat` | inchangé | — |
| `/objets/:id/historique` | GET | `{ id, limite?, canal?: 'assistant' }` | `SortieHistoriqueObjet` (note avec `canal`, `saisie`) | inchangé | — |

`SortieProposition` = `PropositionBase.omit({ jeton, objets }).extend({ jeton: nullable, modifiable: boolean, modification: ModificationProposee.omit({ empreinte, changements }).nullable() })`, `satisfies z.ZodType<PropositionVue>`. Le BFF n'a rien à changer (proxy générique, flux SSE déjà relayé).

### 8.1 Ce que le front lit (forme exacte)

```jsonc
// PropositionVue d'une modification en attente (scénario 3)
{ "id": "PRO-2", "statut": "en_attente", "jeton": "…48 hex…", "modifiable": false, "collecte": null, "synthese": [], "resultat": [],
  "creeLe": "…", "expireLe": "…", "fondeeSurDonnees": false, "erreur": null,
  "modification": {
    "cible": "INI-011", "type": "initiative", "titre": "Observabilité de la plateforme",
    "lignes": [ { "champ": "priorite", "avant": { "genre": "code", "code": "p2" }, "apres": { "genre": "code", "code": "p1" }, "derive": false } ],
    "alertes": [ { "code": "plafond_p1_depasse", "parametres": { "portefeuille": "socle", "plafond": 4, "nombre": 5 } } ],
    "infos": [ { "code": "alerte_non_bloquante", "parametres": {} } ],
    "bilan": [] } }
// après le « oui » : "statut": "executee", "jeton": null, "bilan": [ { "commande": "definirPriorite", "statut": "appliquee", "erreur": null } ]
```

Le portefeuille est un code : le front l'affiche par le paramétrage (`useParametrage().libelle`), comme ailleurs.

## 9. Textes i18n posés par le contrat (`locales/fr`)

`chat.json`, sous `chat` :

| Clé | Texte |
| --- | --- |
| `contexte.region` | Contexte utilisé par l'assistant |
| `contexte.fiche` | Fiche {id} · onglet {onglet} |
| `contexte.fiche_seule` | Fiche {id} |
| `contexte.liste` | Liste {rubrique} · {nombre} affichée \| Liste {rubrique} · {nombre} affichées |
| `contexte.filtres` | {n} filtre \| {n} filtres |
| `contexte.campagne` | Campagne {campagne} |
| `contexte.aucun` | Aucun objet ouvert : nommez l'objet dans votre demande. |
| `modification.titre` | Modification proposée |
| `modification.etat.en_attente` | En attente de votre « oui » |
| `modification.etat.en_cours` | Enregistrement… |
| `modification.etat.executee` | Enregistrée |
| `modification.etat.echec` | Non enregistrée |
| `modification.etat.annulee` / `remplacee` / `expiree` | Annulée / Remplacée par une autre demande / Expirée |
| `modification.colonne.champ` / `avant` / `apres` | Champ / Avant / Après |
| `modification.vide` | vide |
| `modification.derive` | calculé |
| `modification.oui` | Oui, enregistrer |
| `modification.oui_quand_meme` | Oui, enregistrer quand même |
| `modification.corriger` | Corriger |
| `modification.corriger_aide` | Dites dans le chat ce qui change. |
| `modification.alertes` / `infos` | Alertes / Informations |
| `modification.texte_long` | {extrait}… ({longueur} caractères) |
| `modification.sous_enveloppe` | {nature} · {source} · {montant} |
| `modification.run` | {montant} par an · {nature} · {debut} |
| `modification.signal.plafond_p1_depasse` | Le plafond de P1 du portefeuille {portefeuille} ({plafond}) serait dépassé : {nombre} P1 actives après cette modification. |
| `modification.signal.plafond_p1_respecte` | Plafond de P1 du portefeuille {portefeuille} : {nombre} sur {plafond}, respecté. |
| `modification.signal.alerte_non_bloquante` | Comme à l'écran, cette alerte ne bloque pas l'enregistrement. |
| `modification.signal.statut_budget_incoherent` | Le statut budget « {statut} » ne correspond pas aux portes franchies. |
| `modification.signal.lot_avant_demarrage` | Le lot {lot} commencerait avant le démarrage de l'initiative. |
| `modification.signal.valeur_par_defaut` | {champ} a pris sa valeur par défaut ; dites-le pour en changer. |
| `modification.signal.fondee_sur_donnees` | Proposition fondée sur des données lues (fiche, document) : relisez-la. |
| `modification.bilan.appliquee` / `inchangee` / `echec` / `non_tentee` | Enregistré / Déjà à cette valeur / Refusé : {raison} / Non tenté |
| `resultat.executee` | C'est enregistré pour {id} {titre}. |
| `resultat.partielle` | Enregistré en partie pour {id} : voir le détail sur la carte. |
| `resultat.echec` | Rien n'a été enregistré pour {id} : {raison} |
| `resultat.expiree` | La proposition a expiré : redites votre demande. |
| `resultat.historique` | Dans l'historique de la fiche : « Saisie de vous, via l'assistant ». |
| `champ.<champ>` | un libellé par champ de `CATALOGUE_SAISIE` qui n'en a pas déjà un dans `fiche.champ` (liste exacte dans les fixtures, `CHAMPS_SAISIE`) |
| `outils.proposer_modification` | préparation de la modification |
| `erreur.conflit_modification` | L'objet a été modifié entre-temps : redites votre demande. |

`historique.json` : `canal.assistant` « via l'assistant » ; `saisie_de` « Saisie de {auteur} » ; `filtre.assistant` « Via l'assistant seulement » ; `repere` « repère {repere} ».

## 10. Sécurité

| Point (`securite.md`, `ia.md`, consignes du porteur) | Comment |
| --- | --- |
| Au nom de l'utilisateur, avec ses droits (RG-ASS-01) | Toute écriture passe par une commande de `COMMANDES_SAISIE`, appelée par les use cases composés pour l'identité de la requête : `autoriser` en tête, rôle sur l'objet, états refusés, extension, zod. Contrôle **à la proposition** (prédicats, sans écriture) **et à la confirmation** (les commandes elles-mêmes). Les droits du chat sur la modification sont **l'union** des rôles des commandes (test d'égalité avec `PERMISSIONS`) : le décideur confirme un `definirStatutBudget`, un lecteur n'a pas l'outil. |
| Le modèle ne confirme jamais | Jeton jamais rendu au modèle ; confirmation par la route (CSRF, BFF) ou par le mot « oui » tapé **par l'utilisateur** et reconnu par le code sur son propre message ; un texte de document ou de fiche qui contient « oui » n'est jamais un message de l'utilisateur. La reconnaissance exige le message entier (liste fermée) et une proposition portée par le **dernier** message de l'assistant. |
| Aucune exposition du modèle de données ni du stockage | Le modèle ne voit que `decrireModele` (libellés métier, codes) et les sorties projetées des outils ; aucun outil ne lit un fichier, un YAML, l'index ni un schéma brut ; l'outil d'écriture ne connaît que des noms de champs du catalogue. |
| Aucune fuite | Contexte revalidé : un ID inconnu, masqué ou refusé devient `ignore` sans écho du titre ; les titres passent en données délimitées (bloc `page`) ; `decrireModele` ne rend aucune donnée d'objet ; les valeurs « avant » de la carte sont celles que l'utilisateur lit déjà sur la fiche. Rien d'autre ne part vers le fournisseur. |
| Documents = données | Inchangé ; une proposition faite après lecture de données non fiables porte `fondee_sur_donnees` (alerte de la carte). |
| Journaux sans contenu | `diagnostic` : `{ evenement: 'chat_confirmation', canal: 'bouton' \| 'saisie', statut, etapes }` et `chat_outil` existant ; aucun texte, aucune valeur. Les refus des commandes restent journalisés par `autoriser` (utilisateur, use case, objet). |
| Trace non falsifiable (RG-TRC-02) | `canal` et `saisie` ne sont dans aucune entrée d'API ni d'outil ; seul `tracerSaisie` les pose. Le repère contient l'ID de la conversation (non secret : une conversation ne se lit que par son propriétaire). |
| Entrées validées | Entrée de l'outil par zod (`strictObject`, plafonds : 12 changements, 20 000 caractères) ; contexte par `ContextePageEntree` ; ID par leur motif (aucun chemin construit). |
| Concurrence | Empreinte vérifiée avant la première commande (`conflit_modification`). Pas de transaction entre commandes (verrou d'écriture non réentrant) : fenêtre résiduelle entre la vérification et la dernière commande, acceptée (risque R2). |
| Débit | `limiteStricte` existantes du chat ; `confirmerModification` : 30 par minute. |
| Mode dégradé | Sans assistant, aucun tour : ni outil ni « oui » tapé ; la saisie à la main est entière. Le bouton d'une carte déjà affichée reste utilisable (il n'appelle pas le modèle). |

## 11. Tests

**Domaine**
- `catalogue-saisie.test.ts` : chaque champ de `CHAMPS_MODIFIABLES` des types de `TYPES_SAISIE` (sauf `initiative.valeur`) est au catalogue avec la bonne commande ; chaque champ a un genre ; un `code` a des valeurs ; un `code_parametre` a un paramètre ; `ORDRE_COMMANDES` contient chaque commande une fois ; les champs de `CHAMPS_CAPACITE` portent `capacite`.
- `conversation.test.ts` : une conversation d'avant se relit (défauts `contexte`, `modification`) ; règle croisée (objets, collecte, modification) ; `ValeurAffichee` refuse un genre inconnu.
- `historique.test.ts` : note sans canal (ancienne) ; avec `canal` et `saisie` ; `RepereSaisie` refuse un motif libre.

**Application (adaptateurs en mémoire, `AssistantFactice`)**
- `normaliser.test.ts` : « 1 », « P1 », « haute » → `p1` ; « élevée » → `valeur_inconnue` avec proches ; « 500 k », « 1,2 M€ », « 50 000 € » ; « T3 27 » → `2027-T3` ; gap « haute » parmi `basse | moyenne | haute`.
- `decrire-modele.test.ts` : sans Budget, ni `sousEnveloppes`, ni `run`, ni `statutBudget` ; sans Capacité, ni `taille`, ni `chargeJh` ; aucune clé `snake_case`, aucun nom de fichier ni de dossier dans la sortie ; portefeuilles lus au paramétrage ; une `VisibiliteModele` qui masque un champ le fait disparaître **et** fait refuser `proposer_modification` (`champ_inconnu`) ; carte : une ligne par type.
- `proposer-modification.test.ts` : critères de F02 — « la priorité est 1 » sur INI-132 (rien n'est écrit, une proposition, lignes P3 → P1) ; plafond dépassé (alerte, Budget actif) et respecté (info) ; sans Budget, pas d'alerte de plafond ; capex sans source → `precision_requise` (`source_sous_enveloppe`, choix) ; « opex » sur `sousEnveloppes` ou `run` selon le champ choisi ; run sans nature → info `valeur_par_defaut` ; porteur sur une initiative d'un autre → `pas_sur_cet_objet`, aucune proposition ; initiative close → `statut_final` ; même valeur → `deja_a_cette_valeur` ; champ non modifiable → refus ; décision décidée : `titre` oui, `decideur` refusé ; extension inactive → `champ_inconnu` ; une nouvelle proposition remplace la précédente ; jeton absent du résultat rendu au modèle.
- `confirmer-modification.test.ts` : « oui » par la route → `definirPriorite` appelée, fiche en P1, une version d'historique avec `canal: assistant` et le repère ; décideur → `definirStatutBudget` aboutit ; lecteur → refusé ; jeton faux, expiré, rejoué ; empreinte changée → `conflit_modification`, rien d'écrit ; priorité et budget → deux versions, même repère, ordre `ORDRE_COMMANDES` ; deuxième commande refusée → première `appliquee`, deuxième `echec`, suivantes `non_tentee`, statut `echec` ; `modifierObjet` (sans note à la main) reçoit une note `{ action: 'modifierObjet', canal }`.
- `chat-oui.test.ts` : « oui », « Oui ! », « oui quand même » confirment sans appel au modèle (`AssistantFactice` sans réponse programmée) ; « oui mais en P2 » part au modèle ; « oui » sans proposition en attente part au modèle ; « oui » quand la proposition n'est pas dans le dernier message de l'assistant part au modèle ; collecte : jamais confirmée par le mot.
- `contexte-page.test.ts` : fiche → sujet par défaut ; ID inconnu ou masqué → `ignore`, aucun titre dans les blocs ; liste filtrée Digital → `nombre` 12 ; filtre inconnu → `ignores` ; page sans objet → `autre` ; la proposition garde son objet quand la page change (RG-CTX-05) ; le bloc `page` est délimité.
- `controle-acces.test.ts` : `proposerModification` et `confirmerModification` égaux à l'union des rôles de `COMMANDES_SAISIE` ; `annulerProposition` ouvert à tous.
- `trace.test.ts` : `tracerSaisie` pose `canal` et `saisie`, garde le motif d'une commande qui en pose un ; une restauration à la main n'a pas de canal ; création par le chat : la version qui suit porte le canal (RG-TRC-06).
- `historique.test.ts` (application) : filtre `canal=assistant`.
- `chat-modification-fixtures.test.ts` : génère `front/tests/socle/modification-fixtures.ts` (`-u`) : propositions des scénarios 1, 2, 3 (en attente, puis exécutées), une partielle, une en conflit, une expirée ; une conversation avec un bloc `resultat` ; une entrée d'historique avec `canal` ; la liste `CHAMPS_SAISIE` (types et champs). **Au contrat**, les vues sont construites par `vueProposition` sur des `Proposition` validées par zod ; **à la jonction**, par les use cases réels.

**Adaptateurs**
- Contrat `DepotObjets` (fichiers et mémoire) : note avec `canal` et `saisie` relue à l'identique ; compagnon d'avant relu.
- Prompts : `conversation.md` en version 3, chargé par `prompts.ts`.

**API**
- `chat.test.ts` : `contexte` accepté et facultatif, refusé s'il est mal formé (400) ; `confirmerModification` (200, 409 sur conflit d'état, 400 sur jeton manquant) ; `SortieConversation` valide une conversation avec `modification` et bloc `resultat`.
- `historique` : `?canal=assistant`.

**Front (Vitest + Vue Test Utils, fixtures du serveur)**
- `contexte-page.test.ts` : fiche, liste, campagne, autre ; libellé du bandeau.
- `carte-modification.test.ts` : ligne P2 → P1 ; « Oui, enregistrer quand même » quand une alerte est là ; « Corriger » rend le focus à la saisie, n'appelle rien ; états `executee`, `echec` partiel (bilan), `expiree` ; clavier et noms accessibles.
- `chat.test.ts` : `lireEvenement` lit `resultat` ; le contexte part avec le message ; un « oui » tapé n'est pas traité par le front (il part tel quel).
- `historique.test.ts` : « Saisie de a.durand, via l'assistant » ; rien pour une saisie à la main ; filtre.
- `cles-i18n.test.ts` : chaque champ de `CHAMPS_SAISIE` (fixtures) a son libellé (`chat.champ` ou `fiche.champ`) ; chaque code de signal et de bilan a son texte.
- `gardes-socle.test.ts` : aucun composant de `components/chat/` au-delà de 250 lignes (`CarteSynthese` reste l'exception connue, 312 lignes, jusqu'à F05).
- Playwright (si l'environnement le permet) : panneau à droite, Ctrl+J, Échap ; scénario 1 de la maquette avec l'API simulée par les fixtures.

## 12. Contrat (commit « Fixe le contrat de UX-E13-L1 »)

Un seul agent, en séquence, **avant** les branches back et front. Il compile, ses tests passent (`pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`) ; les use cases nouveaux y sont des **bouchons** qui rendent `err(validation('', 'non_implemente'))`.

| Élément | Chemin | Signature / contenu |
| --- | --- | --- |
| Catalogue | `domaine/src/catalogue-saisie.ts` | § 3.1, **contenu complet** (c'est une donnée : le front en reçoit la liste des champs par les fixtures) |
| Conversation | `domaine/src/conversation.ts` | § 3.2 : `ContextePage`, `ValeurAffichee`, `LigneSaisie`, `SignalSaisie`, `BilanEtape`, `ValeurNormalisee`, `ChangementNormalise`, `ModificationProposee`, bloc `resultat`, `MessageChat.contexte`, `PropositionBase.modification`, règle croisée |
| Note | `domaine/src/historique.ts` | § 3.3 |
| Exposition du modèle | `application/src/chat/modele/decrire-modele.ts` | § 3.4 : schémas complets, `VisibiliteModele`, `visibiliteModele` (L1 : extensions), `decrireModele` et `carteModele` en bouchons |
| Contexte de page | `application/src/chat/contexte-page.ts` | `ContextePageEntree` (§ 3.5) ; `revaliderContexte(cas: Pick<CasOutils, 'lireFiche' \| 'listerObjets'>, deps: DepsExtensions, entree: ContextePageEntree \| undefined): Promise<ContextePage \| null>` (bouchon : `{ page: 'ignore' }`) |
| Trace | `application/src/chat/modification/trace.ts` | `tracerSaisie(depot: DepotObjets, trace: { saisie: RepereSaisie; action: CommandeSaisie }): DepotObjets` (implémentée : elle est courte et le contrat de note en dépend) |
| Outil | `application/src/chat/outils-modification.ts` | `EntreeProposerModification` (zod, § 5) ; `proposerModification: OutilChat` (action `proposerModification`, bouchon) ; `OUTILS_MODIFICATION` |
| Événements, entrée | `application/src/commandes/chat.ts` | `EvenementChat` gagne `resultat` ; `envoyerMessage` : entrée `{ conversation, texte, contexte?: ContextePageEntree }`, ressources `{ registre, extras, confirmer?: ConfirmerEnAttente }` |
| Confirmation | `application/src/commandes/chat-proposition.ts` | `confirmerModification(deps: DepsChat, casTraces: (trace) => CasSaisie) => (entree: { conversation: string; proposition: string; jeton: string }) => Promise<Result<PropositionVue, ErreurCommande>>` ; `CasSaisie` = `Pick<CasBase, CommandeSaisie>` ; `confirmerProposition(deps, casTraces)` |
| Vue | `application/src/requetes/chat.ts` | § 3.6 ; `vueProposition` rend `modification` |
| Historique | `application/src/historique/usecases.ts` | entrée `{ id, limite?, canal?: 'assistant' }` (bouchon : `canal` ignoré) |
| Limites | `application/src/chat/limites.ts` | `changementsSaisie: 12` |
| Droits | `application/src/securite/permissions.ts` | `proposerModification`, `confirmerModification` : `SAUF_LECTEUR` (= union des rôles des commandes du catalogue aujourd'hui ; test d'égalité) ; `annulerProposition: TOUS` |
| Composition | `application/src/composition.ts` | `extras: [...OUTILS_CREATION, ...OUTILS_MODIFICATION]` ; `confirmerModification` ; fabrique `casTraces = (trace) => composerBase({ ...deps, depot: tracerSaisie(deps.depot, trace) })` |
| Route message | `api/src/chat.ts` | `EntreeMessage.contexte` ; commande `confirmerModification` (`limiteStricte(30, 60_000)`) ; `SortieProposition` avec `modification` |
| Route historique | `api/src/routes.ts` | `canal: optionnel(z.literal('assistant'))` |
| Types front | `front/utils/chat.ts` | `ContextePageApi` (miroir de `ContextePageEntree`), `ValeurAfficheeApi`, `LigneSaisieApi`, `SignalSaisieApi`, `BilanEtapeApi`, `ModificationVueApi`, `PropositionVueApi.modification`, `BlocResultat`, `EvenementFlux` (`resultat`) |
| Types front | `front/utils/historique.ts` | note : `canal: 'assistant' \| null`, `saisie: string \| null` |
| Textes | `front/locales/fr/chat.json`, `historique.json` | § 9 |
| Fixtures | `application/tests/chat-modification-fixtures.test.ts` → `front/tests/socle/modification-fixtures.ts` | § 11 |

**Déjà vrai, inchangé** : `definirPriorite`, `noterValeur`, commandes du budget (avec `empreinte`), `changerStatut`, `modifierLot`, `changerStatutLot`, `modifierRegle`, `mettreAJourApplication`, `empreinteObjet`, `poser_question`, le jeton et la validité des propositions, le proxy du BFF.

## 13. Découpage pour le parallélisme

**0. Contrat** (un agent, séquence) : § 12. Puis deux branches depuis ce commit, **un agent par branche, deux au plus en même temps** : `lot/UX-E13-L1-back` et `lot/UX-E13-L1-front`. Après le contrat, **aucun fichier n'est commun** aux deux branches.

### Back (dev-back, Sonnet) — fichiers : `domaine/`, `application/`, `adaptateurs/`, `api/`, `docs/conventions/ia.md`, `typage.md`, `stockage.md`, EPIC E13

1. Domaine : rien après le contrat (sauf correctifs du catalogue).
2. Exposition du modèle : `libelles-modele.ts`, `decrireModele`, `carteModele` ; `decrire_type` étendu ; descriptions d'outils (RG-MOD-14).
3. Modification : `normaliser.ts`, `planifier.ts`, `gardes.ts` (+ prédicats exportés de `budget-initiative.ts` et `lots.ts`), `alertes.ts`, `proposer_modification`.
4. Confirmation : `prendreProposition`, `confirmerModification`, `executer.ts`, `confirmerProposition` tracée ; « oui » tapé (`acquiescement.ts`, `envoyerMessage`) ; bloc `resultat`.
5. Contexte : `revaliderContexte`, bloc `page`, résumé des propositions (`contexte.ts`).
6. Trace : adaptateur `fichiers` (`#ecrireNote`), contrat de dépôt, filtre `canal` de `lireHistoriqueObjet`.
7. Prompt v3 ; conventions `ia.md` (§ 7.3), `typage.md` (catalogue, `ContextePage`, `ModificationProposee`, note `canal`/`saisie`), `stockage.md` (note d'écriture : deux clés facultatives, aucune migration).

### Front (dev-front, Sonnet) — fichiers : `front/` sauf `utils/chat.ts` (types), `utils/historique.ts` (types), `locales/`, `tests/socle/modification-fixtures.ts` posés au contrat ; `docs/conventions/front-nuxt.md`

1. Panneau à droite (`layouts/default.vue`) ; découpage de `PanneauChat` (`EnteteChat`, `FilChat`) sous 250 lignes ; Ctrl+J, focus, Échap, lecteur d'écran, plein écran à 390 px.
2. Contexte : `useContextePage`, `utils/contexte-page.ts`, déclarations de la fiche, de `ListeObjets`, de l'Arbitrage ; `BandeauContexte` ; envoi avec le message (`chat-session.ts`).
3. Carte : `CarteModification`, `ValeurSaisie`, `utils/saisie.ts` ; « Oui » → `confirmerModification` ; « Corriger » → focus de la saisie ; `ResultatSaisie` ; `lireEvenement` (`resultat`) ; relecture de la fiche quand l'objet enregistré est celui affiché.
4. Historique : mention « Saisie de …, via l'assistant », filtre (`?canal=assistant`), repère.
5. `front-nuxt.md` : panneau latéral, contexte de page, carte de modification.

### Jonction

Back fusionné, puis front ; fixtures régénérées par le serveur (`pnpm --filter @cadre/application test -- -u chat-modification-fixtures`) ; tests front relancés ; quatre contrôles ; audit (Opus).

## 14. Risques

| # | Risque | Parade |
| --- | --- | --- |
| R1 | Le catalogue diverge des commandes (un champ ajouté à la main n'est pas saisissable par l'assistant, ou l'inverse). | Catalogue **dérivé** de `CHAMPS_MODIFIABLES` ; test qui l'exige ; test que chaque `CommandeSaisie` est une action de `PERMISSIONS` et un use case de `composerBase`. |
| R2 | Écriture à plusieurs commandes non atomique ; fenêtre entre la vérification d'empreinte et les commandes. | Bilan par étape, rien de silencieux (RG-MOD-09) ; ordre fixe ; une seule personne travaille d'ordinaire sur une fiche. Pas de transaction en L1 (le verrou n'est pas réentrant). |
| R3 | Les prédicats de proposition (`gardes.ts`) divergent des gardes des commandes : carte montrée puis refus au « oui ». | Prédicats **exportés des commandes**, pas réécrits ; tests croisés : pour chaque refus de commande testé, le même refus à la proposition. Le « oui » reste l'autorité. |
| R4 | Faux « oui » : un message comme « oui » adressé à une question du modèle confirme une carte. | Seulement si le **dernier** message de l'assistant porte la carte ; liste fermée, message entier ; une question du modèle (`poser_question`) arrête le tour sans carte. |
| R5 | Le modèle choisit le mauvais champ pour « opex » (sous-enveloppe ou run). | Ambiguïté portée par le catalogue et décrite au modèle ; la carte nomme le champ (« Run annuel ») : l'utilisateur voit et corrige. |
| R6 | Contexte trop gros (carte du modèle + carte de création + bloc `page`). | Carte d'une ligne par type ; budget de contexte existant ; test de taille de la carte (≤ 3 000 caractères). |
| R7 | Ancienne note sans `canal` mal relue par un outil qui attendait la forme stricte. | Défauts nuls ; test de relecture d'un compagnon d'avant. |
| R8 | Panneau à droite : régression d'accessibilité ou de mise en page des écrans larges (grille, roadmap). | Panneau réductible ; Playwright sur deux écrans larges ; maquette validée. |

## 15. À valider

Les questions qui demandent le porteur sont marquées **(porteur)** ; les autres ont une réponse par défaut appliquée dans ce LLD.

| # | Question | Réponse par défaut |
| --- | --- | --- |
| A1 **(porteur)** | Plafond de P1 : le Flash ne l'annonce qu'avec l'extension Budget (UX-E12-L4, A4). La carte doit-elle faire pareil ? | **Oui**, mêmes alertes que l'écran : sans Budget, ni alerte ni info de plafond. |
| A2 | « Corriger » : formulaire ou retour au chat ? | **Retour au chat** (RG-MOD-06) : focus de la saisie, la proposition reste en attente jusqu'à la nouvelle demande, qui la remplace. |
| A3 | Motif de la note : reprendre la demande de l'utilisateur (RG-TRC-04, « peut ») ? | **Non en L1** : quel message retenir quand la demande a traversé des questions n'est pas évident ; l'historique a le canal et le repère, la conversation garde le texte. Idée notée. |
| A4 | Ajouter et supprimer un lot, supprimer un objet par l'assistant (P1 de l'EPIC cite « Je supprime le lot L2 ») ? | **Pas en L1** (modifier seulement) ; à ouvrir avec F05 (L2), même carte. |
| A5 | Gestes de campagne (étalement, ajustement, retenue, annotation, transverses, reste à faire) et `repondreQualification` au catalogue ? | **Non en L1** (gestes d'arbitrage ; Qualification en F07). |
| A6 | Une proposition en attente à la fois **par conversation** (règle existante) plutôt que par objet (RG-MOD-11) ? | **Par conversation** : le « oui » tapé désigne ainsi une seule carte. |
| A7 | Recherche libre d'une liste dans le contexte (RG-CTX-01 la cite, mais « aucun texte libre de la page n'est envoyé ») ? | **Non envoyée** en L1 ; filtres et statut seulement. |
| A8 | Une demande de masse en L1 (« ces initiatives ») ? | **Refusée en clair** (`masse_hors_lot`), F08 la traitera. |
| A9 | Le repère de saisie contient l'ID de la conversation, visible dans l'historique de l'objet par tout lecteur. | **Acceptable** : une conversation ne se lit que par son propriétaire ; l'écran n'affiche que `PRO-n`. |
| A10 | « Oui » tapé pour une **création** (P5 général) dès L1 ? | **Oui** (même chemin que le bouton, même use case) ; pas pour une collecte (bouton seulement). |
