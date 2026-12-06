import { applicationEvaluee, echangesEnQuestion, err, ok, RegId, verdictEffectif, type Evaluation, type Nc, type Result, type Verdict } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, enEcriture, enregistrer, noteAction, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeCreerNcDepuisEvaluation = { id: string; regles?: readonly string[] | undefined }
export type SortieCreerNcDepuisEvaluation = { evaluation: Evaluation; nc: Nc[] }

const TITRE_MAX = 200

/** Corps de la NC : l'explication et la preuve du verdict, en données relues (aucune instruction n'y est suivie). */
const corpsNc = (evaluation: Evaluation, v: Verdict): string =>
  [
    `Écart relevé par l'évaluation ${evaluation.id}.`,
    ...(v.explication === null ? [] : ['', v.explication]),
    ...(v.preuve === null ? [] : ['', `Preuve : ${v.preuve.source}${v.preuve.repere === null ? '' : ` (${v.preuve.repere})`}`, ...(v.preuve.extrait === null ? [] : [`> ${v.preuve.extrait}`])]),
  ].join('\n')

/**
 * Crée les NC des écarts (UX-E10-F07, RG-EVA-08, LLD N7-10) : chaque écart effectif sans NC (ou ceux des règles citées) donne une NC
 * `ouverte`, source `evaluation`, gravité du verdict, liens `viole` et `concerne` ; l'ID est noté dans le verdict. Permis après
 * validation (une création). Refus `aucune_nc_a_creer`.
 */
export const creerNcDepuisEvaluation =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerNcDepuisEvaluation): Promise<Result<SortieCreerNcDepuisEvaluation, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerNcDepuisEvaluation', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    for (const [i, r] of (entree.regles ?? []).entries()) if (!RegId.safeParse(r).success) return err(validation(`regles.${i}`, 'regle_inconnue'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'evaluation')
      if (!lu.ok) return lu
      const evaluation = lu.valeur
      const application = applicationEvaluee(evaluation)
      if (application === null) return err(validation('liens', 'application_absente'))
      const enQuestion = echangesEnQuestion(evaluation.graphe)
      const visees = entree.regles === undefined ? null : new Set<string>(entree.regles)
      const ecarts = evaluation.verdicts.filter((v) => v.nc === null && verdictEffectif(v, enQuestion) === 'ecart' && (visees === null || visees.has(v.regle)))
      if (ecarts.length === 0) return err(validation('verdicts', 'aucune_nc_a_creer'))
      const le = deps.horloge.aujourdhui()
      const creees = new Map<string, Nc>()
      for (const v of ecarts) {
        const regle = await deps.depot.lire(v.regle)
        const titreRegle = regle.ok ? regle.valeur.titre : v.regle
        const id = await prochainId(deps.depot, 'nc')
        const ecrit = await creerAvecId(deps, id, {
          id, type: 'nc', statut: 'ouverte', titre: `${v.regle} · ${titreRegle}`.slice(0, TITRE_MAX), gravite: v.gravite, source: 'evaluation',
          corps: corpsNc(evaluation, v), liens: [{ type: 'viole', cible: v.regle }, { type: 'concerne', cible: application }], creeLe: le, creePar: par,
        }, par)
        if (!ecrit.ok) return ecrit
        creees.set(v.regle, ecrit.valeur as Nc)
      }
      const verdicts = evaluation.verdicts.map((v) => ({ ...v, nc: creees.get(v.regle)?.id ?? v.nc }))
      const ecrit = await enregistrer(deps, { ...evaluation, verdicts }, par, noteAction('creerNcDepuisEvaluation'))
      if (!ecrit.ok) return ecrit
      return ok({ evaluation: ecrit.valeur as Evaluation, nc: [...creees.values()] })
    })
  }

