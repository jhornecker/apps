import { z } from 'zod'
import {
  CATEGORIES_EXPORT, DOSSIER_EXPORT_PAR_TYPE, DOSSIERS_ARCHIVE, VERSION_FORMAT_EXPORT, VERSION_MODELE, cheminExportValide, compterObjets,
  racineArchive, type CategorieExport, type EmpreinteFichier, type ManifesteLu,
} from './export.ts'
import { ClicheId, TYPES_OBJET, schemaIdDuType, type TypeObjet } from './id.ts'
import { err, ok, type Result } from './result.ts'

/**
 * Chargement d'un jeu de données (LLD `chargement-jeu-donnees.md`) : le référentiel est remplacé en entier par le contenu d'un zip.
 * Ce module ne porte que des règles pures (RG-CHG-01 à 09) et des schémas ; aucune lecture de fichier ni de zip.
 */

export const LIMITES_CHARGEMENT = {
  octetsArchive: 48 * 1024 * 1024, // zip reçu
  octetsDecompresses: 256 * 1024 * 1024, // = plafond de l'export
  octetsParFichier: 32 * 1024 * 1024,
  entrees: 50_000,
  ratioCompression: 200, // par entrée : taille décompressée / compressée
  dureeAvantEchangeMs: 120_000,
} as const

export const RAISONS_CHARGEMENT_REFUSE = [
  'indisponible', 'en_cours', 'trop_gros', 'archive_invalide', 'archive_dangereuse',
  'manifeste_absent', 'manifeste_invalide', 'version_plus_recente', 'migration_impossible',
  'jeu_invalide', 'sauvegarde_impossible', 'delai', 'echec_remplacement',
] as const
export const RaisonChargementRefuse = z.enum(RAISONS_CHARGEMENT_REFUSE)
export type RaisonChargementRefuse = z.infer<typeof RaisonChargementRefuse>

/** Motif de rejet d'un fichier (nombre par motif au journal, jamais le nom du fichier). */
export const CODES_REJET = [
  'hors_liste', 'objet_invalide', 'id_incoherent', 'doublon', 'cliche_invalide',
  'parametrage_invalide', 'piece_refusee', 'hors_manifeste', 'absent_du_fichier', 'empreinte',
] as const
export const CodeRejet = z.enum(CODES_REJET)
export type CodeRejet = z.infer<typeof CodeRejet>
export const RejetsJeu = z.partialRecord(CodeRejet, z.number().int().min(0))
export type RejetsJeu = z.infer<typeof RejetsJeu>

/** Nom affiché du zip : écho seulement, jamais un chemin. */
// eslint-disable-next-line no-control-regex -- les caractères de contrôle sont justement ce que le motif refuse
export const NomJeu = z.string().trim().min(5).max(200).regex(/^[^\u0000-\u001f\u007f/\\]+\.zip$/i)
export type NomJeu = z.infer<typeof NomJeu>

/** Ce que devient un chemin du zip (après retrait de la racine). */
export const GENRES_CHEMIN_JEU = ['objet', 'cliche', 'historique', 'corbeille', 'piece', 'parametrage', 'ideation', 'ignore', 'refuse'] as const
export const GenreCheminJeu = z.enum(GENRES_CHEMIN_JEU)
export type GenreCheminJeu = z.infer<typeof GenreCheminJeu>

/** Paramétrage métier chargé depuis le zip ; tout autre fichier de `parametrage/` est ignoré et celui du serveur conservé. */
export const PARAMETRAGE_CHARGE = ['parametrage/portefeuilles.yaml', 'parametrage/notation.yaml', 'parametrage/enjeux.yaml', 'parametrage/ideation.yaml', 'parametrage/personnes.yaml'] as const

/**
 * `parametrage/personnes.yaml` : les personnes citées par le jeu (identifiant, nom, direction), pour que l'écran et l'assistant affichent des noms quand aucun annuaire n'est branché.
 * Jamais d'adresse ni de rôle ; l'annuaire, quand il est actif, a toujours le dernier mot.
 */
export const ParametragePersonnes = z.strictObject({
  personnes: z.array(z.strictObject({ id: z.string().trim().min(1).max(128), nom: z.string().trim().min(1).max(120), direction: z.string().trim().min(1).max(120).nullable().optional() })).max(5000),
})
export type ParametragePersonnes = z.infer<typeof ParametragePersonnes>

/** Lignes de l'aperçu (maquette validée) ; les totaux couvrent toutes les catégories. */
export const TYPES_APERCU_CHARGEMENT = ['application', 'initiative', 'enjeu', 'capacite', 'gap'] as const

const entier = z.number().int().min(0)
export const LigneApercuChargement = z.strictObject({ type: z.enum(TYPES_APERCU_CHARGEMENT), avant: entier, apres: entier })
export type LigneApercuChargement = z.infer<typeof LigneApercuChargement>
export const ApercuChargement = z.strictObject({
  nom: NomJeu,
  taille: entier,
  valide: z.boolean(),
  totalAvant: entier,
  totalApres: entier,
  rejetes: entier,
  lignes: z.array(LigneApercuChargement),
})
export type ApercuChargement = z.infer<typeof ApercuChargement>

/** Extensions admises pour une pièce jointe (liste blanche de `securite.md`). */
const EXTENSIONS_PIECE: readonly string[] = ['docx', 'pptx', 'xlsx', 'pdf', 'md', 'png', 'jpg']

const LONGUEUR_NOM_MAX = 400
const NIVEAUX_MAX = 7 // une racine plus les 6 niveaux d'un chemin d'export

// RG-CHG-01 ------------------------------------------------------------------------------------------------------------------------------

/**
 * Nom d'entrée sûr. Un nom refusé rend l'archive entière dangereuse (`archive_dangereuse`) : chemin absolu, lettre de lecteur, antislash,
 * segment `..` ou `.` (ou vide), caractère de contrôle ou NUL, nom vide, plus de 400 caractères ou 7 niveaux. Un dossier se termine par `/`.
 */
export const nomEntreeSur = (nom: string): boolean => {
  if (nom.length === 0 || nom.length > LONGUEUR_NOM_MAX) return false
  if (nom.startsWith('/') || /^[A-Za-z]:/.test(nom) || nom.includes('\\')) return false
  // eslint-disable-next-line no-control-regex -- les caractères de contrôle et NUL sont justement ce que la règle refuse
  if (/[\u0000-\u001f\u007f]/.test(nom)) return false
  const segments = (nom.endsWith('/') ? nom.slice(0, -1) : nom).split('/')
  if (segments.length > NIVEAUX_MAX) return false
  return segments.every((s) => s !== '' && s !== '.' && s !== '..')
}

// RG-CHG-02 ------------------------------------------------------------------------------------------------------------------------------

/** Entrées sans signification pour le choix de la racine : métadonnées de macOS et fichiers ou dossiers cachés. */
const estAccessoire = (chemin: string): boolean => chemin.startsWith('__MACOSX/') || chemin.split('/').some((s) => s.startsWith('.'))

/**
 * Retire la racine unique commune (`cadre-export-AAAA-MM-JJ/`, `referentiel/`…) ou n'en retire aucune. Rend les chemins dans le même ordre.
 * Deux racines distinctes, ou une racine à côté de fichiers ou de dossiers du référentiel : `archive_invalide`.
 */
export const retirerRacine = (chemins: readonly string[]): Result<readonly string[], { readonly code: 'archive_invalide' }> => {
  const inconnus = new Set<string>()
  let connus = 0
  for (const c of chemins) {
    if (estAccessoire(c)) continue
    const segments = c.split('/')
    const premier = segments[0] ?? ''
    if (segments.length >= 2 && !DOSSIERS_ARCHIVE.includes(premier)) inconnus.add(premier)
    else connus += 1
  }
  if (inconnus.size === 0) return ok([...chemins])
  const [racine] = [...inconnus]
  if (inconnus.size > 1 || connus > 0 || racine === undefined) return err({ code: 'archive_invalide' })
  return ok(chemins.map((c) => (c.startsWith(`${racine}/`) ? c.slice(racine.length + 1) : c)))
}

// RG-CHG-03 ------------------------------------------------------------------------------------------------------------------------------

const DOSSIER_TYPE = new Map<string, TypeObjet>(TYPES_OBJET.map((t) => [DOSSIER_EXPORT_PAR_TYPE[t], t]))

/** Classe un chemin du zip (racine déjà retirée) : ce qu'il devient dans le jeu chargé. */
export const classerCheminJeu = (chemin: string): GenreCheminJeu => {
  const segments = chemin.split('/')
  if (chemin === 'manifeste.yaml' || chemin === 'LISEZMOI.md' || estAccessoire(chemin)) return 'ignore'
  // Fichiers JSON de décisions métier (soutiens, paires de rapprochement UX-E24) : rangés avec le genre `ideation`, comme les soutiens.
  if (chemin === 'ideation/reactions.json' || chemin === 'rapprochement/paires.json') return 'ideation'
  if ((PARAMETRAGE_CHARGE as readonly string[]).includes(chemin)) return 'parametrage'
  if (segments[0] === 'parametrage') return 'ignore'
  if (!cheminExportValide(chemin)) return 'refuse'
  const [dossier, second, troisieme] = segments
  if (dossier === '_historique') return 'historique'
  if (dossier === '_corbeille') return 'corbeille'
  if (dossier === 'cliches') return segments.length === 2 && second !== undefined && second.endsWith('.md') && ClicheId.safeParse(second.slice(0, -3)).success ? 'cliche' : 'refuse'
  if (dossier === 'documents') {
    if (segments.length !== 3 || second === undefined || troisieme === undefined) return 'refuse'
    const extension = troisieme.includes('.') ? (troisieme.split('.').pop() ?? '').toLowerCase() : ''
    // L'ID du dossier suit le motif d'un type d'objet ; la pièce a une extension de la liste blanche.
    const idValide = TYPES_OBJET.some((t) => schemaIdDuType(t).safeParse(second).success)
    return idValide && EXTENSIONS_PIECE.includes(extension) ? 'piece' : 'refuse'
  }
  const type = dossier === undefined ? undefined : DOSSIER_TYPE.get(dossier)
  if (type === undefined || segments.length !== 2 || second === undefined || !second.endsWith('.md')) return 'refuse'
  return schemaIdDuType(type).safeParse(second.slice(0, -3)).success ? 'objet' : 'refuse'
}

// RG-CHG-04 ------------------------------------------------------------------------------------------------------------------------------

const cle = (chemin: string): string => chemin.normalize('NFC').toLowerCase()

/** Chemins en doublon (égaux sans casse ni normalisation Unicode NFC) : chaque occurrence après la première. Protège un système de fichiers insensible à la casse. */
export const doublons = (chemins: readonly string[]): readonly string[] => {
  const vus = new Set<string>()
  const trop: string[] = []
  for (const c of chemins) {
    const k = cle(c)
    if (vus.has(k)) trop.push(c)
    else vus.add(k)
  }
  return trop
}

// RG-CHG-05 ------------------------------------------------------------------------------------------------------------------------------

export type CompatibiliteJeu = 'identique' | 'a_migrer' | 'version_plus_recente'

/** Compatibilité d'un manifeste avec cette instance : plus récent (format ou modèle) refusé ; modèle absent ou plus ancien : à migrer. */
export const compatibilite = (manifeste: Pick<ManifesteLu, 'versionFormat' | 'versionModele'>): CompatibiliteJeu => {
  if (manifeste.versionFormat > VERSION_FORMAT_EXPORT) return 'version_plus_recente'
  if (manifeste.versionModele !== null && manifeste.versionModele > VERSION_MODELE) return 'version_plus_recente'
  return manifeste.versionModele === VERSION_MODELE ? 'identique' : 'a_migrer'
}

// RG-CHG-06 ------------------------------------------------------------------------------------------------------------------------------

const ajouter = (rejets: Partial<Record<CodeRejet, number>>, code: CodeRejet, n = 1): void => {
  rejets[code] = (rejets[code] ?? 0) + n
}

const retenu = (chemin: string): boolean => {
  const genre = classerCheminJeu(chemin)
  return genre !== 'ignore' && genre !== 'refuse'
}

/**
 * Concordance du manifeste et des fichiers retenus (`empreintes` : taille et SHA-256 de chaque fichier retenu). Chaque fichier retenu figure au manifeste
 * avec les mêmes taille et SHA-256 (`hors_manifeste`, `empreinte`) ; chaque fichier retenu du manifeste est présent (`absent_du_fichier`). Les fichiers
 * `ignore` et `refuse` n'entrent pas dans le contrôle. Les `objets` du manifeste doivent égaler le recompte, sinon `manifeste_invalide`.
 */
export const controlerManifeste = (
  manifeste: Pick<ManifesteLu, 'objets' | 'fichiers'>,
  empreintes: readonly EmpreinteFichier[],
): Result<RejetsJeu, { readonly code: 'manifeste_invalide' }> => {
  const declares = new Map(manifeste.fichiers.filter((f) => retenu(f.chemin)).map((f) => [f.chemin, f]))
  const presents = new Set<string>()
  const rejets: Partial<Record<CodeRejet, number>> = {}
  for (const e of empreintes) {
    presents.add(e.chemin)
    const declare = declares.get(e.chemin)
    if (declare === undefined) ajouter(rejets, 'hors_manifeste')
    else if (declare.taille !== e.taille || declare.sha256 !== e.sha256) ajouter(rejets, 'empreinte')
  }
  for (const chemin of declares.keys()) if (!presents.has(chemin)) ajouter(rejets, 'absent_du_fichier')
  const compte = compterObjets(empreintes.map((e) => e.chemin))
  if (CATEGORIES_EXPORT.some((c) => (manifeste.objets[c] ?? 0) !== compte[c])) return err({ code: 'manifeste_invalide' })
  return ok(rejets)
}

// RG-CHG-07 ------------------------------------------------------------------------------------------------------------------------------

export const totalRejets = (rejets: RejetsJeu): number => Object.values(rejets).reduce<number>((s, n) => s + (n ?? 0), 0)

/** Valide si aucun rejet et au moins un objet : un seul rejet bloque le chargement (tout ou rien). */
export const jeuValide = (rejets: RejetsJeu, totalApres: number): boolean => totalRejets(rejets) === 0 && totalApres > 0

// RG-CHG-08 ------------------------------------------------------------------------------------------------------------------------------

const somme = (compte: Readonly<Record<CategorieExport, number>>): number => CATEGORIES_EXPORT.reduce((s, c) => s + compte[c], 0)

/** Aperçu sans effet : lignes des types de la maquette, totaux sur toutes les catégories (clichés compris), `rejetes` = somme des rejets. */
export const apercuChargement = (entree: {
  readonly nom: string
  readonly taille: number
  readonly avant: Readonly<Record<CategorieExport, number>>
  readonly apres: Readonly<Record<CategorieExport, number>>
  readonly rejets: RejetsJeu
}): ApercuChargement => {
  const totalApres = somme(entree.apres)
  return {
    nom: entree.nom,
    taille: entree.taille,
    valide: jeuValide(entree.rejets, totalApres),
    totalAvant: somme(entree.avant),
    totalApres,
    rejetes: totalRejets(entree.rejets),
    lignes: TYPES_APERCU_CHARGEMENT.map((type) => ({ type, avant: entree.avant[type], apres: entree.apres[type] })),
  }
}

// RG-CHG-09 ------------------------------------------------------------------------------------------------------------------------------

/** Nom de la sauvegarde rendue avant un chargement : `cadre-export-AAAA-MM-JJ-avant-chargement.zip`. */
export const nomSauvegardeAvantChargement = (date: string): string => `${racineArchive(date)}-avant-chargement.zip`

