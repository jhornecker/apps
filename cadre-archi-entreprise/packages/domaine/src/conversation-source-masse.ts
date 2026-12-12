import { z } from 'zod'
import { ObjetId } from './id.ts'
import { TypeMasse } from './masse.ts'
import { ValeurNormalisee } from './valeur-normalisee.ts'
import { CHAMPS_SOURCE_MAX, CodeProbleme, COLONNES_SOURCE_MAX, CorrespondanceColonne, DecisionArbitrage, FEUILLES_TABLEAU_MAX, LIGNES_SOURCE_MAX, LONGUEUR_BRUT_MAX, LONGUEUR_ENTETE_MAX, MethodeLecture, PlageNonReprise, RANG_SOURCE_MAX, TypeTableau, ValeurEcartee } from './source-tableau.ts'
import { FichierId, IdCorrespondance, IdTableau } from './conversation-base.ts'

// --- Mise à jour en masse depuis une source libre (UX-E13-L5, F09) ------------------------------------------------------------

/** Une source de tableau est un texte collé ou un fichier déposé ; la Qualification n'est jamais un tableau. */
export const GenreSourceTableau = z.enum(['texte_colle', 'document'])
export type GenreSourceTableau = z.infer<typeof GenreSourceTableau>

/**
 * Une ligne **à arbitrer** (§ 2, § 6) : un problème que seul l'utilisateur peut régler, ou une ligne sans objet dans Cadre (`probleme` nul). Rangée dans
 * la proposition ; elle ne contient **que** les colonnes retenues (valeurs déjà converties) et, pour la cellule à problème, sa valeur brute (120 caractères
 * au plus). Jamais une colonne non utilisée, jamais un objet invisible : `cible` et `candidats` ne portent que des objets que l'utilisateur voit.
 * **Jamais rendue au client** (`SourceMasseVue`) : elle ne sert qu'à produire le fichier d'arbitrage, à la demande, et à relire un redépôt.
 */
export const LigneAProbleme = z.strictObject({
  /** Rang de la ligne dans la source (pour la dire et pour le fichier d'arbitrage). */
  rang: z.number().int().min(1).max(RANG_SOURCE_MAX),
  /** Objet **visible** rapproché ; nul si le nom est ambigu ou sans correspondance. */
  cible: ObjetId.nullable(),
  /** Nom ou ID tel qu'écrit dans la source : une donnée de l'utilisateur, jamais le titre d'un objet invisible. */
  libelle: z.string().max(120),
  /** Nul : ligne sans correspondance (D-L5-2), listée mais pas arbitrable dans le chat ; reprise dans le fichier pour y saisir un `id`. */
  probleme: CodeProbleme.nullable(),
  champ: z.string().max(60).nullable(),
  brut: z.string().max(LONGUEUR_BRUT_MAX).nullable(),
  /** Objets **visibles** seulement, 3 au plus (nom ambigu, nom proche, ID et nom incohérents). */
  candidats: z.array(z.strictObject({ id: ObjetId, titre: z.string().max(200) })).max(3),
  valeurs: z.array(z.strictObject({ champ: z.string().max(60), valeur: ValeurNormalisee.nullable() })).max(CHAMPS_SOURCE_MAX),
  /** Valeur inconnue : la question groupée de correspondance (L2) qui la règle. */
  correspondance: IdCorrespondance.nullable().default(null),
  /** Décision lue dans un fichier d'arbitrage redéposé ; nulle sinon (« non arbitrée » si le fichier ne la donne pas). */
  decision: DecisionArbitrage.nullable().default(null),
})
export type LigneAProbleme = z.infer<typeof LigneAProbleme>

/** `chat` : problèmes réglés par des questions directes ; `fichier` : arbitrage par le fichier (décisions au-delà de `SEUIL_PROBLEMES_CHAT`) ; `aucun` : rien à arbitrer, ou source qui est elle-même un fichier d'arbitrage. */
export const MODES_ARBITRAGE = ['aucun', 'chat', 'fichier'] as const
export const ModeArbitrage = z.enum(MODES_ARBITRAGE)
export type ModeArbitrage = z.infer<typeof ModeArbitrage>

/**
 * Comptes d'une source, **servis** par le code (le client ne somme pas). Chaque ligne lue est dans **une seule** classe :
 * `lues = sures + problemes + nonModifiables + inchangees + sansCorrespondance`. `sures`, `nonModifiables` et `inchangees` sont les lignes de
 * `MasseProposee.lignes` (issues `modifiee`, `refusee`, `inchangee`) ; `problemes` et `sansCorrespondance` sont celles de `aProbleme`. `decisions` :
 * les décisions de l'utilisateur au sens du § 2 (une valeur inconnue sur 12 lignes compte 1, une colonne douteuse compte 1), comparées à `SEUIL_PROBLEMES_CHAT`.
 */
const ComptesSourceBase = z.strictObject({
  lues: z.number().int().min(0).max(LIGNES_SOURCE_MAX),
  sures: z.number().int().min(0),
  /** UX-E13-L6 : lignes **à créer** (objets sans correspondance que l'utilisateur a choisi de créer, § 7.2) : ce sont les `LigneCreation` de la proposition. */
  aCreer: z.number().int().min(0).default(0),
  /** UX-E13-L6 : valeurs écartées faute de preuve (`SourceMasse.ecartees` en porte le détail, 400 au plus). */
  ecartees: z.number().int().min(0).default(0),
  /** UX-E13-L6 : lignes de données non reprises (plages dans `SourceMasse.nonReprises`), comptées **par le code** (§ 5.5). */
  nonReprises: z.number().int().min(0).default(0),
  /** UX-E13-L6 : lignes de données non vides de la zone des feuilles retenues. */
  lignesFeuille: z.number().int().min(0).default(0),
  problemes: z.number().int().min(0),
  decisions: z.number().int().min(0),
  nonModifiables: z.number().int().min(0),
  inchangees: z.number().int().min(0),
  sansCorrespondance: z.number().int().min(0),
  /** Lignes que l'utilisateur a choisi d'ignorer (réponse « ignorer la ligne », ou décision `ignorer` d'un fichier redéposé) : comptées à part, jamais « sans objet dans Cadre ». */
  ignorees: z.number().int().min(0).default(0),
  /** Lignes du fichier d'arbitrage (à arbitrer **et** sans correspondance) : le nombre que dit « Télécharger le fichier (n lignes) ». Nul sans fichier. */
  lignesFichier: z.number().int().min(0).default(0),
  /** Colonnes retenues (sûres, ou incertaines réglées) et colonnes incertaines **ignorées** parce qu'il y en avait plus de 5 (« 7 colonnes non utilisées, car incertaines »). */
  colonnesUtilisees: z.number().int().min(0).max(CHAMPS_SOURCE_MAX),
  colonnesIncertainesIgnorees: z.number().int().min(0),
})
/** Comptes d'un type (les mêmes que ceux du fichier, sans le détail par type ni les liens). */
export const ComptesSourceType = ComptesSourceBase
export type ComptesSourceType = z.infer<typeof ComptesSourceType>

/** Liens comptés à part (§ 6.6) : à ajouter, déjà présents, écartés (`champ_inconnu`, `attribut_requis`), non tentés (`dependance_non_creee`). */
export const ComptesLiens = z.strictObject({ aCreer: z.number().int().min(0), existants: z.number().int().min(0), ecartes: z.number().int().min(0), nonTentes: z.number().int().min(0) })
export type ComptesLiens = z.infer<typeof ComptesLiens>
const AUCUN_LIEN = { aCreer: 0, existants: 0, ecartes: 0, nonTentes: 0 }

export const ComptesSource = ComptesSourceBase.extend({
  /** UX-E13-L6 (§ 6.6) : les comptes **par type**, dans l'ordre des dépendances ; vide pour une source d'avant. Les totaux sont les sommes (règle croisée de `MasseProposee`). */
  parType: z.array(z.strictObject({ type: TypeTableau, comptes: ComptesSourceType })).max(11).default([]),
  liens: ComptesLiens.default(AUCUN_LIEN),
})
export type ComptesSource = z.infer<typeof ComptesSource>

/**
 * Origine d'une masse qui vient d'un tableau (D1 de L5). Les lignes sûres sont les `LigneMasse` de la proposition ; les lignes à problème et sans
 * correspondance sont ici (`aProbleme`). Le client ne reçoit **jamais** `aProbleme` (`SourceMasseVue`).
 */
export const SourceMasse = z.strictObject({
  lecture: IdTableau,
  genre: GenreSourceTableau,
  fichier: FichierId.nullable(),
  /** Nom assaini du fichier (affichage et trace de l'historique) ; nul pour un texte collé. */
  nom: z.string().max(120).nullable(),
  feuille: z.string().max(64).nullable(),
  type: TypeMasse,
  colonnes: z.array(CorrespondanceColonne).max(COLONNES_SOURCE_MAX),
  aProbleme: z.array(LigneAProbleme).max(LIGNES_SOURCE_MAX),
  comptes: ComptesSource,
  /** « En-tête → champ » des colonnes utilisées (servi pour que le client le montre : le modèle propose, le code a vérifié l'accord). */
  associations: z.array(z.strictObject({ rang: z.number().int().min(1).max(COLONNES_SOURCE_MAX), entete: z.string().max(LONGUEUR_ENTETE_MAX), champ: z.string().max(60) })).max(CHAMPS_SOURCE_MAX).default([]),
  arbitrage: ModeArbitrage,
  /** Vrai pour une source qui **est** un fichier d'arbitrage redéposé (§ 6.3) : lue sans appel au modèle, correspondance fixe. */
  depuisArbitrage: z.boolean(),
  /** UX-E13-L6 : `cellules` (preuve par cellule) ; `profils` (L5, défaut : une source d'avant se relit). `cellules` ⇒ `colonnes` vide, associations tirées du plan prouvé. */
  methode: MethodeLecture.default('profils'),
  /** Valeurs écartées faute de preuve : cellule, champ, raison (§ 4.4). Jamais le texte du modèle ni celui de la cellule. */
  ecartees: z.array(ValeurEcartee).max(400).default([]),
  /** Plages de lignes non reprises, avec leur raison (§ 5.5). */
  nonReprises: z.array(PlageNonReprise).max(100).default([]),
  /** Feuilles vues et non utilisées (synthèse, graphique, paramètres), avec leur nombre de lignes. */
  feuillesIgnorees: z.array(z.strictObject({ nom: z.string().max(31), lignes: z.number().int().min(0) })).max(FEUILLES_TABLEAU_MAX).default([]),
  /** Types traités, dans l'ordre des dépendances ; `type` (L5) reste le premier de ces types qui est un type de masse. Vide pour une source d'avant. */
  types: z.array(TypeTableau).max(11).default([]),
})
export type SourceMasse = z.infer<typeof SourceMasse>
