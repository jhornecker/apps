import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'
import type { Horloge } from '@cadre/application'
import { IniId } from '@cadre/domaine'
import { sousRacine } from './chemins.ts'
import { DepotFichiers } from './depot-fichiers.ts'
import { analyser } from './format.ts'

/** Ce que la migration a fait d'un objet : codes neutres, jamais de contenu. */
export const ACTIONS_JOURNAL = ['modifie', 'renomme', 'ignore', 'erreur', 'a_saisir'] as const
export type ActionJournal = (typeof ACTIONS_JOURNAL)[number]
export type EntreeJournal = { readonly etape: string; readonly id: string; readonly action: ActionJournal; readonly detail: string }

export type ContexteMigration = { readonly racine: string; readonly depot: DepotFichiers; readonly aBlanc: boolean; readonly auteur: string }

/** Une étape de migration : idempotente, journalise chaque objet qu'elle regarde, n'écrit rien à blanc. */
export type EtapeMigration = { readonly code: string; readonly appliquer: (contexte: ContexteMigration) => Promise<readonly EntreeJournal[]> }

export type RapportMigration = {
  readonly version: 1
  readonly date: string
  readonly aBlanc: boolean
  readonly entrees: readonly EntreeJournal[]
  readonly resume: Readonly<Record<ActionJournal, number>>
  /** Chemin du journal écrit (nul à blanc). */
  readonly fichierJournal: string | null
}

const NOM_INITIATIVE = /^(INI-\d{3,})\.md$/
/** Clés ajoutées à l'initiative par le lot 4 : un fichier qui en manque une est réécrit une fois (valeurs par défaut). */
const CLES_LOT_4 = ['portefeuille', 'origine', 'date_souhaitee', 'lots', 'compteur_lots'] as const

const entete = (texte: string): Record<string, unknown> | null => {
  const normalise = texte.replace(/\r\n/g, '\n')
  if (!normalise.startsWith('---\n')) return null
  const fin = normalise.indexOf('\n---\n', 3)
  if (fin === -1) return null
  try {
    const brut: unknown = parse(normalise.slice(4, fin + 1), { schema: 'core' })
    return brut !== null && typeof brut === 'object' && !Array.isArray(brut) ? (brut as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * L4-E01 : `roadmaps` → `origine`, et ajout des clés `portefeuille`, `date_souhaitee`, `lots`, `compteur_lots` aux initiatives.
 * Le portefeuille n'est jamais deviné : il est « à saisir ». La réécriture passe par le dépôt (atomique, historique, auteur `migration`).
 */
export const etapeInitiatives: EtapeMigration = {
  code: 'initiatives',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const dossier = sousRacine(racine, 'initiatives')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const noms = (await readdir(dossier, { withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() || e.isSymbolicLink()).map((e) => e.name).sort()
    for (const nom of noms) {
      const m = NOM_INITIATIVE.exec(nom)
      const id = IniId.safeParse(m?.[1])
      if (!id.success) continue
      const chemin = sousRacine(racine, 'initiatives', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      if (brut === null) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: 'en_tete_illisible' })
        continue
      }
      const manquantes = CLES_LOT_4.filter((c) => !(c in brut))
      const aRoadmaps = 'roadmaps' in brut
      const lu = analyser(texte)
      if (!lu.ok) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: 'schema_invalide' })
        continue
      }
      if (lu.valeur.type === 'initiative' && lu.valeur.portefeuille === null) entrees.push({ etape: 'initiatives', id: id.data, action: 'a_saisir', detail: 'portefeuille' })
      if (manquantes.length === 0 && !aRoadmaps) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'ignore', detail: 'deja_migree' })
        continue
      }
      const detail = [
        ...(aRoadmaps ? [lu.valeur.type === 'initiative' && lu.valeur.origine !== null && !('origine' in brut) ? `roadmaps_vers_origine:${lu.valeur.origine}` : 'roadmaps_retire'] : []),
        ...(manquantes.length > 0 ? [`cles_ajoutees:${manquantes.join(',')}`] : []),
      ].join(' ')
      if (!aBlanc) {
        const ecrit = await depot.ecrire(lu.valeur, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape: 'initiatives', id: id.data, action: 'modifie', detail })
    }
    return entrees
  },
}

/** Étapes dans l'ordre d'exécution. L4-E07, L4-E08 et L4-E10 y ajoutent la leur (décisions et instances, scénarios « référence », cycle de validation). */
export const ETAPES_MIGRATION: readonly EtapeMigration[] = [etapeInitiatives]

const resumer = (entrees: readonly EntreeJournal[]): Record<ActionJournal, number> =>
  Object.fromEntries(ACTIONS_JOURNAL.map((a) => [a, entrees.filter((e) => e.action === a).length])) as Record<ActionJournal, number>

/** Écrit le journal dans `_migrations/` (atomique) : un nom par passage, jamais d'écrasement. */
const ecrireJournal = async (racine: string, rapport: Omit<RapportMigration, 'fichierJournal'>): Promise<string> => {
  const dossier = sousRacine(racine, '_migrations')
  if (dossier === null) throw new Error('chemin_refuse')
  await mkdir(dossier, { recursive: true })
  const base = rapport.date.replace(/[:.]/g, '-').slice(0, 19)
  for (let n = 0; ; n++) {
    const chemin = sousRacine(racine, '_migrations', `${base}${n === 0 ? '' : `-${String(n)}`}.json`)
    if (chemin === null) throw new Error('chemin_refuse')
    if (await lstat(chemin).then(() => true, () => false)) continue
    const temporaire = `${chemin}.${randomUUID()}.tmp`
    await writeFile(temporaire, `${JSON.stringify({ ...rapport, fichierJournal: null }, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
    await rename(temporaire, chemin)
    return chemin
  }
}

export type OptionsMigration = {
  readonly aBlanc?: boolean
  readonly auteur?: string
  readonly etapes?: readonly EtapeMigration[]
}

/**
 * Migre un référentiel vers le modèle du lot 4, étape par étape. Idempotent. À blanc, rien n'est écrit (ni fichier, ni historique,
 * ni journal) : le rapport dit ce qui le serait. Un fichier en erreur est laissé intact et la migration continue.
 */
export const migrer = async (racine: string, horloge: Horloge, options: OptionsMigration = {}): Promise<RapportMigration> => {
  const aBlanc = options.aBlanc ?? false
  const depot = new DepotFichiers(racine, horloge)
  const entrees: EntreeJournal[] = []
  for (const etape of options.etapes ?? ETAPES_MIGRATION) {
    entrees.push(...(await etape.appliquer({ racine, depot, aBlanc, auteur: options.auteur ?? 'migration' })))
  }
  const base = { version: 1 as const, date: horloge.maintenant(), aBlanc, entrees, resume: resumer(entrees) }
  const fichierJournal = aBlanc ? null : await ecrireJournal(racine, base)
  return { ...base, fichierJournal }
}
