import type { AtterrissageApi, EtatCampagneApi, PeriodeCampagneApi, SynthesePeriodeApi } from '~/utils/exercice-campagnes'
import type { EntreeCloturerCampagne, EntreeCloturerExercice, EntreeReviserResteAFaire } from '~/api/budget.types'
import type { ApercuResteAFaireApi } from '~/utils/fiche-arbitrage'

/**
 * Étape « 3 · Clôturer » (UX-E04-F19) : contrat de `GET /budget/campagnes/:id/cloture` (aperçu de F15 complété en L11) et corps des commandes. Aucune règle :
 * bilan, reste à faire, « et après », droits et empreintes viennent du serveur ; ici on ne fait que nommer les types et composer les corps.
 */

export type PortefeuilleBilanApi = { portefeuille: string; enveloppe: number | null; passe: number; base: number | null; retenu: number; ecart: number | null }
export type BilanCampagneApi = {
  base: number | null
  retenu: number
  ecart: number | null
  portefeuilles: readonly PortefeuilleBilanApi[]
  disponible: number | null
  atterrissage: number | null
  ecartAtterrissage: number | null
  projection: number
}
export type ClotureCampagneApi = { le: string; par: string; snapshot: string; projection: string | null; decision: string; seance: string | null; bilan: BilanCampagneApi }
export type LigneResteAFaireApi = {
  initiative: string
  titre: string
  empreinte: string
  modifiable: boolean
  /** Passé ÷ coût total (0,33 = 33 %), nul sans coût. */
  partPasse: number | null
  apercu: Omit<ApercuResteAFaireApi, 'refus'> | null
}
export type EtApresApi = {
  campagne: string
  periode: PeriodeCampagneApi
  ouverte: boolean
  portefeuilles: readonly string[]
  enveloppes: number | null
  passe: number
  base: number | null
  dejaPris: number
  marge: number | null
  atterrissage: number | null
  depasse: boolean
  /** Montant du dépassement (−marge) quand `depasse`, nul sinon (audit L11, M6). */
  depassement: number | null
}
export type BilanExerciceApi = {
  portefeuilles: readonly { portefeuille: string; enveloppe: number | null; retenu: number; atterrissage: number; ecart: number | null }[]
  reserve: { enveloppe: number; atterrissage: number | null; ecart: number | null } | null
  total: { disponible: number | null; retenu: number; atterrissage: number | null; ecart: number | null }
}
export type ClotureAnnuelleApi = {
  enCours: readonly string[]
  periodes: readonly { campagne: string; portefeuilles: readonly string[]; etat: EtatCampagneApi; projection: number | null; atterrissage: number | null }[]
  definitif: boolean
  jamaisOuvertes: readonly PeriodeCampagneApi[]
  bilan: BilanExerciceApi
}
export type ApercuClotureApi = {
  synthese: SynthesePeriodeApi
  bilan: BilanCampagneApi
  fige: boolean
  cloture: ClotureCampagneApi | null
  aRevoir: readonly LigneResteAFaireApi[]
  etApres: EtApresApi | null
  annuelle: ClotureAnnuelleApi | null
  atterrissage: AtterrissageApi
  empreinte: string
  droits: { cloturer: boolean; creerSeance: boolean }
}

/** Entrée de `cloturerCampagne` (période) ou `cloturerExercice` (annuelle) : la séance et le motif sont omis quand ils sont vides. */
export function corpsCloture(cible: { campagne: string }, empreinte: string, titre: string, seance: string, motif: string): EntreeCloturerCampagne
export function corpsCloture(cible: { exercice: string }, empreinte: string, titre: string, seance: string, motif: string): EntreeCloturerExercice
export function corpsCloture(cible: { campagne: string } | { exercice: string }, empreinte: string, titre: string, seance: string, motif: string): EntreeCloturerCampagne | EntreeCloturerExercice {
  const suite = { empreinte, titre, ...(seance === '' ? {} : { seance }), ...(motif.trim() === '' ? {} : { motif: motif.trim() }) }
  return 'campagne' in cible ? { campagne: cible.campagne, ...suite } : { exercice: cible.exercice, ...suite }
}

/** Corps de `reviserResteAFaire` depuis une ligne de l'aperçu de clôture et la valeur changée (F19 : chaque changement est une revue). */
export const corpsRevue = (
  l: LigneResteAFaireApi, exercice: string, campagne: string, changement: { resteAFaire?: number; dureeRestante?: number; featuresLivreesPct?: number | null },
): EntreeReviserResteAFaire | null => {
  const a = l.apercu
  if (a === null) return null
  return {
    id: l.initiative, empreinte: l.empreinte, exercice, campagne,
    resteAFaire: changement.resteAFaire ?? a.resteAFaire, dureeRestante: changement.dureeRestante ?? a.dureeRestante,
    featuresLivreesPct: changement.featuresLivreesPct === undefined ? a.featuresLivreesPct : changement.featuresLivreesPct,
  }
}
