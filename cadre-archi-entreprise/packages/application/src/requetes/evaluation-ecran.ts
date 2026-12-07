import {
  contradictionsOuvertes, DateIso, InstanceId, ModeEchange, pointsATrancher, prochaineSeance, typesDecisionDisponibles, type Disposition, type Evaluation, type Extension, type Instance,
} from '@cadre/domaine'
import { z } from 'zod'
import type { Utilisateur } from '../ports/identite.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste, permis, A_VENIR } from './notation-parc.ts'

// Gestes et créations de l'écran d'une évaluation (UX-E10-F11, maquettes 03 et 04) : le serveur dit ce qui est permis et pourquoi pas ;
// les use cases revalident.

export const GestesEvaluation = z.strictObject({
  modifierGraphe: Geste,
  validerGraphe: Geste,
  verdicts: Geste,
  creerNc: Geste,
  redigerAdr: Geste,
  validerEvaluation: Geste,
  exporterPptx: Geste,
  /** Assistant de l'évaluation (F13) : lot L6. */
  assistant: Geste,
})
export type GestesEvaluation = z.infer<typeof GestesEvaluation>

/** Encadré « À créer après validation » (RG-VEV-07) : NC des écarts sans NC, questions des règles indéterminées, prochaine revue. */
export const CreationsEvaluation = z.strictObject({
  nc: z.number().int(),
  questions: z.number().int(),
  prochaineSeance: z.strictObject({ id: InstanceId, titre: z.string(), date: DateIso }).nullable(),
})
export type CreationsEvaluation = z.infer<typeof CreationsEvaluation>

const refus = (raison: Geste['raison']): Geste => ({ permis: false, raison })
const PERMIS: Geste = { permis: true, raison: null }

/** Le premier refus de la liste, sinon permis. */
const premier = (...conditions: readonly (Geste | null)[]): Geste => conditions.find((c): c is Geste => c !== null && !c.permis) ?? PERMIS

/** Écarts effectifs sans NC : ceux que « Créer les NC » créerait. */
export const ecartsSansNc = (evaluation: Pick<Evaluation, 'graphe' | 'verdicts'>): string[] =>
  pointsATrancher(evaluation).ecarts.filter((v) => v.nc === null).map((v) => v.regle)

export const gestesEvaluation = (
  u: Utilisateur, evaluation: Evaluation, extensions: readonly Extension[], adrRedige: boolean,
): GestesEvaluation => {
  const validee = evaluation.statut === 'validee' ? refus('validee') : null
  const grapheValide = evaluation.grapheValideLe !== null ? refus('graphe_valide') : null
  const grapheNonValide = evaluation.grapheValideLe === null ? refus('graphe_non_valide') : null
  const { questions, ecarts } = pointsATrancher(evaluation)
  const architecture = extensions.includes('architecture') ? null : refus('extension_inactive')
  const adr = typesDecisionDisponibles(extensions).includes('adr') ? null : refus('extension_inactive')
  return {
    modifierGraphe: premier(geste(u, 'modifierGraphe'), validee, grapheValide),
    validerGraphe: premier(geste(u, 'validerGraphe'), validee, grapheValide, contradictionsOuvertes(evaluation.graphe).length > 0 ? refus('contradictions') : null),
    verdicts: premier(geste(u, 'enregistrerVerdict'), validee, grapheNonValide),
    creerNc: premier(geste(u, 'creerNcDepuisEvaluation'), architecture, ecartsSansNc(evaluation).length === 0 ? refus('aucune_nc') : null),
    redigerAdr: premier(geste(u, 'redigerAdrEvaluation'), adr, adrRedige ? refus('adr_deja_redige') : null, questions.length + ecarts.length === 0 ? refus('aucun_point') : null),
    validerEvaluation: premier(geste(u, 'validerEvaluation'), validee, grapheNonValide),
    exporterPptx: permis(u, 'telechargerSchemaEvaluation') ? PERMIS : refus('role'),
    assistant: A_VENIR,
  }
}

/** Créations : NC à créer, questions à inscrire, prochaine séance planifiée d'une ADR. */
export const creationsEvaluation = (evaluation: Evaluation, seances: readonly Instance[], aujourdhui: string): CreationsEvaluation => {
  const prochaine = prochaineSeance({ typeDecision: 'adr', typeInstance: null, portefeuille: null }, seances, aujourdhui as DateIso)
  return {
    nc: ecartsSansNc(evaluation).length,
    questions: pointsATrancher(evaluation).questions.length,
    prochaineSeance: prochaine === null ? null : { id: prochaine.id, titre: prochaine.titre, date: prochaine.date },
  }
}

/** Trait d'un lien des aperçus C1 / C2 (RG-VEV-03 ; « étendu aux modes d'échange ») : le mode de l'échange et s'il est laissé en question. */
export const TraitLien = z.strictObject({ mode: ModeEchange.nullable(), enQuestion: z.boolean() })
export type TraitLien = z.infer<typeof TraitLien>

/**
 * Traits des liens d'une disposition, dans l'ordre de ses liens : chaque lien est rapproché des échanges du graphe dont il est la projection
 * (C2 : mêmes extrémités ; C1 : conteneurs projetés sur le système étudié), et du même libellé. Premier échange trouvé : son mode.
 */
export const traitsLiens = (disposition: Disposition | null, evaluation: Pick<Evaluation, 'graphe'>, enQuestion: readonly string[]): TraitLien[] | null => {
  if (disposition === null) return null
  const systeme = disposition.noeuds.find((n) => n.type === 'systeme')?.cle ?? null
  const conteneurs = new Set(evaluation.graphe.elements.filter((e) => e.type === 'conteneur').map((e) => e.cle))
  const projete = (cle: string): string => (systeme !== null && conteneurs.has(cle) ? systeme : cle)
  return disposition.liens.map((l) => {
    const echanges = evaluation.graphe.echanges.filter((x) => projete(x.de) === l.de && projete(x.vers) === l.vers && x.libelle.slice(0, 80) === l.libelle)
    return { mode: echanges[0]?.mode ?? null, enQuestion: echanges.some((x) => enQuestion.includes(x.cle)) }
  })
}
