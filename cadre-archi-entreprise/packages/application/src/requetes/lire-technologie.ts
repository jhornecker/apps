import { DateIso, detailTechnologie, err, ok, TecId, Technologie, DetailTechnologie, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

export const LectureTechnologie = z.strictObject({
  technologie: Technologie,
  ...DetailTechnologie.shape,
  /** Dernière synchronisation d'une de ses versions avec la source (UX-E10-F10, détail « Voir la source »), `null` jamais. */
  synchroniseeLe: DateIso.nullable(),
})
export type LectureTechnologie = z.infer<typeof LectureTechnologie>

/** Une technologie et son détail (UX-E10-F04, RG-TEC-10) : versions, fin retenue, applications, produit proposé. Tout rôle reconnu. */
export const lireTechnologie =
  (deps: DepsRequete) =>
  async (entree: { id: string }): Promise<Result<LectureTechnologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireTechnologie', entree.id)
    if (!acces.ok) return acces
    const id = TecId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const technologie = await deps.index.lire(id.data)
    if (technologie?.type !== 'technologie') return err({ code: 'objet_introuvable', id: entree.id })
    const applications = await tous(deps.index, 'application')
    const synchroniseeLe = technologie.versions.reduce<DateIso | null>((d, v) => (v.synchroniseeLe !== null && (d === null || v.synchroniseeLe > d) ? v.synchroniseeLe : d), null)
    return ok({ technologie, ...detailTechnologie(technologie, applications, deps.horloge.aujourdhui()), synchroniseeLe })
  }
