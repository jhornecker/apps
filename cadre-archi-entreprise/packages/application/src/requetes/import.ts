import { err, ok, LotId as SchemaLotId, type LotImport, type ResumeLot, type Result } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { DepsImport } from '../commandes/import.ts'
import { autoriser } from '../securite/autoriser.ts'
import { LANGUES, NOMS_GABARITS, type Langue, type NomGabarit } from '../import/gabarits.ts'
import { budgetActif } from '../extensions.ts'

const resume = (l: LotImport): ResumeLot => ({
  id: l.id, fichier: l.fichier, auteur: l.auteur, deposeLe: l.deposeLe, total: l.objets.length,
  aRevoir: l.objets.filter((o) => o.statut === 'a_revoir').length,
  valides: l.objets.filter((o) => o.statut === 'valide').length,
  rejetes: l.objets.filter((o) => o.statut === 'rejete').length,
  fusionnes: l.objets.filter((o) => o.statut === 'fusionne').length,
  arbitres: l.objets.filter((o) => o.statut === 'arbitre').length,
  avecErreurs: l.objets.filter((o) => o.statut === 'a_revoir' && o.erreurs.length > 0).length,
  avecDoublons: l.objets.filter((o) => o.statut === 'a_revoir' && o.doublons.length > 0).length,
})

/** Lots d'import, du plus récent au plus ancien. */
export const listerLotsImport =
  (deps: DepsImport) =>
  async (): Promise<Result<readonly ResumeLot[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerLotsImport')
    if (!acces.ok) return acces
    const lots = [...(await deps.preparation.lister())].sort((a, b) => (a.id < b.id ? 1 : -1))
    return ok(lots.map(resume))
  }

export const lireLotImport =
  (deps: DepsImport) =>
  async (entree: { lot: string }): Promise<Result<LotImport, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireLotImport', entree.lot)
    if (!acces.ok) return acces
    const id = SchemaLotId.safeParse(entree.lot)
    if (!id.success) return err(validation('lot', 'id_invalide'))
    const lot = await deps.preparation.lire(id.data)
    return lot === undefined ? err({ code: 'objet_introuvable', id: entree.lot }) : ok(lot)
  }

export type FichierGabarit = { readonly nom: string; readonly contenu: Uint8Array }

/** Gabarit xlsx d'un type d'import, dans la langue demandée. */
export const obtenirGabarit =
  (deps: DepsImport) =>
  async (entree: { gabarit: string; langue?: string | undefined }): Promise<Result<FichierGabarit, ErreurCommande>> => {
    const acces = autoriser(deps, 'obtenirGabarit')
    if (!acces.ok) return acces
    const nom = (NOMS_GABARITS as readonly string[]).includes(entree.gabarit) ? (entree.gabarit as NomGabarit) : undefined
    if (nom === undefined) return err(validation('gabarit', 'gabarit_inconnu'))
    const langue = (LANGUES as readonly string[]).includes(entree.langue ?? 'fr') ? ((entree.langue ?? 'fr') as Langue) : undefined
    if (langue === undefined) return err(validation('langue', 'langue_inconnue'))
    return ok({ nom: `gabarit-${nom}-${langue}.xlsx`, contenu: deps.gabarits.produire(nom, langue, { budget: budgetActif(deps) }) })
  }
