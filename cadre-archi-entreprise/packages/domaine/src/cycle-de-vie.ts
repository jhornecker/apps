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
  // Un nombre n'est accepté qu'entier (« 3.10 » lu comme 3.1 perdrait la version) ; sinon la chaîne d'origine.
  cycle: z.union([z.string().min(1).max(40), z.number().int().min(0)]),
  releaseDate: DateIso.nullable().optional(),
  eol: DateOuBooleen,
  support: DateOuBooleen,
  extendedSupport: DateOuBooleen,
  lts: DateOuBooleen,
  latest: z.union([z.string().max(40), z.number()]).nullable().optional(),
})
export const ReponseEndoflife = z.array(LigneEndoflife).max(MAX_CYCLES_SOURCE)

const date = (v: string | boolean | null | undefined): string | null => (typeof v === 'string' ? v : null)

/** Dernière version : une chaîne telle quelle, un nombre entier seulement (un décimal perdrait ses zéros : ignoré). */
const derniere = (v: string | number | null | undefined): string | null => {
  if (v === null || v === undefined || (typeof v === 'number' && !Number.isInteger(v))) return null
  const lu = DerniereVersion.safeParse(String(v))
  return lu.success ? lu.data : null
}

/**
 * Valide et traduit une réponse de la source (RG-EOL-03, LLD N5-5). Une date est prise telle quelle, aucune n'est fabriquée :
 * - `eol` : `true` → fin atteinte, date inconnue (`finAtteinte`, hors support) ; `false` → pas de fin annoncée (`sansCalendrier`) ;
 * - `support`, `extendedSupport` : `true` → en cours, sans date de fin ; `false` → terminé, date inconnue (`supportActifTermine`, `supportEtenduTermine`) ;
 * - `lts` vrai ou daté → vrai.
 * Une réponse invalide (forme, date, cycle hors motif, décimal ou en double) est rejetée entière.
 */
export const lireReponseEndoflife = (brut: unknown): Result<CycleSource[], 'reponse_invalide'> => {
  const lu = ReponseEndoflife.safeParse(brut)
  if (!lu.success) return err('reponse_invalide')
  const cycles: CycleSource[] = []
  for (const l of lu.data) {
    const cycle = CycleTechnologie.safeParse(String(l.cycle))
    if (!cycle.success || cycles.some((c) => c.cycle === cycle.data)) return err('reponse_invalide')
    cycles.push({
      cycle: cycle.data,
      sortie: l.releaseDate ?? null,
      finSupportActif: date(l.support),
      finSecurite: date(l.eol),
      supportEtendu: date(l.extendedSupport),
      lts: l.lts === true || typeof l.lts === 'string',
      derniereVersion: derniere(l.latest),
      sansCalendrier: l.eol === false,
      finAtteinte: l.eol === true,
      supportActifTermine: l.support === false,
      supportEtenduTermine: l.extendedSupport === false,
    })
  }
  return ok(cycles)
}

export const ChampVersion = z.enum(['sortie', 'finSupportActif', 'finSecurite', 'supportEtendu', 'lts', 'derniereVersion', 'sansCalendrier', 'finAtteinte', 'supportActifTermine', 'supportEtenduTermine'])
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

/** RG-EOL-07 : fin de sécurité, fin du support actif, « sans calendrier » ou fin atteinte effectifs ; jamais la dernière version, jamais la valeur de la source seule. */
export const changementSignale = (champ: ChampVersion, surValeurSource: boolean): boolean =>
  !surValeurSource && (champ === 'finSecurite' || champ === 'finSupportActif' || champ === 'sansCalendrier' || champ === 'finAtteinte' || champ === 'supportActifTermine')

export type ResultatSynchronisation = {
  readonly technologie: Technologie
  readonly changements: readonly Omit<ChangementVersion, 'applications'>[]
}

/** Champs de date dont le changement dans la source d'une version corrigée la signale à l'architecte (UX-E43 R4) : ni la dernière version, ni `lts`. */
export const CHAMPS_DATE_SOURCE: readonly ChampVersion[] = ['sortie', 'finSupportActif', 'finSecurite', 'supportEtendu', 'sansCalendrier', 'finAtteinte', 'supportActifTermine', 'supportEtenduTermine']

/** Dates d'un cycle de la source, sans son nom de cycle. */
export const datesDeCycleSource = (c: CycleSource): DatesVersion => ({
  sortie: c.sortie, finSupportActif: c.finSupportActif, finSecurite: c.finSecurite, supportEtendu: c.supportEtendu, lts: c.lts, derniereVersion: c.derniereVersion, sansCalendrier: c.sansCalendrier,
  finAtteinte: c.finAtteinte, supportActifTermine: c.supportActifTermine, supportEtenduTermine: c.supportEtenduTermine,
})

const ecarts = (tech: string, cycle: string, avant: DatesVersion, apres: DatesVersion, surValeurSource: boolean): Omit<ChangementVersion, 'applications'>[] =>
  CHAMPS_VERSION.flatMap((champ) =>
    avant[champ] === apres[champ] ? [] : [{ technologie: tech as TecId, cycle, champ, avant: avant[champ], apres: apres[champ], surValeurSource, signal: changementSignale(champ, surValeurSource) }])

/**
 * Synchronise une technologie avec les cycles lus (RG-EOL-04) : versions `endoflife` mises à jour ; version corrigée à la main : seule
 * `valeurSource`, et `sourceChangeeLe` si une date a changé (UX-E43 R4) ; version manuelle sans source : intacte. Aucune version de la source
 * n'est ajoutée (UX-E43 R2). `synchroniseeLe` n'est posé que sur une version changée (idempotence).
 */
export const synchroniserTechnologie = (tech: Technologie, cycles: readonly CycleSource[], jour: DateIsoT): ResultatSynchronisation => {
  const changements: Omit<ChangementVersion, 'applications'>[] = []
  const versions = tech.versions.map((v): VersionTechnologie => {
    const source = cycles.find((c) => c.cycle === v.cycle)
    if (source === undefined) return v
    if (v.source === 'endoflife') {
      const e = ecarts(tech.id, v.cycle, v, datesDeCycleSource(source), false)
      if (e.length === 0) return v
      changements.push(...e)
      return { ...v, ...datesDeCycleSource(source), synchroniseeLe: jour }
    }
    if (v.valeurSource === null) return v
    const e = ecarts(tech.id, v.cycle, v.valeurSource, datesDeCycleSource(source), true)
    if (e.length === 0) return v
    changements.push(...e)
    const dateChangee = e.some((x) => CHAMPS_DATE_SOURCE.includes(x.champ))
    return { ...v, valeurSource: datesDeCycleSource(source), synchroniseeLe: jour, sourceChangeeLe: dateChangee ? jour : v.sourceChangeeLe }
  })
  return { technologie: changements.length === 0 ? tech : { ...tech, versions }, changements }
}

export const ProduitLu = z.strictObject({ produit: ProduitEndoflife, statut: z.enum(['lu', 'erreur']), code: ErreurSourceCycleDeVie.nullable() })
export type ProduitLu = z.infer<typeof ProduitLu>

export const MAX_CHANGEMENTS_JOURNAL = 500
export const MAX_JOURNAUX_SYNCHRONISATION = 20

/** Journal d'un passage (RG-EOL-06) : produits lus ou en erreur, changements avec les applications concernées, rattachements posés. */
export const JournalSynchronisation = z.strictObject({
  le: Instant,
  par: Personne,
  produits: z.array(ProduitLu).max(MAX_CYCLES_SOURCE),
  changements: z.array(ChangementVersion).max(MAX_CHANGEMENTS_JOURNAL),
  /** Lu et ignoré (UX-E43 R2) : les anciens journaux en portent ; la synchronisation n'en écrit plus. */
  nouvellesVersions: z.array(z.strictObject({ technologie: TecId, produit: ProduitEndoflife, cycle: CycleTechnologie })).max(MAX_CHANGEMENTS_JOURNAL).optional(),
  /** Rattachements posés d'office pendant le passage (UX-E43 R1). */
  rattachements: z.array(z.strictObject({ technologie: TecId, produit: ProduitEndoflife })).max(MAX_CHANGEMENTS_JOURNAL).default([]),
})
export type JournalSynchronisation = z.infer<typeof JournalSynchronisation>

/** Contenu de `parametrage/synchronisation-technologies.yaml` : les derniers passages, plus récent en tête. */
export const FichierJournauxSynchronisation = z.strictObject({ journaux: z.array(JournalSynchronisation).max(MAX_JOURNAUX_SYNCHRONISATION).default([]) })

export const FREQUENCE_SYNCHRONISATION_JOURS = 7

/** Un passage compte (il date la synchronisation) s'il a lu au moins un produit, ou s'il n'avait aucun produit à lire. */
export const passageAbouti = (j: Pick<JournalSynchronisation, 'produits'>): boolean => j.produits.length === 0 || j.produits.some((p) => p.statut === 'lu')

/**
 * Passage hebdomadaire dû (LLD N5-4) : aucun passage, un dernier passage qui n'a lu aucun produit (source indisponible : on réessaie à la
 * vérification suivante), ou un dernier passage d'au moins `jours` jours.
 */
export const synchronisationDue = (derniere: Pick<JournalSynchronisation, 'le' | 'produits'> | null, maintenant: string, jours = FREQUENCE_SYNCHRONISATION_JOURS): boolean =>
  derniere === null || !passageAbouti(derniere) || Date.parse(maintenant) - Date.parse(derniere.le) >= jours * 86_400_000

/**
 * État de la synchronisation (LLD N5-1) : `etat` effectif = l'environnement le permet (`CADRE_ENDOFLIFE`) **et** le réglage de l'outil
 * (`synchronisationAuto`, `parametrage/notation.yaml`) est activé. `verrouille` : désactivée par le déploiement, l'interrupteur ne peut
 * pas l'activer. `erreur` : journal des passages illisible.
 */
export const EtatSynchronisation = z.strictObject({
  etat: z.enum(['actif', 'inactif']),
  verrouille: z.boolean(),
  reglage: z.boolean(),
  frequenceJours: z.number().int(),
  derniere: JournalSynchronisation.nullable(),
  /** Date du dernier passage abouti (UX-E43 R7) ; nulle si aucun, ou si le dernier n'a rien pu lire. */
  aJourLe: DateIso.nullable().default(null),
  erreur: z.enum(['journal_invalide']).nullable(),
})
export type EtatSynchronisation = z.infer<typeof EtatSynchronisation>
