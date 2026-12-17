import { z } from 'zod'
import { Lien } from '../liens.ts'
import { InstanceId } from '../id.ts'
import { DateIso } from '../temps.ts'

/** Identifiant de personne issu de l'IdP (`a.durand`) : texte non vide, sans espace de bord. */
export const Personne = z.string().trim().min(1)

/**
 * Trace commune d'un champ saisi (UX-E32-F01) : qui, quand, et d'où venait la valeur validée (une personne, l'assistant, un import, le chiffrage).
 * Posée par le code à l'écriture, jamais lue dans l'entrée du client ni dans la sortie du modèle.
 */
export const ORIGINES_SAISIE = ['personne', 'assistant', 'import', 'chiffrage'] as const
export const OrigineSaisie = z.enum(ORIGINES_SAISIE)
export type OrigineSaisie = z.infer<typeof OrigineSaisie>
export const TraceSaisie = z.strictObject({ par: Personne, le: DateIso, origine: OrigineSaisie.default('personne') })
export type TraceSaisie = z.infer<typeof TraceSaisie>

/** Identifiant opaque d'annuaire (oid, sub) : sans espace ni séparateur, 128 caractères au plus. */
export const IdAnnuaire = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._@-]*$/).max(128)

/**
 * Personne désignée (porteur, responsable) : un texte libre (comme avant) ou une référence d'annuaire `{ annuaire: id }` (TECH-E02-F09).
 * Pour comparer, trier, chercher ou exporter, on utilise le nom affiché (`nomPersonneDesignee`).
 */
export const personneDesignee = (max?: number) =>
  z.union([max === undefined ? z.string().trim().min(1) : z.string().trim().min(1).max(max), z.strictObject({ annuaire: IdAnnuaire })])
export const PersonneDesignee = personneDesignee()
export type PersonneDesignee = z.infer<typeof PersonneDesignee>

/** Identifiant d'annuaire d'une personne désignée, nul pour un texte libre. */
export const idAnnuaireDesigne = (p: PersonneDesignee | null | undefined): string | null => (p !== null && p !== undefined && typeof p === 'object' ? p.annuaire : null)

/** Identifiant lisible : au moins deux mots en minuscules séparés par `.`, `_` ou `-` (`dr.lacroix`, `p.morel` ; `u-ines`, identifiant technique, n’en est pas un). Un texte avec espace ou majuscule, `systeme` ou un identifiant opaque n'en est pas un. */
const IDENTIFIANT_NOMINATIF = /^(?!u[._-])[a-z]+(?:[._-][a-z]{2,})+$/
const majuscule = (mot: string): string => (mot.length === 1 ? `${mot.toUpperCase()}.` : `${mot.charAt(0).toUpperCase()}${mot.slice(1)}`)

/** Nom lisible déduit d'un identifiant (`dr.lacroix` → `Dr Lacroix`, `p.morel` → `P. Morel`) ; `undefined` si l'identifiant n'a pas cette forme. Pur : n'invente rien. */
export const nomDepuisIdentifiant = (id: string): string | undefined =>
  IDENTIFIANT_NOMINATIF.test(id) ? id.split(/[._-]/).map(majuscule).join(' ') : undefined

/** Nom affiché : le texte libre, ou le nom de l'annuaire (repli sur l'id). Un identifiant sans nom connu se lit à défaut `P. Morel`. Nul si la personne est absente. */
export const nomPersonneDesignee = (p: PersonneDesignee | null | undefined, noms: Readonly<Record<string, { readonly nom: string }>> = {}): string | null =>
  p === null || p === undefined ? null : typeof p === 'string' ? (noms[p]?.nom ?? nomDepuisIdentifiant(p) ?? p) : (noms[p.annuaire]?.nom ?? nomDepuisIdentifiant(p.annuaire) ?? p.annuaire)

/**
 * Personne désignée posée par le code pour l'utilisateur qui fait le geste (décideur d'une clôture ou d'un snapshot acté) : forme annuaire quand son
 * identifiant suit le motif d'`IdAnnuaire` (le nom se retrouve par la correspondance sub → oid), sinon texte libre.
 */
export const designeeAuteur = (id: string): PersonneDesignee => (IdAnnuaire.safeParse(id).success ? { annuaire: id } : id)

/** Texte ou identifiant d'annuaire, sans résolution du nom : pour les usages qui comparent à un identifiant (destinataires de notification). */
export const referencePersonneDesignee = (p: PersonneDesignee | null | undefined): string | null =>
  p === null || p === undefined ? null : typeof p === 'string' ? p : p.annuaire

/** Vrai si la personne désignée est l'utilisateur, connu par ses identifiants (`id` de session, `idAnnuaire` s'il diffère) : texte libre égal à l'un d'eux, ou forme annuaire portant l'un d'eux. */
export const estPersonneDesignee = (p: PersonneDesignee | null | undefined, ...ids: readonly (string | undefined)[]): boolean => {
  const ref = referencePersonneDesignee(p)
  return ref !== null && ids.includes(ref)
}

/**
 * Lien externe : https seulement, hôte non vide, sans identifiants, espace, caractère de contrôle ni barre oblique inverse dans l'hôte, 2 000 caractères
 * au plus (RG-MEP-014). Cadre ne le télécharge jamais.
 */
export const UrlHttps = z
  .string()
  .max(2000)
  .regex(/^https:\/\/[^\s\p{Cc}/?#@:\\]+(?::\d{1,5})?(?:[/?#][^\s\p{Cc}]*)?$/u, { message: 'url_invalide' })
export type UrlHttps = z.infer<typeof UrlHttps>

/**
 * Types de documents de gouvernance d'une initiative (vivent ici pour que `checklist-mep.ts` et `mises-en-production.ts` s'y réfèrent sans cycle).
 * `pv_recette` et `retour_arriere` (UX-E37) ne comptent que par la checklist du comité : ils ne sont pas dans `TYPES_DOCUMENT_MEP`.
 */
export const TYPES_DOCUMENT_GOUVERNANCE = ['cadrage', 'hld', 'securite', 'conformite', 'pv_recette', 'retour_arriere'] as const
export const TypeDocumentGouvernance = z.enum(TYPES_DOCUMENT_GOUVERNANCE)
export type TypeDocumentGouvernance = z.infer<typeof TypeDocumentGouvernance>

const texteNonVide = z.string().trim().min(1)

export const Commentaire = z.strictObject({
  auteur: Personne,
  date: DateIso,
  /** `manuel`, ou l'ID de la revue dont la transcription est la source. */
  source: z.union([z.literal('manuel'), InstanceId]),
  texte: texteNonVide,
  /** Badge « Architecte » ou « Gouvernance » d'un commentaire d'idée (UX-E17) : posé par `commenterIdee` d'après les rôles de l'auteur ; absent ailleurs. */
  role: z.enum(['architecte', 'gouvernance']).optional(),
})
export type Commentaire = z.infer<typeof Commentaire>

/** Chemin relatif sous `documents/`, sans remontée de répertoire ni chemin absolu. */
export const CheminPieceJointe = z
  .string()
  .regex(/^documents\/[^\\\0]+$/)
  .refine((c) => !c.split('/').some((s) => s === '..' || s === '.' || s === ''), { message: 'chemin_interdit' })

export const PieceJointe = z.strictObject({
  nom: texteNonVide,
  chemin: CheminPieceJointe,
  type: z.string().min(1).optional(),
  ajoutePar: Personne,
  date: DateIso,
})
export type PieceJointe = z.infer<typeof PieceJointe>

/** Champs communs à tous les types (les quatre dates/auteurs sont gérés par l'outil). */
export const champsCommuns = {
  titre: texteNonVide,
  tags: z.array(z.string().min(1)).default([]),
  creeLe: DateIso,
  creePar: Personne,
  modifieLe: DateIso,
  modifiePar: Personne,
  liens: z.array(Lien).default([]),
  commentaires: z.array(Commentaire).default([]),
  piecesJointes: z.array(PieceJointe).default([]),
  /** Corps markdown (justification, compte rendu…), séparé de l'en-tête par l'adaptateur `fichiers`. */
  corps: z.string().default(''),
} as const
