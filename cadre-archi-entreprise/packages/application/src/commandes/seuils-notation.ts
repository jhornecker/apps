import { err, ok, type EtatSeuilsNotation, type Result } from '@cadre/domaine'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { Horloge } from '../ports/horloge.ts'
import { etatSeuils, type DepsSeuilsNotation } from '../requetes/notation.ts'
import { validation, type ErreurCommande } from './commun.ts'

export type EntreeModifierSeuilsNotation = { seuils: unknown; motif?: string | null | undefined }

/**
 * Modifie les seuils de la notation (EPIC Q12) : architecte ; saisie partielle fusionnée sur les seuils courants puis validée par zod
 * (`seuils_incoherents` si la moyenne dépasse la haute) ; tracée (instant, auteur, motif) dans `parametrage/notation.yaml`. Un fichier existant invalide est refusé (`yaml_invalide`).
 */
export const modifierSeuilsNotation =
  (deps: DepsSecurite & DepsSeuilsNotation & { horloge: Horloge }) =>
  async (entree: EntreeModifierSeuilsNotation): Promise<Result<EtatSeuilsNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierSeuilsNotation')
    if (!acces.ok) return acces
    if (deps.seuilsNotation === undefined) return err(validation('', 'seuils_non_modifiables'))
    const motif = typeof entree.motif === 'string' && entree.motif.trim() !== '' ? entree.motif.trim() : null
    if (motif !== null && motif.length > 500) return err(validation('motif', 'trop_long'))
    // La fusion du partiel se fait dans la file d'écriture de l'adaptateur (aucune mise à jour perdue).
    const ecrit = await deps.seuilsNotation.ecrire(entree.seuils, { le: deps.horloge.maintenant(), par: acces.valeur.id, motif })
    if (!ecrit.ok) {
      const e = ecrit.erreur
      if (e.code !== 'validation') return err(validation('seuils', 'valeur_invalide'))
      return err(e.detail === 'yaml_invalide' ? validation('', 'yaml_invalide') : validation(e.chemin === '' ? 'seuils' : `seuils.${e.chemin}`, e.detail))
    }
    return ok(await etatSeuils(deps))
  }
