import { AppId, ciblesAvis, CibleAvis, noteArchitecture, NoteArchitecture, type Application, type Regle } from '@cadre/domaine'
import { z } from 'zod'

export const NoteArchitectureApplication = z.strictObject({
  application: AppId,
  ...NoteArchitecture.shape,
  /** Cibles proposées au niveau 2 : familles, puis principes actifs (LLD N6-1, N6-2). */
  cibles: z.array(CibleAvis),
})
export type NoteArchitectureApplication = z.infer<typeof NoteArchitectureApplication>

/** Note d'architecture d'une application (niveaux 1 et 2), sur ce qui a été lu (partagée avec l'onglet Notation, UX-E10-F08). */
export const noteArchitectureDe = (app: Application, regles: readonly Regle[]): NoteArchitectureApplication => ({
  application: app.id,
  ...noteArchitecture(app.architecture),
  cibles: ciblesAvis(regles),
})
