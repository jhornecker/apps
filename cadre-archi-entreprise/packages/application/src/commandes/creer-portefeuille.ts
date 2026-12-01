import { CodeParametre, err, ok, Portefeuille, type Result } from '@cadre/domaine'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { EcrivainParametragePortefeuilles, LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { validation, type ErreurCommande } from './commun.ts'

export type DepsCreerPortefeuille = DepsSecurite & {
  portefeuilles?: LecteurParametragePortefeuilles | undefined
  ecrivainPortefeuilles?: EcrivainParametragePortefeuilles | undefined
}

export type EntreeCreerPortefeuille = {
  code: string
  libelle: string
  proprietaire?: string | null | undefined
  instance?: string | null | undefined
  plafondP1?: number | null | undefined
}

/**
 * Crée un portefeuille dans `parametrage/portefeuilles.yaml` (L4-E01-F01). Architecte seulement. Le code est neutre (`snake_case`) et
 * stable : un code déjà pris est refusé, jamais réutilisé. Le reste du fichier (origines, extension Capacité) n'est pas touché.
 */
export const creerPortefeuille =
  (deps: DepsCreerPortefeuille) =>
  async (entree: EntreeCreerPortefeuille): Promise<Result<Portefeuille, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerPortefeuille')
    if (!acces.ok) return acces
    if (deps.ecrivainPortefeuilles === undefined) return err(validation('', 'parametrage_non_modifiable'))
    if (!CodeParametre.safeParse(entree.code).success) return err(validation('code', 'valeur_invalide'))
    const lu = Portefeuille.safeParse({
      code: entree.code, libelle: entree.libelle, proprietaire: entree.proprietaire ?? null, instance: entree.instance ?? null, plafondP1: entree.plafondP1 ?? null,
    })
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const nouveau = { code: lu.data.code, libelle: lu.data.libelle, proprietaire: lu.data.proprietaire, instance: lu.data.instance, plafondP1: lu.data.plafondP1 }
    const existant = await deps.portefeuilles?.lire()
    if (existant?.parametrage.portefeuilles.some((x) => x.code === nouveau.code) === true) return err(validation('code', 'code_en_double'))
    if (!(await deps.ecrivainPortefeuilles.ajouter(nouveau))) return err(validation('code', 'code_en_double'))
    return ok(lu.data)
  }
