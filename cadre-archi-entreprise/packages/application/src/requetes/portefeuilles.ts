import { alertesRattachement, err, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type AlerteRattachement, type IniId, type Result } from '@cadre/domaine'
import type { EtatParametragePortefeuilles, LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DepsRequete } from './commun.ts'

export type DepsPortefeuilles = DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

const DEFAUT = async (): Promise<EtatParametragePortefeuilles> => ({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' })

/** Paramétrage des portefeuilles et des origines (le fichier, le dernier valide ou le défaut). Aucun champ de l'extension Capacité. */
export const lirePortefeuilles =
  (deps: DepsPortefeuilles) =>
  async () => {
    const acces = autoriser(deps, 'lirePortefeuilles')
    if (!acces.ok) return acces
    const etat = await (deps.portefeuilles?.lire() ?? DEFAUT())
    const p = etat.parametrage
    return ok({
      origines: p.origines,
      portefeuilles: p.portefeuilles,
      unitePlanification: p.unitePlanification,
      horizonMois: p.horizonMois,
      erreur: etat.erreur,
      source: etat.source,
    })
  }

/** Alertes de rattachement d'une initiative (RG-PF-01) : « à rattacher » ou code inconnu. Jamais bloquantes. */
export const alertesInitiative =
  (deps: DepsPortefeuilles) =>
  async (entree: { id: IniId }): Promise<Result<{ alertes: readonly AlerteRattachement[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'alertesInitiative', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const etat = await (deps.portefeuilles?.lire() ?? DEFAUT())
    return ok({ alertes: alertesRattachement(objet, etat.parametrage) })
  }
