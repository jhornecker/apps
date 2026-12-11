import { EntreeDefinirPerimetre, err, ok, type ParametragePerimetres as Parametrage, type Result } from '@cadre/domaine'
import type { DepsPerimetres } from '../requetes/perimetres.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

/**
 * Déclare le périmètre d'une personne (architecte) : portefeuilles et directions que son Flash filtre. Remplace le précédent ; un périmètre vide la retire.
 * Rien d'autre ne change : le périmètre ne donne ni ne retire aucun droit. Un fichier existant invalide n'est jamais écrasé.
 */
export const definirPerimetre =
  (deps: DepsPerimetres) =>
  async (entree: unknown): Promise<Result<Parametrage, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirPerimetre')
    if (!acces.ok) return acces
    const lu = EntreeDefinirPerimetre.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'invalide'))
    if (deps.perimetres === undefined) return err(validation('perimetres', 'parametrage_indisponible'))
    const { utilisateur, ...perimetre } = lu.data
    const ecrit = await deps.perimetres.ecrire(utilisateur, perimetre)
    return ecrit.ok ? ok(ecrit.valeur) : err(ecrit.erreur)
  }
