import { CHAMPS_DATE_SOURCE, datesDeCycleSource, type CycleSource } from './cycle-de-vie.ts'
import { type DatesVersion, type Technologie, type VersionTechnologie } from './objets/technologie.ts'
import { rattachementsAutomatiques } from './rattachement.ts'

// Conversion des données vers le suivi automatique (UX-E43 §6) : fonction pure, jouée par la mise à jour depuis endoflife.date (toutes les technologies ou une seule).

/** Motif posé sur une version saisie avant le suivi automatique et qui diffère de la source. */
export const MOTIF_REPRISE = 'Saisie reprise avant le suivi automatique'

export type RapportConversion = {
  readonly technologie: string
  readonly rattache: string | null
  readonly passeesALaSource: readonly string[]
  readonly devenuesCorrigees: readonly string[]
  readonly laisseesManuelles: readonly string[]
}

/** Une saisie à la main « dit la même chose » que la source : chaque date qu'elle renseigne est celle de la source (une date absente de la saisie n'est pas un désaccord). */
const memeDates = (saisie: DatesVersion, source: DatesVersion): boolean =>
  CHAMPS_DATE_SOURCE.every((c) => {
    const v = saisie[c]
    return v === null || v === false || v === source[c]
  })

/**
 * Convertit une technologie (UX-E43 §6) : rattachement d'office (nom exact et unique, déjà décidé par `rattachementsAutomatiques` : on le reçoit en `produitPose`),
 * puis, si elle est rattachée, ses versions saisies à la main dont le cycle existe dans la source : mêmes dates → suivent la source ; dates différentes →
 * « corrigée » (dates saisies gardées, source à côté, motif, `sourceChangeeLe` : elle entre dans « À traiter ») ; cycle absent de la source → inchangée.
 * Aucune version n'est ajoutée. `cycles` : la source du produit, ou `null` si elle n'a pas pu être lue (rien n'est converti).
 */
export const convertirTechnologie = (tech: Technologie, produitPose: string | null, cycles: readonly CycleSource[] | null, jour: string): { technologie: Technologie; rapport: RapportConversion } => {
  const passees: string[] = []
  const corrigees: string[] = []
  const manuelles: string[] = []
  const rattachee = produitPose === null ? tech : { ...tech, produitEndoflife: produitPose }
  let versions: VersionTechnologie[] = rattachee.versions
  if (rattachee.produitEndoflife !== null && cycles !== null) {
    versions = rattachee.versions.map((v) => {
      if (v.source !== 'manuelle' || v.valeurSource !== null) return v
      const source = cycles.find((c) => c.cycle === v.cycle)
      if (source === undefined) {
        manuelles.push(v.cycle)
        return v
      }
      const dates = datesDeCycleSource(source)
      if (memeDates(v, dates)) {
        passees.push(v.cycle)
        return { ...v, ...dates, source: 'endoflife', motif: null, synchroniseeLe: jour }
      }
      corrigees.push(v.cycle)
      return { ...v, source: 'manuelle', motif: v.motif ?? MOTIF_REPRISE, valeurSource: dates, sourceChangeeLe: jour, synchroniseeLe: jour }
    })
  }
  return {
    technologie: produitPose === null && passees.length === 0 && corrigees.length === 0 ? tech : { ...rattachee, versions },
    rapport: { technologie: tech.id, rattache: produitPose, passeesALaSource: passees, devenuesCorrigees: corrigees, laisseesManuelles: manuelles },
  }
}

/** Produit à poser d'office à chaque technologie (R1), pour la conversion. */
export const produitsAPoser = (technologies: readonly Technologie[], liste: readonly string[] | null): Map<string, string> =>
  new Map(liste === null ? [] : rattachementsAutomatiques(technologies, liste).map((r) => [r.technologie, r.produit]))
