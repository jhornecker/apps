import { agregerObservations, err, evaluerAlertes, FENETRE_SANTE_DEFAUT, FenetreSante, ok, statutGlobal, type Result, type VueSante } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import type { Assistant } from '../ports/assistant.ts'
import type { LectureMesures } from '../ports/observabilite.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type DepsSante = DepsRequete & { observabilite?: LectureMesures | undefined; assistant?: Assistant | undefined }

const EntreeSante = z.strictObject({ fenetre: FenetreSante.optional() })

/**
 * Page de santé (L5-E02) : lecture seule, réservée à l'administrateur (l'architecte). Tout chiffre est calculé par le domaine à partir des
 * seules mesures retenues ; les mesures d'une extension inactive sont écartées avant l'agrégation. Rien ne bloque : un écart lève une alerte.
 */
export const lireSante =
  (deps: DepsSante) =>
  async (entree: { fenetre?: number | undefined } = {}): Promise<Result<VueSante, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSante')
    if (!acces.ok) return acces
    const lu = EntreeSante.safeParse(entree.fenetre === undefined ? {} : { fenetre: entree.fenetre })
    if (!lu.success) return err({ code: 'validation', chemin: 'fenetre', detail: 'fenetre_invalide' })
    const fenetreMin = lu.data.fenetre ?? FENETRE_SANTE_DEFAUT
    const instant = deps.horloge.maintenant()
    const depuis = new Date(Date.parse(instant) - fenetreMin * 60_000).toISOString()
    const mesures = deps.observabilite?.instantane()
    const observations = agregerObservations({
      evenements: mesures?.evenements ?? [],
      depuis,
      extensions: extensionsActives(deps),
      ...(mesures === undefined ? {} : { tronque: mesures.tronque }),
    })
    const alertes = evaluerAlertes(observations)
    return ok({
      instant,
      demarreLe: mesures?.demarreLe ?? instant,
      depuis,
      fenetreMin,
      mesuresActives: mesures !== undefined,
      assistantActif: deps.assistant?.actif === true,
      statut: statutGlobal(alertes),
      alertes: [...alertes],
      observations,
    })
  }
