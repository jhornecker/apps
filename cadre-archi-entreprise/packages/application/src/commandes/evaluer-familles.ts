import { AppId, AvisFamilleArchitecture, CibleAvis, err, MAX_AVIS_FAMILLES, ok, RegId, type Application, type AvisFamille, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeEvaluerFamilles = {
  id: string
  /** Avis posés (`null` retire l'avis de la cible) ; les cibles non citées gardent leur avis (RG-NAR-05). */
  avis: readonly { cible: string; avis: string | null }[]
}

/** Contrôle des avis saisis (sans lecture) : cibles connues, uniques, avis valides. */
export const controlerAvis = (avis: EntreeEvaluerFamilles['avis']): Result<null, ErreurCommande> => {
  if (!Array.isArray(avis) || avis.length === 0) return err(validation('avis', 'aucun_champ'))
  if (avis.length > MAX_AVIS_FAMILLES) return err(validation('avis', 'trop_long'))
  const cibles = new Set<string>()
  for (const [i, a] of avis.entries()) {
    const cible = CibleAvis.safeParse(a.cible)
    if (!cible.success) return err(validation(`avis.${i}.cible`, 'famille_inconnue'))
    if (cibles.has(cible.data)) return err(validation(`avis.${i}.cible`, 'cible_en_double'))
    cibles.add(cible.data)
    if (a.avis !== null && !AvisFamilleArchitecture.safeParse(a.avis).success) return err(validation(`avis.${i}.avis`, 'valeur_invalide'))
  }
  return ok(null)
}

/** Une règle citée doit être un principe actif (LLD N6-2). */
export const controlerPrincipes = async (deps: Pick<DepsEcriture, 'depot'>, avis: EntreeEvaluerFamilles['avis']): Promise<Result<null, ErreurCommande>> => {
  for (const [i, a] of avis.entries()) {
    const id = RegId.safeParse(a.cible)
    if (!id.success) continue
    const regle = await deps.depot.lire(id.data)
    if (!regle.ok || regle.valeur.type !== 'regle' || regle.valeur.statut !== 'active' || regle.valeur.niveau !== 'principe') return err(validation(`avis.${i}.cible`, 'regle_inconnue'))
  }
  return ok(null)
}

/** Avis appliqués en mémoire (partagés avec `noterApplication`) : un avis inchangé garde sa trace ; sans changement, rend l'application elle-même. */
export const appliquerAvis = (app: Application, avis: EntreeEvaluerFamilles['avis'], par: string, le: string): Result<Application, ErreurCommande> => {
  const parCible = new Map<string, AvisFamille>(app.architecture.avisFamilles.map((a) => [a.cible, a]))
  for (const a of avis) {
    const actuel = parCible.get(a.cible)
    if (a.avis === null) parCible.delete(a.cible)
    else if (actuel?.avis !== a.avis) parCible.set(a.cible, { cible: a.cible as CibleAvis, avis: a.avis as AvisFamilleArchitecture, par, le })
  }
  const avisFamilles = [...parCible.values()]
  if (avisFamilles.length > MAX_AVIS_FAMILLES) return err(validation('avis', 'trop_long'))
  if (JSON.stringify(avisFamilles) === JSON.stringify(app.architecture.avisFamilles)) return ok(app)
  return ok({ ...app, architecture: { ...app.architecture, avisFamilles } })
}

/**
 * Note d'architecture de niveau 2 (UX-E10-F06, RG-NAR-02, 05) : un avis par famille de règles ou par principe actif (LLD N6-1, N6-2).
 * Un avis inchangé garde sa trace ; sans changement, rien n'est écrit.
 */
export const evaluerFamilles =
  (deps: DepsEcriture) =>
  async (entree: EntreeEvaluerFamilles): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'evaluerFamilles', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    const controle = controlerAvis(entree.avis)
    if (!controle.ok) return controle
    return enEcriture(async () => {
      const principes = await controlerPrincipes(deps, entree.avis)
      if (!principes.ok) return principes
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const app = lu.valeur
      const applique = appliquerAvis(app, entree.avis, par, deps.horloge.aujourdhui())
      if (!applique.ok) return applique
      if (applique.valeur === app) return ok(app)
      const ecrit = await enregistrer(deps, applique.valeur, par, noteAction('evaluerFamilles'))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }
