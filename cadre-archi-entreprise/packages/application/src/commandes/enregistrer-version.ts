import { enregistrerVersionDans, err, ok, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { contenuStable } from './empreinte.ts'
import { charger, enEcriture, enregistrer, noteAction, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeEnregistrerVersion = {
  id: string
  cycle: string
  /** Vrai : la version suit endoflife.date (ajout sans date, ou retour à la source d'une version corrigée). */
  suivreSource?: boolean | undefined
  /** Vrai pour un ajout : une version déjà au catalogue est refusée (`cycle_en_double`). */
  ajout?: boolean | undefined
  /** Dates saisies à la main ; non fournies = nulles. */
  dates?: unknown
  motif?: string | null | undefined
}

/**
 * Ajoute ou corrige une version (UX-E10-F04, RG-TEC-02, 04, 11 ; LLD N4-5) : architecte. Corriger une version synchronisée exige un motif
 * et garde la valeur de la source à côté. Un changement de fin est daté par `preparer` (signal `referentiel_techno`, N4-6).
 */
export const enregistrerVersion =
  (deps: DepsEcriture) =>
  async (entree: EntreeEnregistrerVersion): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'enregistrerVersion', entree.id)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      if (lu.valeur.statut !== 'active') return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
      const apres = enregistrerVersionDans(lu.valeur, entree)
      if (!apres.ok) return apres
      if (contenuStable(apres.valeur) === contenuStable(lu.valeur)) return ok(lu.valeur)
      const motif = apres.valeur.versions.find((v) => v.cycle === entree.cycle)?.motif ?? null
      const ecrit = await enregistrer(deps, apres.valeur, acces.valeur.id, noteAction('enregistrerVersion', { motif }))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
