import { err, InstanceId, ok, pointsATrancher, type Decision, type Evaluation, type Lien, type Result, type Verdict } from '@cadre/domaine'
import { typeDecisionPermis } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, enEcriture, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeRedigerAdrEvaluation = { id: string; decideur: string; seance?: string | undefined }

const TITRE_MAX = 200

const ligne = (v: Verdict, titres: ReadonlyMap<string, string>, detail: string | null): string =>
  `- ${v.regle} · ${titres.get(v.regle) ?? ''}${detail === null ? '' : ` : ${detail}`}`

/** Corps de l'ADR (LLD N7-3) : les points à trancher (questions) et les écarts (NC créées ou proposées), composés depuis les données. */
const corpsAdr = (evaluation: Evaluation, titres: ReadonlyMap<string, string>): string => {
  const { questions, ecarts } = pointsATrancher(evaluation)
  return [
    '## Contexte', `Points issus de l'évaluation d'architecture ${evaluation.id}.`,
    ...(questions.length === 0 ? [] : ['', '## Points à trancher', '', ...questions.map((v) => ligne(v, titres, v.question))]),
    ...(ecarts.length === 0 ? [] : ['', '## Écarts', '', ...ecarts.map((v) => ligne(v, titres, v.nc ?? v.gravite))]),
    '', '## Options', '_À compléter._', '', '## Décision', '_À compléter._', '',
  ].join('\n')
}

/**
 * Rédige l'ADR des points à trancher d'une évaluation (UX-E10-F07, LLD N7-3) : décision `adr` en brouillon qui cite l'évaluation
 * (lien `cite`), inscrite à la séance planifiée choisie (`inscrit_a`) ; sinon elle suit le parcours ADR (inscription à la soumission).
 * Extension Architecture exigée. Permis après validation (une création). Refus `aucun_point`, `adr_deja_redige`.
 */
export const redigerAdrEvaluation =
  (deps: DepsEcriture) =>
  async (entree: EntreeRedigerAdrEvaluation): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'redigerAdrEvaluation', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    const permis = typeDecisionPermis(deps, 'adr')
    if (!permis.ok) return permis
    const decideur = typeof entree.decideur === 'string' ? entree.decideur.trim() : ''
    if (decideur === '' || decideur.length > 200) return err(validation('decideur', 'valeur_invalide'))
    if (entree.seance !== undefined && !InstanceId.safeParse(entree.seance).success) return err(validation('seance', 'id_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'evaluation')
      if (!lu.ok) return lu
      const evaluation = lu.valeur
      const { questions, ecarts } = pointsATrancher(evaluation)
      if (questions.length === 0 && ecarts.length === 0) return err(validation('verdicts', 'aucun_point'))
      const citante = (await deps.depot.lister('decision')).find((d) => d.liens.some((l) => l.type === 'cite' && l.cible === evaluation.id))
      if (citante !== undefined) return err(validation('id', 'adr_deja_redige'))
      const liens: Lien[] = [{ type: 'cite', cible: evaluation.id }]
      if (entree.seance !== undefined) {
        const seance = await charger(deps.depot, entree.seance, 'instance')
        if (!seance.ok) return seance
        if (seance.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: seance.valeur.id, statut: seance.valeur.statut })
        liens.push({ type: 'inscrit_a', cible: seance.valeur.id, ordre: null, dureeMin: null, issue: null })
      }
      const titres = new Map<string, string>()
      for (const v of [...questions, ...ecarts]) {
        const r = await deps.depot.lire(v.regle)
        if (r.ok) titres.set(v.regle, r.valeur.titre)
      }
      const id = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(deps, id, {
        id, type: 'decision', typeDecision: 'adr', statut: 'brouillon', titre: `ADR · ${evaluation.titre}`.slice(0, TITRE_MAX), decideur,
        corps: corpsAdr(evaluation, titres), liens, creeLe: deps.horloge.aujourdhui(), creePar: par,
      }, par)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
