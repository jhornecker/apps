import { controlerReduction, err, ExerciceId, IniId, MontantSaisi, ok, reductionAEcrire, type Initiative, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { contexteDuGeste } from './etalement.ts'
import { invalide, modifierInitiative } from './budget-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Réduire (UX-E04-F06, RG-RED-01 à 04) : couper le coût total alloué, la coupe s'imputant d'abord sur le report. Une seule écriture : `coutTotalAlloue`
// et `etalement`. Le coût demandé et les sous-enveloppes saisies ne bougent pas : le prorata est calculé à la lecture.

const Empreinte = z.string().min(1).max(64).optional()
export const EntreeReduction = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: ExerciceId, coutTotal: MontantSaisi, motif: z.string().max(500) })
export type EntreeActerReduction = Omit<z.input<typeof EntreeReduction>, 'id'> & { id: IniId }

export const appliquerReduction = async (deps: DepsEcriture, i: Initiative, exercice: ExerciceId, coutTotal: number, motif: string): Promise<Result<Initiative, ErreurCommande>> => {
  const ctx = await contexteDuGeste(deps, i, exercice)
  if (!ctx.ok) return ctx
  const refus = controlerReduction(i, ctx.valeur, coutTotal, motif)
  if (refus !== null) return err(validation(refus === 'motif_requis' ? 'motif' : 'coutTotal', refus))
  return ok({ ...i, ...reductionAEcrire(i, ctx.valeur, coutTotal) })
}

/** Acte une réduction du coût total alloué, avec son motif (rangé dans la note d'écriture) : architecte et décideur. */
export const acterReduction =
  (deps: DepsEcriture) =>
  async (entree: EntreeActerReduction): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeReduction.safeParse(entree)
    return modifierInitiative(
      deps, 'acterReduction', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: false },
      (i) => (lu.success ? appliquerReduction(deps, i, lu.data.exercice, lu.data.coutTotal, lu.data.motif) : err(invalide(lu.error))),
      undefined,
      lu.success && lu.data.motif.trim() !== '' ? lu.data.motif.trim() : undefined,
    )
  }
