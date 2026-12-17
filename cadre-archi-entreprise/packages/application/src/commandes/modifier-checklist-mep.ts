import { EntreeModifierChecklistMep, erreursPointsChecklist, err, ok, type ModeleChecklistMep, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsChecklistMep } from '../requetes/checklist-mep.ts'
import { validation, type ErreurCommande } from './commun.ts'

/**
 * Remplace la liste des points du modèle de checklist (architecte ou responsable de la production, UX-E37 Q2) : ajout, modification, ordre, activation, retrait des
 * points manuels. La version augmente de 1 à chaque écriture. Un point Cadre ne se supprime pas (`point_cadre_non_supprimable`). Fichier invalide : refusé, jamais écrasé.
 */
export const modifierChecklistMep =
  (deps: DepsChecklistMep) =>
  async (entree: unknown): Promise<Result<ModeleChecklistMep, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierChecklistMep')
    if (!acces.ok) return acces
    const lu = EntreeModifierChecklistMep.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.message ?? 'invalide'))
    const port = deps.parametrageChecklistMep
    if (port === undefined) return err(validation('parametrageChecklistMep', 'parametrage_indisponible'))
    const courant = await port.lire()
    if (courant.erreur !== null) return err(validation('', 'yaml_invalide'))
    const refus = erreursPointsChecklist(lu.data.points, courant.modele.points)[0]
    if (refus !== undefined) return err(refus)
    const ecrit = await port.ecrire({ version: courant.modele.version + 1, points: lu.data.points })
    return ecrit.ok ? ok(ecrit.valeur) : err(ecrit.erreur)
  }
