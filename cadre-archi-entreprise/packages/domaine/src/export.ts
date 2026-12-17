import { z } from 'zod'
import { TYPES_OBJET } from './id.ts'

/** Export complet du référentiel (L4-E06-F01, RG-TRV-02) : règles pures du contenu, des chemins et du manifeste de l'archive. */

export const FORMAT_EXPORT = 'cadre-export'
export const VERSION_FORMAT_EXPORT = 1
/**
 * Version du modèle de données : nombre d'étapes de migration connues (`ETAPES_MIGRATION` de l'adaptateur `fichiers`, égalité vérifiée par un test).
 * À incrémenter avec chaque étape de migration ajoutée. Écrite dans le manifeste, elle sert au chargement d'un jeu de données (RG-CHG-05).
 */
export const VERSION_MODELE = 13

/** Dossier de chaque type d'objet indexé (même table que l'adaptateur `fichiers`, vérifiée par un test). */
export const DOSSIER_EXPORT_PAR_TYPE = {
  initiative: 'initiatives',
  decision: 'decisions',
  regle: 'regles',
  gap: 'gaps',
  enjeu: 'enjeux',
  capacite: 'capacites',
  application: 'applications',
  nc: 'nc',
  instance: 'instances',
  exercice: 'exercices',
  technologie: 'technologies',
  idee: 'idees',
  donnee_maitre: 'donnees-maitres',
} as const satisfies Record<(typeof TYPES_OBJET)[number], string>

/** Documents écrits une fois, hors index (L4-E08) : comptés avec les objets. */
export const DOSSIER_EXPORT_DOCUMENTS = { cliche: 'cliches' } as const

/** Catégories comptées dans le manifeste : les types indexés, puis les clichés (snapshots d'exercice). */
export const CATEGORIES_EXPORT = [...TYPES_OBJET, 'cliche'] as const
export type CategorieExport = (typeof CATEGORIES_EXPORT)[number]

const DOSSIER_PAR_CATEGORIE: Readonly<Record<CategorieExport, string>> = { ...DOSSIER_EXPORT_PAR_TYPE, ...DOSSIER_EXPORT_DOCUMENTS }

/** Liste blanche des dossiers de premier niveau parcourus : tout le reste du répertoire (index, journaux, fichiers cachés) reste dehors. */
export const DOSSIERS_ARCHIVE: readonly string[] = [
  ...CATEGORIES_EXPORT.map((c) => DOSSIER_PAR_CATEGORIE[c]),
  '_historique', '_corbeille', 'documents', 'parametrage', 'ideation', 'rapprochement',
]

/** Fichiers de `parametrage/` qui ne quittent jamais le référentiel : données personnelles minimales (identifiant et dates de visite du Flash, LLD flash-profil 2.5). */
export const FICHIERS_NON_EXPORTES: readonly string[] = ['parametrage/visites.json', 'parametrage/idees-passees.json', 'parametrage/correspondance-personnes.json']

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._()+@ -]{0,199}$/
/** Nom admis pour un dossier ou un fichier sous un dossier de la liste blanche. */
export const segmentExportValide = (nom: string): boolean => SEGMENT.test(nom) && !nom.includes('..')
const PROFONDEUR_MAX = 6
const LONGUEUR_MAX = 400

/**
 * Un chemin d'archive est relatif, sous un dossier de la liste blanche, composé de segments d'un alphabet sûr (pas de `..`, de `/` de tête,
 * d'antislash, de caractère de contrôle, de fichier caché), et ne finit pas par `.tmp` (écriture en cours).
 */
export const cheminExportValide = (chemin: string): boolean => {
  if (chemin.length === 0 || chemin.length > LONGUEUR_MAX || chemin.includes('..')) return false
  const segments = chemin.split('/')
  if (segments.length < 2 || segments.length > PROFONDEUR_MAX) return false
  const [dossier] = segments
  if (dossier === undefined || !DOSSIERS_ARCHIVE.includes(dossier)) return false
  if (chemin.endsWith('.tmp') || FICHIERS_NON_EXPORTES.includes(chemin)) return false
  return segments.slice(1).every((s) => SEGMENT.test(s))
}

/** Racine unique de l'archive : l'extraction ne répand rien dans le dossier courant. */
export const racineArchive = (date: string): string => `cadre-export-${date}`
export const nomArchive = (date: string): string => `${racineArchive(date)}.zip`

export const EmpreinteFichier = z.object({
  chemin: z.string().min(1).max(LONGUEUR_MAX),
  taille: z.number().int().min(0),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
})
export type EmpreinteFichier = z.infer<typeof EmpreinteFichier>

export const Manifeste = z.object({
  format: z.literal(FORMAT_EXPORT),
  versionFormat: z.literal(VERSION_FORMAT_EXPORT),
  /** Version du modèle de données de l'instance qui a exporté (`VERSION_MODELE`). */
  versionModele: z.number().int().min(0),
  genereLe: z.string().min(10).max(40),
  generePar: z.string().min(1).max(200),
  /** Objets par type (les types indexés et les clichés), zéro compris. */
  objets: z.record(z.enum(CATEGORIES_EXPORT), z.number().int().min(0)),
  totalObjets: z.number().int().min(0),
  /** Fichiers de pièces jointes et versions d'historique, hors objets courants. */
  pieces: z.number().int().min(0),
  versionsHistorique: z.number().int().min(0),
  /** Fichiers laissés dehors pour un nom hors de l'alphabet admis (nombre seulement, jamais les noms). */
  ignores: z.number().int().min(0),
  fichiers: z.array(EmpreinteFichier),
})
export type Manifeste = z.infer<typeof Manifeste>

/**
 * Lecture d'un manifeste importé : versions ouvertes (le contrôle de compatibilité est une règle, `compatibilite`),
 * `versionModele` absent pour un export d'avant (nul).
 */
export const ManifesteLu = Manifeste.extend({
  versionFormat: z.number().int().min(1),
  versionModele: z.number().int().min(0).nullable().default(null),
  /** Un export d'avant un nouveau type (ex. les données maîtres) ne le compte pas : les types absents valent zéro. */
  objets: z.partialRecord(z.enum(CATEGORIES_EXPORT), z.number().int().min(0)),
})
export type ManifesteLu = z.infer<typeof ManifesteLu>

/** Un objet courant est `<dossier de type>/<ID>.md` ; les fichiers d'autres dossiers (historique, pièces) n'y comptent pas. */
export const compterObjets = (chemins: readonly string[]): Record<CategorieExport, number> => {
  const compte = Object.fromEntries(CATEGORIES_EXPORT.map((c) => [c, 0])) as Record<CategorieExport, number>
  for (const chemin of chemins) {
    const segments = chemin.split('/')
    if (segments.length !== 2 || !(segments[1] ?? '').endsWith('.md')) continue
    const categorie = CATEGORIES_EXPORT.find((c) => DOSSIER_PAR_CATEGORIE[c] === segments[0])
    if (categorie !== undefined) compte[categorie] += 1
  }
  return compte
}

const sous = (chemins: readonly string[], dossier: string): number => chemins.filter((c) => c.startsWith(`${dossier}/`)).length

/** Manifeste de l'archive, calculé à partir des fichiers réellement archivés (tri stable par chemin). Fonction pure. */
export const construireManifeste = (entree: {
  readonly genereLe: string
  readonly generePar: string
  readonly fichiers: readonly EmpreinteFichier[]
  readonly ignores: number
}): Manifeste => {
  const fichiers = [...entree.fichiers].sort((a, b) => {
    if (a.chemin < b.chemin) return -1
    if (a.chemin > b.chemin) return 1
    return 0
  })
  const chemins = fichiers.map((f) => f.chemin)
  const objets = compterObjets(chemins)
  return {
    format: FORMAT_EXPORT,
    versionFormat: VERSION_FORMAT_EXPORT,
    versionModele: VERSION_MODELE,
    genereLe: entree.genereLe,
    generePar: entree.generePar,
    objets,
    totalObjets: Object.values(objets).reduce((s, n) => s + n, 0),
    pieces: sous(chemins, 'documents'),
    // Les compagnons de notes (`<version>.note.yaml`) accompagnent une version : ils ne sont pas des versions (UX-E04-F03).
    versionsHistorique: chemins.filter((c) => c.startsWith('_historique/') && !c.endsWith('.note.yaml')).length,
    ignores: entree.ignores,
    fichiers,
  }
}
