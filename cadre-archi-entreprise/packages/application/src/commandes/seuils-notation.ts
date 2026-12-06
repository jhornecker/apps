import { err, fusionnerSeuils, ok, type EtatSeuilsNotation, type Result } from '@cadre/domaine'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { Horloge } from '../ports/horloge.ts'
import { etatSeuils, type DepsSeuilsNotation } from '../requetes/notation.ts'
import { validation, type ErreurCommande } from './commun.ts'

export type EntreeModifierSeuilsNotation = { seuils: unknown; motif?: string | null | undefined }

/**
 * Modifie les seuils de la notation (EPIC Q12) : architecte ; saisie partielle fusionnée sur les seuils courants puis validée par zod
 * (`seuils_incoherents` si la moyenne dépasse la haute) ; tracée (instant, auteur, motif) dans `parametrage/notation.yaml`.
 */
export const modifierSeuilsNotation =
  (deps: DepsSecurite & DepsSeuilsNotation & { horloge: Horloge }) =>
  async (entree: EntreeModifierSeuilsNotation): Promise<Result<EtatSeuilsNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierSeuilsNotation')
    if (!acces.ok) return acces
    if (deps.seuilsNotation === undefined) return err(validation('', 'seuils_non_modifiables'))
    const motif = typeof entree.motif === 'string' && entree.motif.trim() !== '' ? entree.motif.trim() : null
    if (motif !== null && motif.length > 500) return err(validation('motif', 'trop_long'))
    const courant = await etatSeuils(deps)
    const seuils = fusionnerSeuils(courant.seuils, entree.seuils)
    if (!seuils.ok) return err(validation(seuils.erreur.code === 'validation' ? `seuils.${seuils.erreur.chemin}` : 'seuils', seuils.erreur.code === 'validation' ? seuils.erreur.detail : 'valeur_invalide'))
    await deps.seuilsNotation.ecrire(seuils.valeur, { le: deps.horloge.maintenant(), par: acces.valeur.id, motif })
    return ok(await etatSeuils(deps))
  }
