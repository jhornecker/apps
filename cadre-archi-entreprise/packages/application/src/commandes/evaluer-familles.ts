import { AppId, AvisFamilleArchitecture, CibleAvis, err, MAX_AVIS_FAMILLES, ok, RegId, type Application, type AvisFamille, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeEvaluerFamilles = {
  id: string
  /** Avis posés (`null` retire l'avis de la cible) ; les cibles non citées gardent leur avis (RG-NAR-05). */
  avis: readonly { cible: string; avis: string | null }[]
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
    if (!Array.isArray(entree.avis) || entree.avis.length === 0) return err(validation('avis', 'aucun_champ'))
    if (entree.avis.length > MAX_AVIS_FAMILLES) return err(validation('avis', 'trop_long'))
    const cibles = new Set<string>()
    for (const [i, a] of entree.avis.entries()) {
      const cible = CibleAvis.safeParse(a.cible)
      if (!cible.success) return err(validation(`avis.${i}.cible`, 'famille_inconnue'))
      if (cibles.has(cible.data)) return err(validation(`avis.${i}.cible`, 'cible_en_double'))
      cibles.add(cible.data)
      if (a.avis !== null && !AvisFamilleArchitecture.safeParse(a.avis).success) return err(validation(`avis.${i}.avis`, 'valeur_invalide'))
    }
    return enEcriture(async () => {
      // Une règle citée doit être un principe actif (LLD N6-2).
      for (const [i, a] of entree.avis.entries()) {
        const id = RegId.safeParse(a.cible)
        if (!id.success) continue
        const regle = await deps.depot.lire(id.data)
        if (!regle.ok || regle.valeur.type !== 'regle' || regle.valeur.statut !== 'active' || regle.valeur.niveau !== 'principe') return err(validation(`avis.${i}.cible`, 'regle_inconnue'))
      }
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const app = lu.valeur
      const le = deps.horloge.aujourdhui()
      const parCible = new Map<string, AvisFamille>(app.architecture.avisFamilles.map((a) => [a.cible, a]))
      for (const a of entree.avis) {
        const actuel = parCible.get(a.cible)
        if (a.avis === null) parCible.delete(a.cible)
        else if (actuel?.avis !== a.avis) parCible.set(a.cible, { cible: a.cible as CibleAvis, avis: a.avis as AvisFamilleArchitecture, par, le })
      }
      const avisFamilles = [...parCible.values()]
      if (avisFamilles.length > MAX_AVIS_FAMILLES) return err(validation('avis', 'trop_long'))
      if (JSON.stringify(avisFamilles) === JSON.stringify(app.architecture.avisFamilles)) return ok(app)
      const ecrit = await enregistrer(deps, { ...app, architecture: { ...app.architecture, avisFamilles } }, par, noteAction('evaluerFamilles'))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }
