import { attendusEvalues, dossierDePorte, ATTENDUS_DERIVES, type Decision, type Initiative, type RevueEngagement } from '@cadre/domaine'
import { attendusParametres, contexteAttendusRevue } from '../commandes/revues-commun.ts'
import { parametrageValidation } from '../commandes/validation.ts'
import type { DepsRoadmap } from './roadmap-campagne.ts'

// Dossier d'une porte (UX-E35, LLD parcours-portes-serveur § 2.2) : une seule source, lue par `lireGesteDecision` et `lireSeanceGeste`. La règle est dans le domaine
// (`dossierDePorte`) ; ici l'application fournit les faits de la revue (recueil, pièces fournies, séance, avis) et le nombre de scénarios de la décision.

export type DossierPorte = { readonly presents: number; readonly attendus: number; readonly manquants: readonly string[] }

/** Revue d'engagement visée par une décision `porte` (lien `franchit`) avec son initiative lue de l'index ; `undefined` pour toute autre décision ou si elle ne se lit pas. */
export const revueDeLaDecisionLue = async (deps: DepsRoadmap, d: Pick<Decision, 'typeDecision' | 'liens'>): Promise<{ readonly initiative: Initiative; readonly revue: RevueEngagement } | undefined> => {
  const l = d.liens.find((x): x is Extract<Decision['liens'][number], { type: 'franchit' }> => x.type === 'franchit')
  if (d.typeDecision !== 'porte' || l === undefined) return undefined
  const ini = await deps.index.lire(l.cible)
  if (ini?.type !== 'initiative') return undefined
  const revue = ini.revues.find((r) => r.id === l.revue)
  return revue === undefined ? undefined : { initiative: ini, revue }
}

/**
 * Dossier d'une décision de revue ; `undefined` pour toute autre décision, ou quand l'initiative ou la revue ne se lit pas (la règle générique des arbitrages s'applique alors).
 * Une revue tranchée par cette décision se lit dans son instantané figé (comme `scoreRevue`) ; une revue rouverte ou en cours se lit en direct.
 */
export const dossierPorteDe = async (deps: DepsRoadmap, d: Decision): Promise<DossierPorte | undefined> => {
  const visee = await revueDeLaDecisionLue(deps, d)
  if (visee === undefined) return undefined
  const { initiative: ini, revue } = visee
  const param = await parametrageValidation(deps)
  const recueil = attendusParametres(param, revue.type)
  const exiges = revue.type === 'b' ? ATTENDUS_DERIVES.b.filter((c) => c === 'hld' || c === 'analyse_secu') : []
  const codes = [...new Set([...recueil, ...exiges])]
  const figee = revue.issue !== null && revue.decision === d.id && revue.instantane !== null ? revue.instantane : null
  const fournis = new Set(
    figee === null
      ? attendusEvalues(ini, revue, codes, contexteAttendusRevue(deps, ini)).filter((a) => a.statut === 'fourni').map((a) => a.code)
      : figee.attendus.filter((a) => a.statut === 'fourni').map((a) => a.code),
  )
  const prerequis = revue.type === 'intermediaire' ? null : param.portes[revue.type].prerequis
  return dossierDePorte({
    type: revue.type, recueil, fournis, seancePlanifiee: revue.seance !== null, scenarios: d.options.length,
    designAuthorityExigee: revue.type === 'b' || prerequis === 'avis_architecture', designAuthorityPassee: revue.avis !== null,
  })
}
