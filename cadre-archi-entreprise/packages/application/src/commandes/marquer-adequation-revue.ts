import { AppId, err, ok, type Application, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type OngletAdequation = 'fonctionnelle' | 'technique'

/**
 * « Marquer comme revue » sur un onglet d'adéquation (UX-E19) : l'architecte confirme que l'onglet est toujours juste. La date de l'onglet passe au jour (la prochaine revue
 * conseillée repart d'un an et l'application sort de « à revoir »), la confirmation garde qui et quand ; les notes, les critères et l'avis ne bougent pas.
 * Un onglet sans note est « à noter », pas « à revoir » : refus `onglet_non_note`.
 */
export const marquerAdequationRevue =
  (deps: DepsEcriture) =>
  async (entree: { id: string; onglet: OngletAdequation }): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'marquerAdequationRevue', entree.id)
    if (!acces.ok) return acces
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    if (entree.onglet !== 'fonctionnelle' && entree.onglet !== 'technique') return err(validation('onglet', 'valeur_invalide'))
    const fonctionnelle = entree.onglet === 'fonctionnelle'
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const app = lu.valeur
      if ((fonctionnelle ? app.adequationFonctionnelle : app.santeTechnique) === null) return err(validation('onglet', 'onglet_non_note'))
      const le = deps.horloge.aujourdhui()
      const confirmation = { par: acces.valeur.id, le }
      const suivante: Application = fonctionnelle
        ? { ...app, revueFonctionnelLe: le, confirmationFonctionnelle: confirmation }
        : { ...app, revueTechniqueLe: le, confirmationTechnique: confirmation }
      const ecrit = await enregistrer(deps, suivante, acces.valeur.id, noteAction('marquerAdequationRevue', { motif: `revu sans changement (${entree.onglet})` }))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }
