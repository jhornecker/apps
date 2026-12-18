import { EntreeProchaineEtape, EntreePreparationPorte, EntreeDefinirCriteresDecision, EntreeDefinirDocumentDecision, EntreeDefinirOptionsDecision, EntreeRouvrirDecision, EntreeRattacherDecisionRevue, EntreeDemanderAvisRevue, EntreeForcerAttendu, EntreeModifierRevue, EntreePreparerRevue, EntreeProposerDecisionRevue, EntreeRendreDecisionRevue, EntreeRenseignerAttenduRevue, EntreeRetirerRevue, EntreeRouvrirPorte } from '@cadre/application'
import { DecisionId, IniId, RevueEngagement, RevueIniId } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'
import { sortieObjet } from './routes-communs.ts'
import { SortieDecisionRevue, SortieRevues } from './routes-revues-sorties.ts'

// Revues d'engagement (UX-E21-R4, LLD § 8.10) : chemins en anglais, gestes à l'infinitif en dernier segment. Les use cases sont dans la composition (`composerUseCases`).

const SortieResultatRevue = z.object({ revue: RevueEngagement, regularisation: z.boolean() })
const SortieRevueRetiree = z.object({ revue: RevueIniId })
const SortieAttendu = z.object({ revue: RevueIniId, code: z.string() })

export const enregistrerRoutesRevues = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  lecture(serveur, deps, '/initiatives/:id/reviews', z.object({ id: IniId }), SortieRevues, (c, e) => c.lireRevues(e))
  lecture(serveur, deps, '/initiatives/:id/gate-preparation', EntreePreparationPorte, z.record(z.string(), z.unknown()), (c, e) => c.lirePreparationPorte(e))
  lecture(serveur, deps, '/initiatives/:id/next-step', EntreeProchaineEtape, z.record(z.string(), z.unknown()), (c, e) => c.lireProchaineEtape(e))
  commande(serveur, deps, 'preparerRevue', EntreePreparerRevue, SortieResultatRevue, (c, e) => c.preparerRevue(e))
  commande(serveur, deps, 'modifierRevue', EntreeModifierRevue, SortieResultatRevue, (c, e) => c.modifierRevue(e))
  commande(serveur, deps, 'retirerRevue', EntreeRetirerRevue, SortieRevueRetiree, (c, e) => c.retirerRevue(e))
  commande(serveur, deps, 'renseignerAttenduRevue', EntreeRenseignerAttenduRevue, SortieAttendu, (c, e) => c.renseignerAttenduRevue(e))
  commande(serveur, deps, 'forcerAttendu', EntreeForcerAttendu, SortieAttendu, (c, e) => c.forcerAttendu(e))
  commande(serveur, deps, 'demanderAvisArchitectureRevue', EntreeDemanderAvisRevue, sortieObjet, (c, e) => c.demanderAvisArchitectureRevue(e))
  commande(serveur, deps, 'proposerDecisionRevue', EntreeProposerDecisionRevue, sortieObjet, (c, e) => c.proposerDecisionRevue(e))
}

/** Décisions de comité liées à une revue (options, document, lecture, décision rendue). */
export const enregistrerRoutesDecisionsRevue = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  lecture(serveur, deps, '/decisions/committee/:decision/review', z.object({ decision: DecisionId }), SortieDecisionRevue, (c, e) => c.lireDecisionRevue(e))
  commande(serveur, deps, 'definirOptionsDecision', EntreeDefinirOptionsDecision, sortieObjet, (c, e) => c.definirOptionsDecision(e))
  commande(serveur, deps, 'definirDocumentDecision', EntreeDefinirDocumentDecision, sortieObjet, (c, e) => c.definirDocumentDecision(e))
  commande(serveur, deps, 'definirCriteresDecision', EntreeDefinirCriteresDecision, sortieObjet, (c, e) => c.definirCriteresDecision(e))
  commande(serveur, deps, 'rattacherDecisionRevue', EntreeRattacherDecisionRevue, sortieObjet, (c, e) => c.rattacherDecisionRevue(e))
  commande(serveur, deps, 'rouvrirDecision', EntreeRouvrirDecision, sortieObjet, (c, e) => c.rouvrirDecision(e))
  commande(serveur, deps, 'rouvrirPorte', EntreeRouvrirPorte, sortieObjet, (c, e) => c.rouvrirPorte(e))
  commande(serveur, deps, 'rendreDecisionRevue', EntreeRendreDecisionRevue, sortieObjet, (c, e) => c.rendreDecisionRevue(e))
}
