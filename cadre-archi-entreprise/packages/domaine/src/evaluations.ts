import { ContenuSchema, erreursSchema, libelleNormalise, type ElementSchema, type NiveauSchema, type RelationSchema, type TypeElement } from './schemas.ts'
import { AppId } from './id.ts'
import { GrapheEvaluation, type TypeElementGraphe, type Verdict, type VerdictRegle } from './objets/graphe-architecture.ts'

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
    const k = `${r.de}>${r.vers}>${libelleNormalise(r.libelle)}`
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
/** Statut qui compte (note de niveau 3, compteurs) : `a_confirmer` si le verdict s'appuie sur un échange en question. */
export const verdictEffectif = (verdict: Pick<Verdict, 'statut' | 'appui'>, enQuestion: readonly string[]): VerdictRegle =>
  verdict.appui !== null && enQuestion.includes(verdict.appui) && (verdict.statut === 'conforme' || verdict.statut === 'ecart') ? 'a_confirmer' : verdict.statut

export const libelleRelationEchange = (libelle: string): string => libelle.slice(0, 80)

/** Technologies d'une boîte liée à une application : sa `stack` jointe par « · », coupée à 80 (LLD § 2.8). */
const technologiesDeStack = (stack: readonly string[] | undefined): string => (stack ?? []).join(' · ').slice(0, 80)

export const schemasEvaluation = (
  graphe: Graphe, application: { readonly id: string; readonly titre: string },
  /** Stack des applications du référentiel, par identifiant (lue par la requête) ; absente : aucune technologie. */
  stacks: Readonly<Record<string, readonly string[]>> = {},
): { c1: ContenuSchema | null; c2: ContenuSchema | null } => {
  if (graphe.elements.length === 0) return { c1: null, c2: null }
  const vers = (e: Graphe['elements'][number]): ElementSchema => ({
    cle: e.cle, nom: e.nom, type: TYPE_C4[e.type], description: e.description ?? '', application: e.type === 'systeme_externe' ? e.application : null,
    technologies: e.type === 'systeme_externe' && e.application !== null ? technologiesDeStack(stacks[e.application]) : '', x: null, y: null,
  })
  const relation = (x: Graphe['echanges'][number], de: string, versCle: string): RelationSchema => ({ de, vers: versCle, libelle: libelleRelationEchange(x.libelle), technologie: '', mode: x.mode })
  const systeme = cleLibre('systeme', new Set(graphe.elements.map((e) => e.cle)))
  const appId = AppId.safeParse(application.id)
  const conteneurs = new Set(graphe.elements.filter((e) => e.type === 'conteneur').map((e) => e.cle))
  const projete = (cle: string): string => (conteneurs.has(cle) ? systeme : cle)
  const c1 = valide('c1', {
    elements: [
      { cle: systeme, nom: application.titre.slice(0, 80), type: 'systeme', description: '', application: appId.success ? appId.data : null, technologies: appId.success ? technologiesDeStack(stacks[appId.data]) : '', x: null, y: null },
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
