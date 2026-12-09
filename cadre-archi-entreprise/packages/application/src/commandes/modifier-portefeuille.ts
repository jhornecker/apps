import { CodeParametre, err, ok, Portefeuille, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'
import type { DepsCreerPortefeuille, EntreeCreerPortefeuille } from './creer-portefeuille.ts'

export type DepsModifierPortefeuille = DepsCreerPortefeuille
export type EntreeModifierPortefeuille = EntreeCreerPortefeuille

/**
 * Modifie un portefeuille existant de `parametrage/portefeuilles.yaml`. Architecte seulement. Le code est l'identité du portefeuille :
 * il le désigne et n'est jamais modifié ; un code inconnu est `objet_introuvable`. Le reste du fichier n'est pas touché.
 */
export const modifierPortefeuille =
  (deps: DepsModifierPortefeuille) =>
  async (entree: EntreeModifierPortefeuille): Promise<Result<Portefeuille, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierPortefeuille')
    if (!acces.ok) return acces
    if (deps.ecrivainPortefeuilles === undefined) return err(validation('', 'parametrage_non_modifiable'))
    if (!CodeParametre.safeParse(entree.code).success) return err(validation('code', 'valeur_invalide'))
    const lu = Portefeuille.safeParse({
      code: entree.code, libelle: entree.libelle, proprietaire: entree.proprietaire ?? null, instance: entree.instance ?? null, plafondP1: entree.plafondP1 ?? null,
    })
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const modifie = { code: lu.data.code, libelle: lu.data.libelle, proprietaire: lu.data.proprietaire, instance: lu.data.instance, plafondP1: lu.data.plafondP1 }
    const existant = await deps.portefeuilles?.lire()
    if (existant?.parametrage.portefeuilles.some((x) => x.code === modifie.code) !== true) return err({ code: 'objet_introuvable', id: modifie.code })
    if (!(await deps.ecrivainPortefeuilles.remplacer(modifie))) return err({ code: 'objet_introuvable', id: modifie.code })
    return ok(lu.data)
  }
