import { err, ok, RegId, Verdict, type Evaluation, type Result } from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { modifierEvaluation, refusSiValidee } from './evaluation-commun.ts'

type Texte = string | null | undefined

export type EntreeEnregistrerVerdict = {
  id: string
  regle: string
  /** Verdict de la règle ; `null` le retire. */
  statut: string | null
  gravite?: Texte
  question?: Texte
  raison?: Texte
  explication?: Texte
  preuve?: { source: string; repere?: Texte; extrait?: Texte } | null | undefined
  appui?: Texte
}

const texte = (v: Texte): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)

/** Verdict construit depuis la saisie : relation d'appui connue du graphe, preuve normalisée, schéma du domaine. */
const construireVerdict = (
  e: Evaluation, entree: EntreeEnregistrerVerdict, regle: RegId, actuel: Evaluation['verdicts'][number] | undefined, par: string, le: string,
): Result<Verdict, ErreurCommande> => {
  const appui = texte(entree.appui)
  if (appui !== null && !e.graphe.elements.some((x) => x.cle === appui) && !e.graphe.echanges.some((x) => x.cle === appui)) return err(validation('appui', 'relation_inconnue'))
  const preuve = entree.preuve === null || entree.preuve === undefined ? null : { source: entree.preuve.source, repere: texte(entree.preuve.repere), extrait: texte(entree.preuve.extrait) }
  const lu = Verdict.safeParse({
    regle, statut: entree.statut, gravite: texte(entree.gravite), question: texte(entree.question), raison: texte(entree.raison),
    explication: texte(entree.explication), preuve, appui, nc: actuel?.nc ?? null, par, le,
  })
  if (lu.success) return ok(lu.data)
  const [p] = lu.error.issues
  return err(validation(p?.path.join('.') ?? '', p?.message === 'verdict_incoherent' ? 'verdict_incoherent' : 'valeur_invalide'))
}

/**
 * Verdict d'une règle (UX-E10-F07, RG-EVA-06, 07, LLD N7-8, N7-9) : graphe validé exigé ; toute règle active ; une règle écartée l'est
 * par `non_applicable` et sa raison. « Contester » = `a_confirmer` avec une question. Un verdict dont la NC est créée ne change plus (`nc_creee`).
 */
export const enregistrerVerdict =
  (deps: DepsEcriture) =>
  async (entree: EntreeEnregistrerVerdict): Promise<Result<Evaluation, ErreurCommande>> =>
    modifierEvaluation(deps, 'enregistrerVerdict', entree.id, async (e, par, le) => {
      const etat = refusSiValidee(e)
      if (!etat.ok) return etat
      if (e.grapheValideLe === null) return err(validation('graphe', 'graphe_non_valide'))
      const regle = RegId.safeParse(entree.regle)
      if (!regle.success) return err(validation('regle', 'regle_inconnue'))
      const actuel = e.verdicts.find((v) => v.regle === regle.data)
      if (actuel !== undefined && actuel.nc !== null && entree.statut !== actuel.statut) return err(validation('statut', 'nc_creee'))
      const autres = e.verdicts.filter((v) => v.regle !== regle.data)
      if (entree.statut === null) return ok(actuel === undefined ? null : { verdicts: autres })
      const lue = await deps.depot.lire(regle.data)
      if (!lue.ok || lue.valeur.type !== 'regle' || lue.valeur.statut !== 'active') return err(validation('regle', 'regle_inconnue'))
      const lu = construireVerdict(e, entree, regle.data, actuel, par, le)
      if (!lu.ok) return lu
      const memes = actuel !== undefined && JSON.stringify({ ...actuel, par: '', le: '' }) === JSON.stringify({ ...lu.valeur, par: '', le: '' })
      return ok(memes ? null : { verdicts: actuel === undefined ? [...e.verdicts, lu.valeur] : e.verdicts.map((v) => (v.regle === regle.data ? lu.valeur : v)) })
    })
