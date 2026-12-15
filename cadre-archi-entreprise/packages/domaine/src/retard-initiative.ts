import { z } from 'zod'
import { finCalendrier } from './calendrier-initiative.ts'
import { trimestreDeDate } from './consolidation.ts'
import { LotIniId } from './id.ts'
import { placementsDeInitiative, type InitiativeDatee } from './lots-dates.ts'
import { indexDe, Trimestre, trimestreDe, type DateIso } from './temps.ts'

// « En retard » d'une initiative (UX-E33-F04, LLD assistant-outils-manquants § 2.4) : une seule règle, celle du serveur. Fonction pure, la date du jour est un paramètre.

export const MOTIFS_RETARD = ['echeance_depassee', 'lot_en_retard'] as const

export const RetardInitiative = z.strictObject({
  enRetard: z.boolean(),
  /** Nul quand l'initiative n'est pas en retard. */
  motif: z.enum(MOTIFS_RETARD).nullable(),
  /** Trimestre où la fin prévue (de l'initiative, ou du lot) est passée : le retard court depuis la fin de ce trimestre. Nul sans retard. */
  depuis: Trimestre.nullable(),
  /** Le lot le plus ancien en retard, pour le motif `lot_en_retard`. */
  lot: LotIniId.optional(),
})
export type RetardInitiative = z.infer<typeof RetardInitiative>

/** Ce que la règle lit d'une initiative. */
export type InitiativeRetard = InitiativeDatee & { readonly dateSouhaitee?: string | null | undefined }

/** Statuts finaux d'une initiative : plus rien n'est attendu d'elle (même définition que l'arbitrage). */
export const STATUTS_FINAUX_INITIATIVE: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

const A_TEMPS: RetardInitiative = { enRetard: false, motif: null, depuis: null }

/**
 * En retard si l'initiative n'est pas dans un statut final et que :
 * - sa fin calculée (`finCalendrier`, début + durée − 1) est antérieure au trimestre du jour : motif `echeance_depassee` ;
 * - ou un lot ni livré ni abandonné a sa fin (trimestre effectif + durée − 1, `placementsDeInitiative`) antérieure au trimestre du jour : motif `lot_en_retard`.
 * L'échéance l'emporte quand les deux jouent. Une initiative sans date, un lot « à dater » ne sont jamais en retard.
 */
export const retardInitiative = (i: InitiativeRetard, aujourdhui: DateIso): RetardInitiative => {
  if (STATUTS_FINAUX_INITIATIVE.has(i.statut)) return A_TEMPS
  const courant = indexDe(trimestreDeDate(aujourdhui))
  const fin = finCalendrier({ demarrage: i.demarrage ?? null, dateSouhaitee: i.dateSouhaitee ?? null, dureeTrimestres: i.dureeTrimestres ?? null })
  if (fin !== null && indexDe(fin) < courant) return { enRetard: true, motif: 'echeance_depassee', depuis: fin }
  if (i.lots.length === 0) return A_TEMPS
  const placements = placementsDeInitiative(i)
  let plusAncien: { lot: LotIniId; fin: number } | null = null
  for (const lot of i.lots) {
    const p = placements[lot.id]
    if (p === undefined || lot.statut === 'livre' || lot.statut === 'abandonne') continue
    const finLot = indexDe(p.debut) + p.duree - 1
    if (finLot < courant && (plusAncien === null || finLot < plusAncien.fin)) plusAncien = { lot: lot.id, fin: finLot }
  }
  return plusAncien === null ? A_TEMPS : { enRetard: true, motif: 'lot_en_retard', depuis: trimestreDe(plusAncien.fin), lot: plusAncien.lot }
}
