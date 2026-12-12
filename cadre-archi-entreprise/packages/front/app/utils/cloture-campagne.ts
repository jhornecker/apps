import type { EntreeCloturerCampagne, EntreeCloturerExercice, EntreeReviserResteAFaire } from '~/api/budget.types'
import type { LigneResteAFaireApi } from '~/api/budget.types'
export type { PortefeuilleBilanApi, BilanCampagneApi, ClotureCampagneApi, LigneResteAFaireApi, EtApresApi, BilanExerciceApi, ClotureAnnuelleApi, ApercuClotureApi } from '~/api/budget.types'

/**
 * Étape « 3 · Clôturer » (UX-E04-F19) : contrat de `GET /budget/campagnes/:id/cloture` (aperçu de F15 complété en L11) et corps des commandes. Aucune règle :
 * bilan, reste à faire, « et après », droits et empreintes viennent du serveur ; ici on ne fait que nommer les types et composer les corps.
 */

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
