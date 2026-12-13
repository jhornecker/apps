import { AppId, ciblesAvis, CibleAvis, ComptesFamille, comptesParFamille, DateIso, EvaId, noteArchitecture, NoteArchitecture, type Application, type Evaluation, type Regle } from '@cadre/domaine'
import { z } from 'zod'
import { evaluationRetenueDe } from './notation.ts'

export const NoteArchitectureApplication = z.strictObject({
  application: AppId,
  ...NoteArchitecture.shape,
  /** Cibles proposées au niveau 2 : familles, puis principes actifs (LLD N6-1, N6-2). */
  cibles: z.array(CibleAvis),
  /** Rappel du niveau 3 par famille (RG-NAR-06), vide sans évaluation validée. */
  comptesParFamille: z.array(ComptesFamille),
  /** Évaluation retenue pour le niveau 3 (LLD N6-4), ou `null`. */
  evaluation: z.strictObject({ id: EvaId, titre: z.string(), valideeLe: DateIso }).nullable(),
})
export type NoteArchitectureApplication = z.infer<typeof NoteArchitectureApplication>

/** Note d'architecture d'une application, sur ce qui a été lu (partagée avec l'onglet Notation, UX-E10-F08). */
export const noteArchitectureDe = (app: Application, evaluations: readonly Evaluation[], regles: readonly Regle[]): NoteArchitectureApplication => {
  const retenue = evaluationRetenueDe(app, evaluations)
  return {
    application: app.id,
    ...noteArchitecture(app.architecture, retenue),
    cibles: ciblesAvis(regles),
    comptesParFamille: retenue === null ? [] : comptesParFamille(retenue, regles),
    evaluation: retenue === null || retenue.valideeLe === null ? null : { id: retenue.id, titre: retenue.titre, valideeLe: retenue.valideeLe },
  }
}
