import { err, MODELE_CADRE, ok, type ModeleChecklistMep, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsChecklistMep } from '../requetes/checklist-mep.ts'
import { validation, type ErreurCommande } from './commun.ts'

/** « Repartir du modèle Cadre » (architecte ou responsable de la production, UX-E37) : les points du modèle Cadre, la version augmente de 1 (les passages jugés gardent la leur). */
export const reinitialiserChecklistMep =
  (deps: DepsChecklistMep) =>
  async (): Promise<Result<ModeleChecklistMep, ErreurCommande>> => {
    const acces = autoriser(deps, 'reinitialiserChecklistMep')
    if (!acces.ok) return acces
    const port = deps.parametrageChecklistMep
    if (port === undefined) return err(validation('parametrageChecklistMep', 'parametrage_indisponible'))
    const courant = await port.lire()
    if (courant.erreur !== null) return err(validation('', 'yaml_invalide'))
    const ecrit = await port.ecrire({ version: courant.modele.version + 1, points: MODELE_CADRE.points })
    return ecrit.ok ? ok(ecrit.valeur) : err(ecrit.erreur)
  }
