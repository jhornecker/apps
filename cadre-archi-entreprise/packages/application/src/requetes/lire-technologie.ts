import { ApplicationImpactee, applicationsImpactees, DateIso, detailTechnologie, err, ok, TecId, Technologie, DetailTechnologie, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { delaiEnClair, niveauEnClair } from './fin-support.ts'

export const LectureTechnologie = z.strictObject({
  technologie: Technologie,
  ...DetailTechnologie.shape,
  /** Chaque version porte son niveau en clair (`niveauLibelle`) à côté du code ; sous deux ans il porte le délai (« fin de support dans 3 mois »), comme la liste des applications (rejeu du 16 décembre, Q25). */
  versions: z.array(DetailTechnologie.shape.versions.element.extend({ niveauLibelle: z.string().nullable() })),
  /** Dernière synchronisation d'une de ses versions avec la source (UX-E10-F10, détail « Voir la source »), `null` jamais. */
  synchroniseeLe: DateIso.nullable(),
  /** Applications qui utilisent une version hors support, en fin de support sous 2 ans, ou sont à décommissionner (gravité puis criticité). */
  applicationsImpactees: z.array(ApplicationImpactee),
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
    const detail = detailTechnologie(technologie, applications, deps.horloge.aujourdhui())
    return ok({ technologie, ...detail, versions: detail.versions.map((v) => ({ ...v, niveauLibelle: niveauEnClair(v.niveau, v.finRetenue === null ? null : delaiEnClair(v.finRetenue, deps.horloge.aujourdhui())) })), synchroniseeLe, applicationsImpactees: applicationsImpactees(technologie, applications, deps.horloge.aujourdhui()) })
  }
