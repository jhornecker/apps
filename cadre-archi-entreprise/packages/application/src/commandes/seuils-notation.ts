import { err, ok, type EtatSeuilsNotation, type Result } from '@cadre/domaine'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { Horloge } from '../ports/horloge.ts'
import { etatSeuils, type DepsSeuilsNotation } from '../requetes/notation.ts'
import { noterPersonne, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeModifierSeuilsNotation = { seuils: unknown; motif?: string | null | undefined }

/**
 * Modifie les seuils de la notation (EPIC Q12) : architecte ; saisie partielle fusionnée sur les seuils courants puis validée par zod
 ; tracée (instant, auteur, motif) dans `parametrage/notation.yaml`. Un fichier existant invalide est refusé (`yaml_invalide`).
 */
export const modifierSeuilsNotation =
  (deps: DepsSecurite & DepsSeuilsNotation & { horloge: Horloge } & Pick<DepsEcriture, 'correspondancePersonnes' | 'journalTechnique'>) =>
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
    // L'auteur de la modification des seuils n'est écrit par aucun objet : sa correspondance `sub → oid` est notée ici.
    await noterPersonne(deps, acces.valeur)
    return ok(await etatSeuils(deps))
  }
