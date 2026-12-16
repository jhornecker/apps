import { estPersonneDesignee, PARAMETRAGE_PERIMETRES_PAR_DEFAUT, perimetreDeclareDe, sponsorDansDirections, type Initiative } from '@cadre/domaine'
import type { Utilisateur } from '../ports/identite.ts'
import type { ParametragePerimetres } from '../ports/parametrage-perimetres.ts'

// Périmètre des lectures de montants (UX-E36, relecture) : chacun ne voit que les initiatives auxquelles il a accès. Même lecture des périmètres déclarés que le Flash.
// Architecte et décideur : tout. Porteur (manager de portefeuille) : les initiatives qu'il porte ou a créées, et celles des portefeuilles déclarés pour lui.
// Lecteur : tout (transverse), ou seulement les initiatives dont le sponsor est dans ses directions déclarées (directeur hors DSI).

export type PerimetreBudget = (i: Pick<Initiative, 'portefeuille' | 'porteur' | 'creePar' | 'sponsor'>) => boolean

export const perimetreBudgetDe = async (deps: { perimetres?: ParametragePerimetres | undefined }, u: Utilisateur): Promise<PerimetreBudget> => {
  if (u.roles.includes('architecte') || u.roles.includes('decideur')) return () => true
  const declare = perimetreDeclareDe((await deps.perimetres?.lire())?.parametrage ?? PARAMETRAGE_PERIMETRES_PAR_DEFAUT, u.id)
  if (u.roles.includes('porteur')) {
    return (i) => (i.portefeuille !== null && declare.portefeuilles.includes(i.portefeuille)) || estPersonneDesignee(i.porteur, u.id, u.idAnnuaire) || i.creePar === u.id
  }
  if (declare.directions.length > 0) return (i) => sponsorDansDirections(i.sponsor ?? null, declare.directions)
  return () => true
}
