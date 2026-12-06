import { AppId, err, estNotee, ok, type Application, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/**
 * « Marquer comme revue » (UX-E10-F03, RG-REV-07) : pose la date de revue du jour, ce qui éteint les signaux antérieurs, sans toucher aux
 * notes. Une application non notée est « à noter », pas « à revoir » : refus `application_non_notee`.
 */
export const marquerNotationRevue =
  (deps: DepsEcriture) =>
  async (entree: { id: string }): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'marquerNotationRevue', entree.id)
    if (!acces.ok) return acces
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      if (!estNotee(lu.valeur)) return err(validation('id', 'application_non_notee'))
      const le = deps.horloge.aujourdhui()
      if (lu.valeur.revueNotationLe === le) return ok(lu.valeur)
      const ecrit = await enregistrer(deps, { ...lu.valeur, revueNotationLe: le }, acces.valeur.id, noteAction('marquerNotationRevue'))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }
