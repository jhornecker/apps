import {
  contradictionsOuvertes, err, GrapheApplication, GrapheEvaluation, grapheDepuisMarkdown, IssueContradiction, ok, TAILLE_MAX_GRAPHE_MARKDOWN,
  type Application, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { applicationsConnues } from './evaluation-commun.ts'

// Graphe d'architecture porté par l'application (UX-E19-F03, LLD docs/lld/UX-E19.md § 2.3, § 3.1) : mêmes règles que celles de l'évaluation
// datée, avec deux changements dus à la mise à jour en place : modifier ou réimporter un graphe validé le repasse en brouillon, et il
// n'exige pas l'avis général (ce n'est pas une notation).

type Transformation = (app: Application, par: string, le: string) => Promise<Result<GrapheApplication | null, ErreurCommande>> | Result<GrapheApplication | null, ErreurCommande>

/** Contenu du graphe sans sa validation : sert à reconnaître « rien de changé ». */
const sansValidation = (g: GrapheApplication) => ({ elements: g.elements, echanges: g.echanges, contradictions: g.contradictions })

/** Lit l'application sous le verrou, applique `transformer` (le graphe obtenu, ou `null` pour « rien à écrire »), l'enregistre avec la note `action`. */
const modifierGraphe = async (deps: DepsEcriture, action: Action, id: string, transformer: Transformation): Promise<Result<Application, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const par = acces.valeur.id
  return enEcriture(async () => {
    const lu = await charger(deps.depot, id, 'application')
    if (!lu.ok) return lu
    const app = lu.valeur
    const graphe = await transformer(app, par, deps.horloge.aujourdhui())
    if (!graphe.ok) return graphe
    if (graphe.valeur === null || JSON.stringify(graphe.valeur) === JSON.stringify(app.conformite.graphe)) return ok(app)
    const ecrit = await enregistrer(deps, { ...app, conformite: { ...app.conformite, graphe: graphe.valeur } }, par, noteAction(action))
    return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
  })
}

/** Graphe lu et vérifié (schéma, applications citées) : brouillon, sans validation ; `null` si le contenu ne change pas. */
const grapheRemplacant = async (deps: DepsEcriture, app: Application, brut: unknown): Promise<Result<GrapheApplication | null, ErreurCommande>> => {
  const lu = GrapheEvaluation.safeParse(brut)
  if (!lu.success) {
    const [p] = lu.error.issues
    return err(validation(['graphe', ...(p?.path ?? [])].join('.'), p?.message ?? 'invalide'))
  }
  const connues = await applicationsConnues(deps, lu.data)
  if (!connues.ok) return connues
  const nouveau = GrapheApplication.parse({ ...lu.data, valideLe: null, validePar: null })
  return ok(JSON.stringify(sansValidation(nouveau)) === JSON.stringify(sansValidation(app.conformite.graphe)) ? null : nouveau)
}

export type EntreeModifierGrapheApplication = { id: string; graphe: unknown }

/** Remplace le graphe de l'application (saisie à la main, remplacement complet) ; un graphe validé repasse en brouillon. */
export const modifierGrapheApplication =
  (deps: DepsEcriture) =>
  async (entree: EntreeModifierGrapheApplication): Promise<Result<Application, ErreurCommande>> =>
    modifierGraphe(deps, 'modifierGrapheApplication', entree.id, (app) => grapheRemplacant(deps, app, entree.graphe))

export type EntreeImporterGrapheMarkdownApplication = { id: string; markdown: string }

/** Recharge le graphe d'un `.md` préparé ailleurs (premier bloc `json`) : donnée non fiable, bornée, validée, rejetée entière si invalide. */
export const importerGrapheMarkdownApplication =
  (deps: DepsEcriture) =>
  async (entree: EntreeImporterGrapheMarkdownApplication): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'importerGrapheMarkdownApplication', entree.id)
    if (!acces.ok) return acces
    if (typeof entree.markdown !== 'string' || entree.markdown.length > TAILLE_MAX_GRAPHE_MARKDOWN) return err(validation('markdown', 'trop_long'))
    const graphe = grapheDepuisMarkdown(entree.markdown)
    if (graphe === null) return err(validation('markdown', 'source_invalide'))
    return modifierGraphe(deps, 'importerGrapheMarkdownApplication', entree.id, (app) => grapheRemplacant(deps, app, graphe))
  }

export type EntreeTrancherContradictionApplication = {
  id: string
  cle: string
  /** Issue de la contradiction ; `null` la rouvre. */
  issue: string | null
  /** Rang de la version retenue (issue `retenue`). */
  retenue?: number | null | undefined
  /** Question pour la prochaine revue (issue `question`). */
  question?: string | null | undefined
}

/** Tranche une contradiction entre sources (version retenue, ignorée ou laissée en question) ; le graphe validé repasse en brouillon. */
export const trancherContradictionApplication =
  (deps: DepsEcriture) =>
  async (entree: EntreeTrancherContradictionApplication): Promise<Result<Application, ErreurCommande>> =>
    modifierGraphe(deps, 'trancherContradictionApplication', entree.id, (app) => {
      const issue = entree.issue === null ? null : IssueContradiction.safeParse(entree.issue)
      if (issue !== null && !issue.success) return err(validation('issue', 'valeur_invalide'))
      const graphe = app.conformite.graphe
      const rang = graphe.contradictions.findIndex((c) => c.cle === entree.cle)
      const actuelle = graphe.contradictions[rang]
      if (actuelle === undefined) return err(validation('cle', 'relation_inconnue'))
      const question = typeof entree.question === 'string' && entree.question.trim() !== '' ? entree.question.trim() : null
      const contradictions = graphe.contradictions.map((c, i) => (i === rang ? { ...actuelle, issue: issue?.data ?? null, retenue: entree.retenue ?? null, question } : c))
      const lu = GrapheApplication.safeParse({ ...sansValidation(graphe), contradictions, valideLe: null, validePar: null })
      if (!lu.success) return err(validation(['graphe', ...(lu.error.issues[0]?.path ?? [])].join('.'), lu.error.issues[0]?.message ?? 'invalide'))
      return ok(JSON.stringify(sansValidation(lu.data)) === JSON.stringify(sansValidation(graphe)) ? null : lu.data)
    })

/** Valide le graphe : refus `contradictions_ouvertes` tant qu'une contradiction n'a pas d'issue ; déjà validé, rien n'est écrit. Un graphe vide est permis. */
export const validerGrapheApplication =
  (deps: DepsEcriture) =>
  async (entree: { id: string }): Promise<Result<Application, ErreurCommande>> =>
    modifierGraphe(deps, 'validerGrapheApplication', entree.id, (app, par, le) => {
      const graphe = app.conformite.graphe
      if (graphe.valideLe !== null) return ok(null)
      if (contradictionsOuvertes(graphe).length > 0) return err(validation('graphe.contradictions', 'contradictions_ouvertes'))
      return ok({ ...graphe, valideLe: le, validePar: par })
    })
