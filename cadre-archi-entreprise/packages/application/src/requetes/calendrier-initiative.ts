import { err, IniId, ok, type Result, type SaisieCalendrier } from '@cadre/domaine'
import { z } from 'zod'
import { resoudreSurInitiative, sortieCalendrier, SaisieCalendrierEntree, type SortieCalendrier } from '../commandes/calendrier-initiative.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import type { DepsEcriture } from '../commandes/commun.ts'

const EntreeApercu = z.strictObject({ id: IniId, saisie: SaisieCalendrierEntree })
export type EntreeApercuCalendrier = { id: IniId; saisie: SaisieCalendrier }

type DepsApercu = DepsRequete & Pick<DepsEcriture, 'portefeuilles'>

/**
 * Aperçu du calendrier (UX-E20-F06) : le même calcul que `definirCalendrier`, rien n'est écrit. Le formulaire montre la fin ou le début avant d'enregistrer ;
 * un refus de la commande (durée sous les lots, exercice clos, `calendrier_incomplet`) est annoncé dès l'aperçu. Droit : lecture de la fiche.
 */
export const apercuCalendrier =
  (deps: DepsApercu) =>
  async (entree: EntreeApercuCalendrier): Promise<Result<SortieCalendrier, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuCalendrier', entree.id)
    if (!acces.ok) return acces
    const lu = EntreeApercu.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const ini = await deps.index.lire(lu.data.id)
    if (ini?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const r = await resoudreSurInitiative({ ...deps, depot: deps.depot }, ini, lu.data.saisie)
    return r.ok ? ok(sortieCalendrier(r.valeur, acces.valeur)) : r
  }
