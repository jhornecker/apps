import { compareDatesIso, DecisionId, err, InstanceId, ok, seanceConvient, type Decision, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { extensionsActives } from '../extensions.ts'
import { objetVisible } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, ecrireObjet, enEcriture, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { DECISION_EN_COURS, inscriptionOuverte, prochainOrdre, refusSeanceFermee, refusSeanceNeConvientPas, suivreSeanceDeLaPorte } from './seances-points.ts'
import { liensApresSeance } from './revues-commun.ts'
import { evenementDecision } from './trace-decision.ts'

// Replanifier un point (UX-E35-P2, LLD parcours-portes-serveur § 4.2) : déplace le point sans issue d'une décision vers une autre séance à venir du même type d'instance ; la durée est
// gardée, le point prend le dernier rang de la séance d'arrivée. Pour une porte, la séance de la revue suit (même code que `modifierRevue` : `controlerSeance`, `liensApresSeance`).

export const EntreeReplanifierPoint = z.strictObject({ decision: DecisionId, de: InstanceId, vers: InstanceId })
export type EntreeReplanifierPoint = z.input<typeof EntreeReplanifierPoint>

const invalide = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', e.issues[0]?.message ?? 'invalide')

/**
 * Refus : rôle (architecte), décision rendue, point absent de `de` ou déjà tranché (`point_introuvable`), séance de départ ou d'arrivée tenue ou close, arrivée passée
 * (`seance_passee`), arrivée identique au départ, séance qui ne convient pas. La trace de la décision dit « Replanifiée de INS-x vers INS-y ».
 */
export const replanifierPoint =
  (deps: DepsEcriture) =>
  async (entree: EntreeReplanifierPoint): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeReplanifierPoint.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const acces = autoriser(deps, 'replanifierPoint', e.decision)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (e.de === e.vers) return err(validation('vers', 'meme_seance'))
    return enEcriture(async () => {
      const lue = await charger(deps.depot, e.decision, 'decision')
      if (!lue.ok) return lue
      const decision = lue.valeur
      if (!objetVisible({ type: decision.type, typeDecision: decision.typeDecision }, extensionsActives(deps))) return err({ code: 'objet_introuvable', id: decision.id })
      if (!DECISION_EN_COURS(decision)) return err({ code: 'etat_incompatible', id: decision.id, statut: decision.statut })
      const point = inscriptionOuverte(decision)
      if (point?.cible !== e.de) return err(validation('de', 'point_introuvable'))
      const depart = await charger(deps.depot, e.de, 'instance')
      if (!depart.ok) return depart
      const ferme = refusSeanceFermee(deps, depart.valeur)
      if (ferme !== null) return err(ferme)
      const arrivee = await charger(deps.depot, e.vers, 'instance')
      if (!arrivee.ok) return arrivee
      const fermee = refusSeanceFermee(deps, arrivee.valeur)
      if (fermee !== null) return err(fermee)
      if (compareDatesIso(arrivee.valeur.date, deps.horloge.aujourdhui()) < 0) return err(validation('vers', 'seance_passee'))
      const iniPorte = await suivreSeanceDeLaPorte(deps, decision, arrivee.valeur, auteur)
      if (!iniPorte.ok) return iniPorte
      const estPorte = decision.typeDecision === 'porte' && decision.liens.some((l) => l.type === 'franchit')
      if (!estPorte && !seanceConvient(decision, arrivee.valeur)) return err(refusSeanceNeConvientPas())
      // D6 : « requis avant » désigne la séance de départ ? Il suit le point, sinon la fiche garde l'ancienne séance.
      const suivi = decision.liens.map((l) => (l.type === 'decide_pour' && l.requisAvant === e.de ? { ...l, requisAvant: e.vers } : l))
      const liens = liensApresSeance(suivi, e.de, e.vers, { ordre: await prochainOrdre(deps, e.vers), dureeMin: point.dureeMin })
      const trace = evenementDecision(decision, { date: deps.horloge.aujourdhui(), auteur }, { nature: 'transition', vers: decision.statut, motif: `Replanifiée de ${e.de} vers ${e.vers}` })
      const preparee = await preparer(deps, { ...decision, liens, trace: [...decision.trace, trace] }, auteur)
      if (!preparee.ok) return preparee
      if (iniPorte.valeur !== null) {
        const i = await ecrireObjet(deps, iniPorte.valeur, auteur)
        if (!i.ok) return i
      }
      const ecrit = await ecrireObjet(deps, preparee.valeur, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
