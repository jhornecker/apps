import { applicationEvaluee, echangesEnQuestion, err, ok, RegId, verdictEffectif, type Evaluation, type Nc, type Result, type Verdict } from '@cadre/domaine'
import { extensionsActives } from '../extensions.ts'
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
 * validation (une création). Refus `aucune_nc_a_creer`. Une NC appartient à l'extension Architecture : inactive, l'évaluation reste
 * possible mais ne crée pas de NC (`extension_inactive`). L'évaluation est enregistrée après chaque NC : une relance après une
 * interruption ne crée pas de doublon.
 */
export const creerNcDepuisEvaluation =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerNcDepuisEvaluation): Promise<Result<SortieCreerNcDepuisEvaluation, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerNcDepuisEvaluation', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!extensionsActives(deps).includes('architecture')) return err({ code: 'extension_inactive', extension: 'architecture' })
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
      const creees: Nc[] = []
      let courante = evaluation
      for (const v of ecarts) {
        const regle = await deps.depot.lire(v.regle)
        const titreRegle = regle.ok ? regle.valeur.titre : v.regle
        const id = await prochainId(deps.depot, 'nc')
        const ecrit = await creerAvecId(deps, id, {
          id, type: 'nc', statut: 'ouverte', titre: `${v.regle} · ${titreRegle}`.slice(0, TITRE_MAX), gravite: v.gravite, source: 'evaluation',
          corps: corpsNc(evaluation, v), liens: [{ type: 'viole', cible: v.regle }, { type: 'concerne', cible: application }], creeLe: le, creePar: par,
        }, par)
        if (!ecrit.ok) return ecrit
        const nc = ecrit.valeur as Nc
        creees.push(nc)
        // L'ID est noté tout de suite : une interruption entre deux NC ne laisse aucun écart sans trace de sa NC.
        const verdicts = courante.verdicts.map((x) => (x.regle === v.regle ? { ...x, nc: nc.id } : x))
        const notee = await enregistrer(deps, { ...courante, verdicts }, par, noteAction('creerNcDepuisEvaluation'))
        if (!notee.ok) return notee
        courante = notee.valeur as Evaluation
      }
      return ok({ evaluation: courante, nc: creees })
    })
  }

