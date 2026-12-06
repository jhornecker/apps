import { AppId, ciblesAvis, CibleAvis, ComptesFamille, comptesParFamille, DateIso, err, EvaId, noteArchitecture, NoteArchitecture, ok, type Application, type Evaluation, type Regle, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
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

/** Note d'architecture d'une application (UX-E10-F06) : trois niveaux, celui qui compte, cibles et comptes. Tout rôle reconnu. */
export const lireNoteArchitecture =
  (deps: DepsRequete) =>
  async (entree: { id: string }): Promise<Result<NoteArchitectureApplication, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireNoteArchitecture', entree.id)
    if (!acces.ok) return acces
    const id = AppId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const app = await deps.index.lire(id.data)
    if (app?.type !== 'application') return err({ code: 'objet_introuvable', id: entree.id })
    const [evaluations, regles] = await Promise.all([tous(deps.index, 'evaluation'), tous(deps.index, 'regle')])
    return ok(noteArchitectureDe(app, evaluations, regles))
  }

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
