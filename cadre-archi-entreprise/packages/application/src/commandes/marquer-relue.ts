import { err, marquerRelueDans, ok, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeMarquerRelue = { id: string }

/** « Relue » (UX-E43 R6) : date la relecture annuelle des dates d'une technologie suivie à la main. Architecte, technologie active, sans produit. */
export const marquerRelue =
  (deps: DepsEcriture) =>
  async (entree: EntreeMarquerRelue): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'marquerRelue', entree.id)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      if (lu.valeur.statut !== 'active') return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
      const apres = marquerRelueDans(lu.valeur, deps.horloge.aujourdhui())
      if (!apres.ok) return apres
      const ecrit = await enregistrer(deps, apres.valeur, acces.valeur.id, noteAction('marquerRelue'))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
