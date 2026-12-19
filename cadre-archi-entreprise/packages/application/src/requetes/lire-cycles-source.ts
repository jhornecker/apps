import { err, ok, TecId, type CycleSource, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { CycleTechnologie, DateIso, NiveauFinDeSupport, finRetenue, niveauVersion } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { reglageSynchronisation, type DepsCycleDeVie } from '../commandes/synchroniser-technologies.ts'
import { autoriser } from '../securite/autoriser.ts'
import { type DepsRequete } from './commun.ts'
import type { DepsSeuilsNotation } from './notation.ts'

export const LectureCyclesSource = z.strictObject({
  etat: z.enum(['lu', 'indisponible', 'desactive', 'non_rattachee']),
  /** Du plus récent au plus ancien ; `auCatalogue` : la version est déjà au catalogue de la technologie. */
  cycles: z.array(z.strictObject({ cycle: CycleTechnologie, sortie: DateIso.nullable(), finRetenue: DateIso.nullable(), niveau: NiveauFinDeSupport.nullable(), auCatalogue: z.boolean() })),
})
export type LectureCyclesSource = z.infer<typeof LectureCyclesSource>

const parRecence = (a: CycleSource, b: CycleSource): number => (b.sortie ?? '').localeCompare(a.sortie ?? '') || b.cycle.localeCompare(a.cycle, 'fr', { numeric: true })

/**
 * Versions que la source connaît pour une technologie rattachée (UX-E43 R2) : alimente « + Ajouter une version » (les cycles déjà au catalogue sont grisés).
 * Même garde-fou que la synchronisation : aucun appel si la source est absente, inactive ou le réglage désactivé. Architecte (c'est lui qui ajoute).
 */
export const lireCyclesSource =
  (deps: DepsRequete & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: { id: string }): Promise<Result<LectureCyclesSource, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCyclesSource', entree.id)
    if (!acces.ok) return acces
    const id = TecId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const tech = await deps.index.lire(id.data)
    if (tech?.type !== 'technologie') return err({ code: 'objet_introuvable', id: entree.id })
    if (tech.produitEndoflife === null) return ok({ etat: 'non_rattachee', cycles: [] })
    const source = deps.sourceCycleDeVie
    if (source?.actif !== true || !(await reglageSynchronisation(deps))) return ok({ etat: 'desactive', cycles: [] })
    const lus = await source.lireProduit(tech.produitEndoflife)
    if (!lus.ok) return ok({ etat: lus.erreur === 'desactive' ? 'desactive' : 'indisponible', cycles: [] })
    const aujourdhui = deps.horloge.aujourdhui()
    return ok({
      etat: 'lu',
      cycles: lus.valeur.toSorted(parRecence).map((c) => ({ cycle: c.cycle, sortie: c.sortie, finRetenue: finRetenue(c), niveau: niveauVersion(c, aujourdhui), auCatalogue: tech.versions.some((v) => v.cycle === c.cycle) })),
    })
  }
