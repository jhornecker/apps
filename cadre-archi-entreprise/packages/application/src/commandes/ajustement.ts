import { ajustementAEcrire, controlerAjustement, err, ExerciceId, IniId, MontantSaisi, ok, type Initiative, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { contexteDuGeste } from './etalement.ts'
import { invalide, modifierInitiative } from './budget-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Ajuster le coût total (UX-E04-L6, RG-AJU-01 à 05) : fixer le coût total alloué, à la hausse comme à la baisse, l'écart s'imputant au prorata du build de
// l'exercice et du report. Une seule écriture : `coutTotalAlloue` et `etalement`. Le coût demandé et les sous-enveloppes saisies ne bougent pas :
// le prorata est calculé à la lecture. Un étalement d'un exercice antérieur (figé, RG-PAS-06) est conservé tel quel (RG-AJU-05).

const Empreinte = z.string().min(1).max(64).optional()
export const EntreeAjustement = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: ExerciceId, coutTotal: MontantSaisi, motif: z.string().max(500).optional() })
export type EntreeActerAjustement = Omit<z.input<typeof EntreeAjustement>, 'id'> & { id: IniId }

export const appliquerAjustement = async (deps: DepsEcriture, i: Initiative, exercice: ExerciceId, coutTotal: number): Promise<Result<Initiative, ErreurCommande>> => {
  const ctx = await contexteDuGeste(deps, i, exercice)
  if (!ctx.ok) return ctx
  const refus = controlerAjustement(i, ctx.valeur, coutTotal)
  if (refus !== null) return err(validation('coutTotal', refus))
  return ok({ ...i, ...ajustementAEcrire(i, ctx.valeur, coutTotal) })
}

/** Acte un ajustement du coût total alloué ; le motif, facultatif, est rangé dans la note d'écriture (nul s'il est vide) : architecte et décideur. */
export const acterAjustement =
  (deps: DepsEcriture) =>
  async (entree: EntreeActerAjustement): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeAjustement.safeParse(entree)
    return modifierInitiative(
      deps, 'acterAjustement', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: false },
      (i) => (lu.success ? appliquerAjustement(deps, i, lu.data.exercice, lu.data.coutTotal) : err(invalide(lu.error))),
      undefined,
      lu.success && (lu.data.motif?.trim() ?? '') !== '' ? lu.data.motif?.trim() : undefined,
    )
  }
