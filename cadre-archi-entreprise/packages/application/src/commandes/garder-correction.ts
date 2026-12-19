import { err, garderCorrectionDans, ok, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeGarderCorrection = { id: string; cycle: string }

/**
 * « Garder ma correction » (UX-E43 R4) : la source a changé une date d'une version corrigée à la main ; l'architecte garde sa correction. Efface le signal
 * `sourceChangeeLe` ; la correction et son motif restent. Un nouveau changement de la source le posera de nouveau. Architecte, technologie active.
 */
export const garderCorrection =
  (deps: DepsEcriture) =>
  async (entree: EntreeGarderCorrection): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'garderCorrection', entree.id)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      if (lu.valeur.statut !== 'active') return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
      const apres = garderCorrectionDans(lu.valeur, entree.cycle)
      if (!apres.ok) return apres
      const ecrit = await enregistrer(deps, apres.valeur, acces.valeur.id, noteAction('garderCorrection'))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
