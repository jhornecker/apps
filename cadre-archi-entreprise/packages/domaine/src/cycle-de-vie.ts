import { z } from 'zod'
import { err, ok, type Result } from './result.ts'
import { AppId, TecId } from './id.ts'
import { DateIso, Instant, type DateIso as DateIsoT } from './temps.ts'
import { Personne } from './objets/commun.ts'
import { CycleTechnologie, DatesVersion, DerniereVersion, ProduitEndoflife, type Technologie, type VersionTechnologie } from './objets/technologie.ts'

// Synchronisation avec endoflife.date (UX-E10-F05 ; LLD docs/lld/UX-E10-F05.md). Fonctions pures : aucune I/O, date du jour en paramètre.

/** Erreurs du port `SourceCycleDeVie` (codes neutres). */
export const ErreurSourceCycleDeVie = z.enum(['indisponible', 'produit_inconnu', 'reponse_invalide', 'desactive'])
export type ErreurSourceCycleDeVie = z.infer<typeof ErreurSourceCycleDeVie>

/** Une version telle que la source la décrit, traduite (LLD N5-5). */
export const CycleSource = z.strictObject({ cycle: CycleTechnologie, ...DatesVersion.shape })
export type CycleSource = z.infer<typeof CycleSource>

/** Taille maximale d'une réponse : au-delà, rejetée entière. */
export const MAX_CYCLES_SOURCE = 500

const DateOuBooleen = z.union([DateIso, z.boolean()]).nullable().optional()

/** Une ligne de la réponse publique `GET /api/<produit>.json` ; les champs inconnus sont ignorés. */
const LigneEndoflife = z.object({
  cycle: z.union([z.string().min(1).max(40), z.number()]),
  releaseDate: DateIso.nullable().optional(),
  eol: DateOuBooleen,
  support: DateOuBooleen,
  extendedSupport: DateOuBooleen,
  lts: DateOuBooleen,
  latest: z.union([z.string().max(40), z.number()]).nullable().optional(),
})
export const ReponseEndoflife = z.array(LigneEndoflife).max(MAX_CYCLES_SOURCE)

const date = (v: string | boolean | null | undefined): string | null => (typeof v === 'string' ? v : null)

/**
 * Valide et traduit une réponse de la source (RG-EOL-03, LLD N5-5) : une date est prise telle quelle ; `true` ou `false` donnent une date
 * nulle, et pour la fin de sécurité (`eol`) posent « sans calendrier ». `lts` vrai ou daté → vrai. Une réponse invalide (forme, date, cycle
 * hors motif, cycle en double) est rejetée entière.
 */
export const lireReponseEndoflife = (brut: unknown): Result<CycleSource[], 'reponse_invalide'> => {
  const lu = ReponseEndoflife.safeParse(brut)
  if (!lu.success) return err('reponse_invalide')
  const cycles: CycleSource[] = []
  for (const l of lu.data) {
    const cycle = CycleTechnologie.safeParse(String(l.cycle))
    if (!cycle.success || cycles.some((c) => c.cycle === cycle.data)) return err('reponse_invalide')
    const derniere = l.latest === null || l.latest === undefined ? null : DerniereVersion.safeParse(String(l.latest))
    cycles.push({
      cycle: cycle.data,
      sortie: l.releaseDate ?? null,
      finSupportActif: date(l.support),
      finSecurite: date(l.eol),
      supportEtendu: date(l.extendedSupport),
      lts: l.lts === true || typeof l.lts === 'string',
      derniereVersion: derniere?.success === true ? derniere.data : null,
      sansCalendrier: typeof l.eol === 'boolean',
    })
  }
  return ok(cycles)
}

export const ChampVersion = z.enum(['sortie', 'finSupportActif', 'finSecurite', 'supportEtendu', 'lts', 'derniereVersion', 'sansCalendrier'])
export type ChampVersion = z.infer<typeof ChampVersion>
const CHAMPS_VERSION = ChampVersion.options

const ValeurChamp = z.union([z.string(), z.boolean()]).nullable()

export const ChangementVersion = z.strictObject({
  technologie: TecId,
  cycle: CycleTechnologie,
  champ: ChampVersion,
  avant: ValeurChamp,
  apres: ValeurChamp,
  /** Vrai : seule la valeur de la source d'une version corrigée à la main a changé (la valeur retenue reste). */
  surValeurSource: z.boolean(),
  /** Le changement fait passer « à revoir » les applications (RG-EOL-07). */
  signal: z.boolean(),
  applications: z.array(AppId),
})
export type ChangementVersion = z.infer<typeof ChangementVersion>

/** RG-EOL-07 : fin de sécurité, fin du support actif ou « sans calendrier » effectifs ; jamais la dernière version, jamais la valeur de la source seule. */
export const changementSignale = (champ: ChampVersion, surValeurSource: boolean): boolean =>
  !surValeurSource && (champ === 'finSecurite' || champ === 'finSupportActif' || champ === 'sansCalendrier')

export type ResultatSynchronisation = {
  readonly technologie: Technologie
  readonly changements: readonly Omit<ChangementVersion, 'applications'>[]
  /** Cycles de la source signalés, jamais ajoutés (F05 Q3, LLD N5-3). */
  readonly nouvellesVersions: readonly string[]
}

const dates = (c: CycleSource): DatesVersion => ({
  sortie: c.sortie, finSupportActif: c.finSupportActif, finSecurite: c.finSecurite, supportEtendu: c.supportEtendu, lts: c.lts, derniereVersion: c.derniereVersion, sansCalendrier: c.sansCalendrier,
})

const ecarts = (tech: string, cycle: string, avant: DatesVersion, apres: DatesVersion, surValeurSource: boolean): Omit<ChangementVersion, 'applications'>[] =>
  CHAMPS_VERSION.flatMap((champ) =>
    avant[champ] === apres[champ] ? [] : [{ technologie: tech as TecId, cycle, champ, avant: avant[champ], apres: apres[champ], surValeurSource, signal: changementSignale(champ, surValeurSource) }])

/** Nouvelles versions signalées (LLD N5-3) : absentes du catalogue et sorties après la plus récente cataloguée datée ; sans date au catalogue, la plus récente de la source. */
const nouvelles = (tech: Technologie, cycles: readonly CycleSource[]): string[] => {
  const connus = new Set(tech.versions.map((v) => v.cycle))
  const sorties = tech.versions.map((v) => v.sortie ?? v.valeurSource?.sortie ?? null).filter((s): s is string => s !== null)
  const absents = cycles.filter((c) => !connus.has(c.cycle))
  if (sorties.length > 0) {
    const max = sorties.reduce((a, b) => (a > b ? a : b))
    return absents.filter((c) => c.sortie !== null && c.sortie > max).map((c) => c.cycle)
  }
  const recente = cycles.toSorted((a, b) => (b.sortie ?? '').localeCompare(a.sortie ?? ''))[0]
  return recente !== undefined && !connus.has(recente.cycle) ? [recente.cycle] : []
}

/**
 * Synchronise une technologie avec les cycles lus (RG-EOL-04) : versions `endoflife` mises à jour ; version corrigée à la main : seule
 * `valeurSource` ; version manuelle sans source : intacte. `synchroniseeLe` n'est posé que sur une version changée (idempotence).
 */
export const synchroniserTechnologie = (tech: Technologie, cycles: readonly CycleSource[], jour: DateIsoT): ResultatSynchronisation => {
  const changements: Omit<ChangementVersion, 'applications'>[] = []
  const versions = tech.versions.map((v): VersionTechnologie => {
    const source = cycles.find((c) => c.cycle === v.cycle)
    if (source === undefined) return v
    if (v.source === 'endoflife') {
      const e = ecarts(tech.id, v.cycle, v, dates(source), false)
      if (e.length === 0) return v
      changements.push(...e)
      return { ...v, ...dates(source), synchroniseeLe: jour }
    }
    if (v.valeurSource === null) return v
    const e = ecarts(tech.id, v.cycle, v.valeurSource, dates(source), true)
    if (e.length === 0) return v
    changements.push(...e)
    return { ...v, valeurSource: dates(source), synchroniseeLe: jour }
  })
  return { technologie: changements.length === 0 ? tech : { ...tech, versions }, changements, nouvellesVersions: nouvelles(tech, cycles) }
}

export const ProduitLu = z.strictObject({ produit: ProduitEndoflife, statut: z.enum(['lu', 'erreur']), code: ErreurSourceCycleDeVie.nullable() })
export type ProduitLu = z.infer<typeof ProduitLu>

export const MAX_CHANGEMENTS_JOURNAL = 500
export const MAX_JOURNAUX_SYNCHRONISATION = 20

/** Journal d'un passage (RG-EOL-06) : produits lus ou en erreur, changements avec les applications concernées, nouvelles versions signalées. */
export const JournalSynchronisation = z.strictObject({
  le: Instant,
  par: Personne,
  produits: z.array(ProduitLu).max(MAX_CYCLES_SOURCE),
  changements: z.array(ChangementVersion).max(MAX_CHANGEMENTS_JOURNAL),
  nouvellesVersions: z.array(z.strictObject({ technologie: TecId, produit: ProduitEndoflife, cycle: CycleTechnologie })).max(MAX_CHANGEMENTS_JOURNAL),
})
export type JournalSynchronisation = z.infer<typeof JournalSynchronisation>

/** Contenu de `parametrage/synchronisation-technologies.yaml` : les derniers passages, plus récent en tête. */
export const FichierJournauxSynchronisation = z.strictObject({ journaux: z.array(JournalSynchronisation).max(MAX_JOURNAUX_SYNCHRONISATION).default([]) })

export const FREQUENCE_SYNCHRONISATION_JOURS = 7

/** Passage hebdomadaire dû (LLD N5-4) : aucun passage, ou le dernier date d'au moins `jours` jours. */
export const synchronisationDue = (derniere: string | null, maintenant: string, jours = FREQUENCE_SYNCHRONISATION_JOURS): boolean =>
  derniere === null || Date.parse(maintenant) - Date.parse(derniere) >= jours * 86_400_000

export const EtatSynchronisation = z.strictObject({
  etat: z.enum(['actif', 'inactif']),
  frequenceJours: z.number().int(),
  derniere: JournalSynchronisation.nullable(),
})
export type EtatSynchronisation = z.infer<typeof EtatSynchronisation>
