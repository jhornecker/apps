import { err, ok, verifierTransition, type DmId, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { enEcriture, enregistrer, noteAction, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { chargerDonnee, exigerArchitecture, refusPlafond, refusTitrePris, toutesLesDonnees } from './donnees-maitres-commun.ts'

/** Retire une donnée maître (UX-E23, § 3.2) : architecte. Elle ne compte plus dans le plafond, reste lisible et restaurable ; pas de suppression en V1. */
export const retirerDonneeMaitre =
  (deps: DepsEcriture) =>
  async (entree: { id: string }): Promise<Result<{ id: DmId }, ErreurCommande>> => {
    const acces = autoriser(deps, 'retirerDonneeMaitre', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    return enEcriture(async () => {
      const lu = await chargerDonnee(deps.depot, entree.id)
      if (!lu.ok) return lu
      if (lu.valeur.statut === 'retiree') return ok({ id: lu.valeur.id })
      const transition = verifierTransition('donnee_maitre', lu.valeur.statut, 'retiree')
      if (!transition.ok) return transition
      const ecrit = await enregistrer(deps, { ...lu.valeur, statut: 'retiree' }, acces.valeur.id, noteAction('retirerDonneeMaitre'))
      return ecrit.ok ? ok({ id: lu.valeur.id }) : ecrit
    })
  }

/** Restaure une donnée retirée (UX-E23, § 3.2) : architecte. Redevenue active, elle compte dans le plafond et son titre doit rester unique parmi les actives. */
export const restaurerDonneeMaitre =
  (deps: DepsEcriture) =>
  async (entree: { id: string }): Promise<Result<{ id: DmId }, ErreurCommande>> => {
    const acces = autoriser(deps, 'restaurerDonneeMaitre', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    return enEcriture(async () => {
      const lu = await chargerDonnee(deps.depot, entree.id)
      if (!lu.ok) return lu
      if (lu.valeur.statut === 'active') return ok({ id: lu.valeur.id })
      const transition = verifierTransition('donnee_maitre', lu.valeur.statut, 'active')
      if (!transition.ok) return transition
      const donnees = await toutesLesDonnees(deps.depot)
      const refus = refusPlafond(donnees) ?? refusTitrePris(donnees, lu.valeur.titre, lu.valeur.id)
      if (refus !== null) return err(refus)
      const ecrit = await enregistrer(deps, { ...lu.valeur, statut: 'active' }, acces.valeur.id, noteAction('restaurerDonneeMaitre'))
      return ecrit.ok ? ok({ id: lu.valeur.id }) : ecrit
    })
  }
