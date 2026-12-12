import { z } from 'zod'
import { AppId } from './id.ts'
import { ContenuSchema, erreursSchema, type ElementSchema, type NiveauSchema, type RelationSchema, type TypeElement } from './schemas.ts'
import type { SignalRevue } from './notation.ts'
import { GrapheEvaluation, type Evaluation, type TypeElementGraphe, type Verdict, type VerdictRegle } from './objets/evaluation.ts'
import type { Regle } from './objets/regle.ts'
import { numeroFinal } from './ordre-ids.ts'

// Évaluation d'architecture datée (UX-E10-F07, LLD docs/lld/UX-E10-F07.md) : fonctions pures. Aucun libellé : les écrans et l'ADR
// des points à trancher composent les phrases à partir des codes.

type Graphe = Pick<GrapheEvaluation, 'elements' | 'echanges' | 'contradictions'>

/** Clés des contradictions qui n'ont pas d'issue : elles bloquent la validation du graphe (RG-EVA-03). */
export const contradictionsOuvertes = (graphe: Graphe): string[] => graphe.contradictions.filter((c) => c.issue === null).map((c) => c.cle)

/** Échanges laissés en question par une contradiction (LLD N7-6) : en pointillé, et les verdicts qui s'y appuient sont indéterminés. */
export const echangesEnQuestion = (graphe: Graphe): string[] => {
  const echanges = new Set(graphe.echanges.map((x) => x.cle))
  return [...new Set(graphe.contradictions.filter((c) => c.issue === 'question' && c.porteSur !== null && echanges.has(c.porteSur)).map((c) => c.porteSur ?? ''))]
}

/** Statut qui compte (note de niveau 3, compteurs) : `a_confirmer` si le verdict s'appuie sur un échange en question. */
export const verdictEffectif = (verdict: Pick<Verdict, 'statut' | 'appui'>, enQuestion: readonly string[]): VerdictRegle =>
  verdict.appui !== null && enQuestion.includes(verdict.appui) && (verdict.statut === 'conforme' || verdict.statut === 'ecart') ? 'a_confirmer' : verdict.statut

/** Application sur laquelle porte l'évaluation (lien `porte_sur`), ou `null`. */
export const applicationEvaluee = (evaluation: Pick<Evaluation, 'liens'>): AppId | null => {
  const lien = evaluation.liens.find((l) => l.type === 'porte_sur')
  const id = AppId.safeParse(lien?.cible)
  return id.success ? id.data : null
}

export const CompteursEvaluation = z.strictObject({
  applicables: z.number().int(),
  conformes: z.number().int(),
  ecarts: z.number().int(),
  aConfirmer: z.number().int(),
  nonApplicables: z.number().int(),
  nonEvaluees: z.number().int(),
})
export type CompteursEvaluation = z.infer<typeof CompteursEvaluation>

/**
 * Compteurs (RG-EVA-11 ; LLD N7-9) : les règles prises en compte sont les règles actives et celles qui portent déjà un verdict ;
 * applicables = toutes sauf les non applicables ; statuts effectifs.
 */
export const compteursEvaluation = (evaluation: Pick<Evaluation, 'graphe' | 'verdicts'>, reglesActives: readonly Pick<Regle, 'id'>[]): CompteursEvaluation => {
  const enQuestion = echangesEnQuestion(evaluation.graphe)
  const statuts = new Map(evaluation.verdicts.map((v) => [v.regle as string, verdictEffectif(v, enQuestion)]))
  const regles = new Set<string>([...reglesActives.map((r) => r.id), ...statuts.keys()])
  const c = { applicables: 0, conformes: 0, ecarts: 0, aConfirmer: 0, nonApplicables: 0, nonEvaluees: 0 }
  for (const r of regles) {
    const s = statuts.get(r)
    if (s === 'non_applicable') {
      c.nonApplicables++
      continue
    }
    c.applicables++
    if (s === undefined) c.nonEvaluees++
    else if (s === 'conforme') c.conformes++
    else if (s === 'ecart') c.ecarts++
    else c.aConfirmer++
  }
  return c
}

// --- C1 et C2 depuis le graphe (RG-EVA-05 ; LLD N7-5) : réutilise `ContenuSchema`, `erreursSchema` et `disposer` ---

const TYPE_C4: Record<TypeElementGraphe, TypeElement> = { acteur: 'personne', systeme_externe: 'externe', conteneur: 'composant' }

const cleLibre = (base: string, prises: ReadonlySet<string>): string => {
  let cle = base
  while (prises.has(cle)) cle = `${cle}_`.slice(0, 32)
  return cle
}

const valide = (niveau: NiveauSchema, contenu: { elements: ElementSchema[]; relations: RelationSchema[] }): ContenuSchema | null => {
  const lu = ContenuSchema.safeParse(contenu)
  return lu.success && erreursSchema(niveau, lu.data).length === 0 ? lu.data : null
}

const relationsUniques = (relations: RelationSchema[]): RelationSchema[] => {
  const vues = new Set<string>()
  return relations.filter((r) => {
    const k = `${r.de}>${r.vers}>${r.libelle}`
    if (r.de === r.vers || vues.has(k)) return false
    vues.add(k)
    return true
  })
}

/**
 * C1 : l'application (système étudié), ses acteurs et systèmes externes, les échanges projetés sur le système (les conteneurs
 * deviennent le système, boucles et doublons retirés). C2 : les conteneurs et leurs échanges. `null` : graphe vide ou contenu
 * refusé par les règles des schémas (C2 sans conteneur). Déterministe : l'ordre suit celui du graphe.
 */
/** Libellé d'un lien des aperçus C1 / C2 depuis celui d'un échange (borné par `RelationSchema`) : seule règle, partagée par la lecture des traits. */
export const libelleRelationEchange = (libelle: string): string => libelle.slice(0, 80)

export const schemasEvaluation = (graphe: Graphe, application: { readonly id: string; readonly titre: string }): { c1: ContenuSchema | null; c2: ContenuSchema | null } => {
  if (graphe.elements.length === 0) return { c1: null, c2: null }
  const vers = (e: Graphe['elements'][number]): ElementSchema => ({
    cle: e.cle, nom: e.nom, type: TYPE_C4[e.type], description: e.description ?? '', application: e.type === 'systeme_externe' ? e.application : null,
  })
  const relation = (x: Graphe['echanges'][number], de: string, versCle: string): RelationSchema => ({ de, vers: versCle, libelle: libelleRelationEchange(x.libelle), technologie: '' })
  const systeme = cleLibre('systeme', new Set(graphe.elements.map((e) => e.cle)))
  const appId = AppId.safeParse(application.id)
  const conteneurs = new Set(graphe.elements.filter((e) => e.type === 'conteneur').map((e) => e.cle))
  const projete = (cle: string): string => (conteneurs.has(cle) ? systeme : cle)
  const c1 = valide('c1', {
    elements: [
      { cle: systeme, nom: application.titre.slice(0, 80), type: 'systeme', description: '', application: appId.success ? appId.data : null },
      ...graphe.elements.filter((e) => e.type !== 'conteneur').map(vers),
    ],
    relations: relationsUniques(graphe.echanges.map((x) => relation(x, projete(x.de), projete(x.vers)))),
  })
  const c2 = valide('c2', { elements: graphe.elements.map(vers), relations: relationsUniques(graphe.echanges.map((x) => relation(x, x.de, x.vers))) })
  return { c1, c2 }
}

/** Plafond d'un `.md` de graphe relu (fichier préparé ailleurs : donnée non fiable). */
export const TAILLE_MAX_GRAPHE_MARKDOWN = 200_000

/** Graphe rechargé d'un `.md` préparé ailleurs (LLD N7-5) : premier bloc `json`, validé par zod ; `null` sinon. */
export const grapheDepuisMarkdown = (texte: string): GrapheEvaluation | null => {
  if (texte.length > TAILLE_MAX_GRAPHE_MARKDOWN) return null
  const bloc = /```json\r?\n([\s\S]*?)\r?\n```/.exec(texte)
  if (bloc?.[1] === undefined) return null
  let brut: unknown
  try {
    brut = JSON.parse(bloc[1])
  } catch {
    return null
  }
  const lu = GrapheEvaluation.safeParse(brut)
  return lu.success ? lu.data : null
}

type EvaluationDatee = Pick<Evaluation, 'id' | 'statut' | 'valideeLe' | 'liens'>

/** Numéro d'un ID d'évaluation (`EVA-1000` → 1000) : départage numérique, `EVA-1000` vient après `EVA-999`. */
export const numeroEvaluation = (id: string): number => numeroFinal(id)

/** Dernière évaluation validée d'une application (LLD N6-4) : plus grande date de validation, puis plus grand numéro d'ID. */
export const derniereEvaluationValidee = <T extends EvaluationDatee>(evaluations: readonly T[], application: string): T | null => {
  let retenue: T | null = null
  for (const e of evaluations) {
    if (e.statut !== 'validee' || e.valideeLe === null || applicationEvaluee(e) !== application) continue
    if (retenue === null || (retenue.valideeLe ?? '') < e.valideeLe || (retenue.valideeLe === e.valideeLe && numeroEvaluation(retenue.id) < numeroEvaluation(e.id))) retenue = e
  }
  return retenue
}

/** Signal « à revoir » de chaque évaluation validée de l'application (RG-EVA-10 ; LLD N7-11), dérivé. */
export const signauxRevueArchitecture = (application: string, evaluations: readonly EvaluationDatee[]): SignalRevue[] =>
  evaluations.flatMap((e) =>
    e.statut === 'validee' && e.valideeLe !== null && applicationEvaluee(e) === application ? [{ motif: 'revue_architecture' as const, ref: e.id as string, le: e.valideeLe }] : [])

/** Points à trancher en revue (LLD N7-3) : questions des règles indéterminées et écarts, en données (le texte est composé ailleurs). */
export const pointsATrancher = (evaluation: Pick<Evaluation, 'graphe' | 'verdicts'>): { questions: Verdict[]; ecarts: Verdict[] } => {
  const enQuestion = echangesEnQuestion(evaluation.graphe)
  const effectifs = evaluation.verdicts.map((v) => ({ v, s: verdictEffectif(v, enQuestion) }))
  return { questions: effectifs.filter((x) => x.s === 'a_confirmer').map((x) => x.v), ecarts: effectifs.filter((x) => x.s === 'ecart').map((x) => x.v) }
}
