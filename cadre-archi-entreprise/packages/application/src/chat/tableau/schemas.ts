import { AdresseCellule, BLOCS_TABLEAU_MAX, CHAMPS_SOURCE_MAX, ConvId, CorrespondanceColonne, FEUILLES_TABLEAU_MAX, FichierId, IdQuestion, IdTableau, LIGNES_PAQUET_MAX, OperationTableau, ProfilColonne, RaisonNonReprise, RANG_SOURCE_MAX, RefusSourceTableau, TypeObjet, TypeTableau } from '@cadre/domaine'
import { z } from 'zod'
import { LIMITES_CHAT } from '../limites.ts'

/**
 * Masse depuis une source libre (UX-E13-L5, LLD § 12) : entrée de l'outil `preparer_masse_source`, entrée et sortie du modèle d'analyse `colonnes_source`,
 * et réponse à une question directe.
 *
 * **Le modèle ne voit jamais une cellule** : `EntreeColonnesSource` ne contient que des en-têtes et des profils (nombres, genres, motifs), au plus
 * `LIMITES_CHAT.entetesEnvoyes` colonnes ; une colonne masquée, sensible ou sans en-tête lisible n'y figure pas. Les colonnes non utilisées ne partent jamais.
 */

/** La source est **désignée** par le modèle de conversation et **lue par le code** (jamais recopiée). Pas de Qualification : elle ne porte pas de tableau. */
export const DesignationTableau = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('texte_colle'), message: z.number().int().min(0).max(5).default(0) }),
  z.strictObject({ genre: z.literal('document'), fichier: z.string().regex(/^F\d{1,3}$/) }),
])
export type DesignationTableau = z.infer<typeof DesignationTableau>

export const EntreePreparerMasseSource = z.strictObject({
  source: DesignationTableau,
  /** Le type d'objet nommé par l'utilisateur ; sinon le code le déduit de la colonne d'identifiants (`types_melanges` ou `type_inconnu` si impossible). */
  type: TypeObjet.optional(),
  /** Champs nommés par l'utilisateur : seuls ceux-là sont mis à jour. */
  champs: z.array(z.string().max(60)).max(LIMITES_CHAT.champsSourceTableau).optional(),
  /** Une lecture déjà faite (`TAB-n`) : relue sans appel au modèle (redépôt d'un fichier d'arbitrage, ou réponse à une question). */
  lecture: IdTableau.optional(),
  /** UX-E13-L6 (§ 7.2) : `mettre_a_jour`, `creer` ou `les_deux`, **seulement si l'utilisateur l'a dit** ; sinon le code décide (une question `sans_objet` pour les lignes sans objet). */
  operation: OperationTableau.optional(),
})
export type EntreePreparerMasseSource = z.infer<typeof EntreePreparerMasseSource>

/** Entrée du modèle `colonnes_source` : en-têtes et profils seulement (aucune cellule) et les champs que l'utilisateur peut modifier (`decrireModele`). */
export const EntreeColonnesSource = z.strictObject({
  type: TypeObjet.nullable(),
  colonnes: z.array(ProfilColonne.pick({ rang: true, entete: true, genre: true, remplies: true, distinctes: true, motif: true, chiffresMedian: true, longueurMediane: true })).min(1).max(LIMITES_CHAT.entetesEnvoyes),
  champsPermis: z.array(z.string().max(60)).max(60),
})
export type EntreeColonnesSource = z.infer<typeof EntreeColonnesSource>

/**
 * Sortie du modèle `colonnes_source` : un rôle par colonne envoyée. Forme invalide : **rejetée entière** (`sortie_invalide`). Un champ hors catalogue ou en double
 * n'invalide pas la sortie : le code marque la colonne `refusee` (`champ_inconnu`, `champ_en_double`) ; il ne fait jamais confiance au modèle pour l'état.
 */
export const SortieColonnesSource = z.strictObject({
  colonnes: z.array(z.strictObject({
    rang: z.number().int().min(1),
    role: CorrespondanceColonne.shape.role,
    champ: z.string().max(60).nullable(),
  })).max(LIMITES_CHAT.entetesEnvoyes),
})
export type SortieColonnesSource = z.infer<typeof SortieColonnesSource>

/** Réponse cliquée à une question directe : la **clé** d'un choix posé par le code (`ChoixQuestion.cle`), jamais un texte du modèle. Exclusive de `reponse` (L2). */
export const ReponseQuestion = z.strictObject({ lecture: IdTableau, question: IdQuestion, choix: z.string().regex(/^[A-Za-z0-9_.-]{1,40}$/) })
export type ReponseQuestion = z.infer<typeof ReponseQuestion>

/** Refus rendus au modèle par l'outil : un code du domaine, avec le nombre pour `trop_de_lignes`. */
export const RefusPreparerMasseSource = z.strictObject({ code: RefusSourceTableau, nombre: z.number().int().optional(), plafond: z.number().int().optional() })
export type RefusPreparerMasseSource = z.infer<typeof RefusPreparerMasseSource>

// --- Tableau lu cellule par cellule, avec preuve (UX-E13-L6, LLD § 4, § 9, § 10.3) -----------------------------------------------
//
// Sorties du modèle d'analyse : `tableau_plan` (un appel par lecture) et `tableau_lignes` (un appel par paquet). Le modèle rend des **adresses de cellules** et le
// **texte brut** qu'il y a lu ; le code relit chaque cellule et écarte ce qu'il n'y retrouve pas. Forme invalide : le plan ou le paquet est **rejeté entier**
// (`sortie_invalide`), jamais réparé. Aucune valeur de Cadre (titre, ID, fiche) n'est envoyée au modèle.

const Lettres = z.string().regex(/^[A-Z]{1,3}$/)
const RangLigne = z.number().int().min(1).max(RANG_SOURCE_MAX)

/** Une cellule citée et son texte tel que le modèle l'a lu. Adresse courte (`D12`, feuille de la ligne) ou complète (`'Budget 2027'!D12`). */
export const Preuve = z.strictObject({ a: AdresseCellule, b: z.string().trim().min(1).max(200) })
export type Preuve = z.infer<typeof Preuve>

export const SortiePlanTableau = z.strictObject({
  /** Feuilles vues et non retenues (synthèse, graphique, paramètres) : dites « non utilisées ». */
  ignorees: z.array(z.string().max(31)).max(FEUILLES_TABLEAU_MAX),
  /** Un bloc = un type × une feuille × ses colonnes. Une feuille peut porter plusieurs blocs (initiatives et lots côte à côte). */
  blocs: z.array(z.strictObject({
    type: TypeTableau,
    feuille: z.string().max(31),
    /** `complement` : ajoute des valeurs à des objets décrits ailleurs (même type). */
    role: z.enum(['objets', 'complement']),
    /** Lignes d'en-têtes (sur deux lignes : deux rangs). */
    entetes: z.array(RangLigne).max(5),
    debut: RangLigne.nullable(),
    fin: RangLigne.nullable(),
    /** `parent` : colonne qui désigne l'objet parent (l'initiative d'un lot). */
    identite: z.strictObject({ id: Lettres.nullable(), titre: Lettres.nullable(), parent: Lettres.nullable() }),
    colonnes: z.array(Lettres).max(40),
    unites: z.array(z.strictObject({ colonnes: z.array(Lettres).min(1).max(40), preuve: Preuve })).max(10),
  })).max(BLOCS_TABLEAU_MAX),
})
export type SortiePlanTableau = z.infer<typeof SortiePlanTableau>

/**
 * Une valeur : un champ du catalogue (`c`), une cellule (ou 2 à 12 cellules à additionner, `p`) et `h` si la valeur est l'en-tête de la colonne de la cellule marquée.
 * Un **lien** se cite comme un champ `lien.<type de lien>` (ex. `lien.touche`) : chaque cellule nomme une cible (ID ou nom, plusieurs séparées dans une cellule : le code les découpe).
 */
export const ValeurCitee = z.strictObject({
  c: z.string().max(60),
  p: z.array(Preuve).min(1).max(12),
  h: Preuve.nullable().default(null),
}).superRefine((v, ctx) => {
  if (v.h !== null && v.p.length !== 1) ctx.addIssue({ code: 'custom', path: ['h'], message: 'entete_une_cellule' })
})
export type ValeurCitee = z.infer<typeof ValeurCitee>

export const LigneCitee = z.strictObject({
  /** Type de l'objet de la ligne (un bloc du plan). */
  y: TypeTableau,
  /** Feuille de la ligne. */
  f: z.string().max(31),
  /** Cellule du parent (lot : son initiative), sinon nul. */
  r: Preuve.nullable(),
  /** Cellule de l'identifiant Cadre. */
  id: Preuve.nullable(),
  /** Cellule du nom. */
  t: Preuve.nullable(),
  v: z.array(ValeurCitee).max(CHAMPS_SOURCE_MAX),
}).refine((l) => l.id !== null || l.t !== null, { message: 'identite_requise' })
export type LigneCitee = z.infer<typeof LigneCitee>

export const SortieLignesTableau = z.strictObject({
  l: z.array(LigneCitee).max(LIGNES_PAQUET_MAX * 2),
  /** Lignes du paquet volontairement non reprises : feuille, de, à (rangs) et la raison (un code). Non vérifié par le code : affiché « selon l'assistant ». */
  x: z.array(z.strictObject({ f: z.string().max(31), l: z.tuple([RangLigne, RangLigne]), r: RaisonNonReprise })).max(50),
})
export type SortieLignesTableau = z.infer<typeof SortieLignesTableau>

/** Opérations de synthèse **calculées par le code** sur une colonne (cellules numériques seulement, les autres comptées à part). La somme est la seule opération du modèle (§ 4.3). */
export const OPERATIONS_SYNTHESE = ['nombre', 'somme', 'min', 'max'] as const

/**
 * Entrée de l'outil `lire_tableau` (§ 9, lecture seule) : la source est **désignée**, jamais recopiée. `plage` (`A1:N60`) transcrit des cellules ; `synthese` calcule sur
 * une colonne. Au moins un des deux n'est pas exigé : sans eux, l'outil rend l'aperçu de la feuille.
 */
export const EntreeLireTableau = z.strictObject({
  source: DesignationTableau,
  feuille: z.string().max(31).optional(),
  plage: z.string().regex(/^[A-Z]{1,3}[1-9]\d{0,4}:[A-Z]{1,3}[1-9]\d{0,4}$/).optional(),
  synthese: z.strictObject({ colonne: Lettres, operation: z.enum(OPERATIONS_SYNTHESE) }).optional(),
})
export type EntreeLireTableau = z.infer<typeof EntreeLireTableau>

/** Refus de `lire_tableau` rendus au modèle (§ 12) ; `non_implemente` : bouchon de l'étape Contrat. */
export const REFUS_LIRE_TABLEAU = ['source_illisible', 'plage_invalide', 'trop_de_cellules', 'trop_de_lectures', 'non_implemente'] as const
export type RefusLireTableau = (typeof REFUS_LIRE_TABLEAU)[number]

/** § 22 : entrée de la commande `retirerFichierChat`. `fichier` est un rang `F<n>`, jamais un nom ni un chemin. */
export const EntreeRetirerFichierChat = z.strictObject({ conversation: ConvId, fichier: FichierId })
export type EntreeRetirerFichierChat = z.infer<typeof EntreeRetirerFichierChat>
