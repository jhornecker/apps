import { lireDecisionRevue } from '../requetes/decision-revue.ts'
import type { DepsPortefeuilles } from '../requetes/portefeuilles.ts'
import { lireRevues } from '../requetes/revues-vue.ts'
import { lireProchaineEtape } from '../requetes/prochaine-etape.ts'
import { lirePreparationPorte } from '../requetes/preparation-porte.ts'
import { demanderAvisArchitectureRevue, forcerAttendu, renseignerAttenduRevue } from './revues-attendus.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from './revues-decision.ts'
import { modifierRevue, preparerRevue, retirerRevue } from './revues-gestion.ts'
import { rattacherDecisionRevue } from './rattacher-decision-revue.ts'
import { definirCriteresDecision, definirDocumentDecision, definirOptionsDecision } from './revues-options.ts'
import type { DepsRevues } from './revues-commun.ts'

/**
 * Use cases des revues d'engagement (UX-E21-R4), composés pour une identité. Ils seront ajoutés à `composerUseCases` (`composition.ts`, réservé à la refonte d'API, LLD § 8.11) :
 * en attendant, l'API les compose ici (`routes-revues.ts`).
 */
export const composerRevues = (deps: DepsRevues & DepsPortefeuilles) => ({
  preparerRevue: preparerRevue(deps),
  modifierRevue: modifierRevue(deps),
  retirerRevue: retirerRevue(deps),
  renseignerAttenduRevue: renseignerAttenduRevue(deps),
  forcerAttendu: forcerAttendu(deps),
  demanderAvisArchitectureRevue: demanderAvisArchitectureRevue(deps),
  proposerDecisionRevue: proposerDecisionRevue(deps),
  definirOptionsDecision: definirOptionsDecision(deps),
  definirCriteresDecision: definirCriteresDecision(deps),
  rattacherDecisionRevue: rattacherDecisionRevue(deps),
  definirDocumentDecision: definirDocumentDecision(deps),
  rendreDecisionRevue: rendreDecisionRevue(deps),
  lireRevues: lireRevues(deps),
  lirePreparationPorte: lirePreparationPorte(deps),
  lireProchaineEtape: lireProchaineEtape(deps),
  lireDecisionRevue: lireDecisionRevue(deps),
})

export type UseCasesRevues = ReturnType<typeof composerRevues>
