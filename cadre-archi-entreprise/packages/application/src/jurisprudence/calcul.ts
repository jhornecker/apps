import {
  err, MAX_COMPARABLES, MAX_COMPARABLES_PROPOSES, MAX_DECISIONS_REGLE, ok, STATUTS_DECISION,
  type Decision, type DecisionComparable, type DecisionJurisprudence, type ErreurMetier, type Initiative, type Nc, type RaisonComparable, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { DonneeAssistant } from '../ports/assistant.ts'
import { nettoyer } from '../transcriptions/format.ts'
import { validation } from '../commandes/commun.ts'

/** Poids des raisons de comparabilité et seuil d'inclusion (la catégorie seule ne suffit pas). */
export const POIDS = { regle_ecart: 4, application: 2, gap: 2, categorie: 1 } as const
export const SEUIL_COMPARABLE = 2
export const MAX_CANDIDATS = 30
const MAX_TITRE = 160
const MAX_EXTRAIT_CORPS = 400

/** Un ADR rendu : ni brouillon ni proposé. */
export const estDecision = (adr: Decision): boolean => (STATUTS_DECISION as readonly string[]).includes(adr.statut)

const parDate = (a: { dateDecision: string | null; adr: string }, b: { dateDecision: string | null; adr: string }): number => {
  if (a.dateDecision === b.dateDecision) return a.adr.localeCompare(b.adr)
  if (a.dateDecision === null) return 1
  if (b.dateDecision === null) return -1
  return b.dateDecision.localeCompare(a.dateDecision)
}

const initiativeDe = (adr: Decision, initiatives: ReadonlyMap<string, Initiative>): { id: string | null; objet: Initiative | undefined } => {
  const l = adr.liens.find((x) => x.type === 'decide_pour')
  return l === undefined ? { id: null, objet: undefined } : { id: l.cible, objet: initiatives.get(l.cible) }
}

/** NC lues par l'appelant, par ID : seulement celles que l'utilisateur voit (extension Architecture active). Vide sans l'extension. */
export type NcVisibles = ReadonlyMap<string, Nc>

/** Règles dont l'ADR accepte l'écart : celles que violent les NC qu'il porte en `accepte`. Aucune sans NC visible. */
export const reglesAcceptees = (adr: Decision, ncs: NcVisibles): string[] => {
  const regles = adr.liens.flatMap((l) => (l.type === 'accepte' ? (ncs.get(l.cible)?.liens ?? []).flatMap((x) => (x.type === 'viole' ? [x.cible as string] : [])) : []))
  return [...new Set(regles)]
}

/**
 * Décisions rendues sur une règle : l'ADR agit sur elle (`cree`, `modifie`), accepte l'écart d'une NC qui la viole
 * (`accepte_ecart`, déduit) ou tranche une initiative évaluée sur elle (`applique`). Une ligne par ADR ; priorité
 * `agit_sur` > `accepte_ecart` > `applique`. Tri : date de décision décroissante (nulle en dernier), ID.
 */
export const decisionsDeRegle = (regle: string, adrs: readonly Decision[], initiatives: ReadonlyMap<string, Initiative>, exclure: ReadonlySet<string> = new Set(), ncs: NcVisibles = new Map()): DecisionJurisprudence[] => {
  const lignes: DecisionJurisprudence[] = []
  for (const adr of adrs) {
    if (!estDecision(adr) || exclure.has(adr.id)) continue
    const { id, objet } = initiativeDe(adr, initiatives)
    const evalLien = objet?.liens.find((l) => l.type === 'evaluee_sur' && l.cible === regle)
    const agit = adr.liens.find((l) => l.type === 'agit_sur' && l.cible === regle)
    const relationEvaluee = evalLien === undefined ? undefined : 'applique'
    const relationEcart = reglesAcceptees(adr, ncs).includes(regle) ? 'accepte_ecart' : relationEvaluee
    const relation = agit?.type === 'agit_sur' ? agit.action : relationEcart
    if (relation === undefined) continue
    lignes.push({
      adr: adr.id, titre: adr.titre, statut: adr.statut, dateDecision: adr.dateDecision, relation,
      initiative: id as DecisionJurisprudence['initiative'], evaluation: evalLien?.type === 'evaluee_sur' ? evalLien.evaluation : null,
    })
  }
  return lignes.sort(parDate)
}

export const plafonner = (lignes: readonly DecisionJurisprudence[]): { decisions: DecisionJurisprudence[]; total: number } => ({
  decisions: lignes.slice(0, MAX_DECISIONS_REGLE), total: lignes.length,
})

/** Règles où l'initiative est en écart. */
export const reglesEnEcart = (ini: Initiative): string[] =>
  [...new Set(ini.liens.flatMap((l) => (l.type === 'evaluee_sur' && l.evaluation === 'ecart' ? [l.cible as string] : [])))]

const cibles = (o: { liens: readonly { type: string; cible: string }[] }, type: string): string[] => o.liens.filter((l) => l.type === type).map((l) => l.cible)

type CritereComparable = { regles: ReadonlySet<string>; apps: ReadonlySet<string>; gaps: ReadonlySet<string> }

/** Raisons pour lesquelles une décision est comparable à l'initiative : règle en écart, application, gap communs, même catégorie. */
const raisonsComparables = (
  ini: Initiative, adr: Decision, objet: Initiative | undefined, critere: CritereComparable, ncs: NcVisibles,
): RaisonComparable[] => {
  const reglesCommunes = [...cibles(adr, 'agit_sur'), ...reglesAcceptees(adr, ncs), ...reglesEnEcartDe(objet)].filter((r) => critere.regles.has(r))
  const appsCommunes = [...cibles(adr, 'modifie'), ...(objet === undefined ? [] : cibles(objet, 'touche'))].filter((a) => critere.apps.has(a))
  const gapsCommuns = (objet === undefined ? [] : cibles(objet, 'vise')).filter((g) => critere.gaps.has(g))
  // Une raison par code et référence, dans l'ordre de première apparition.
  const uniques = (code: RaisonComparable['code'], refs: readonly string[]): RaisonComparable[] => [...new Set(refs)].map((ref) => ({ code, ref }))
  return [
    ...uniques('regle_ecart', reglesCommunes), ...uniques('application', appsCommunes), ...uniques('gap', gapsCommuns),
    ...(objet?.categorie === ini.categorie ? [{ code: 'categorie' as const, ref: ini.categorie }] : []),
  ]
}

/** Règles où l'initiative liée à la décision est en écart. */
const reglesEnEcartDe = (objet: Initiative | undefined): string[] =>
  (objet?.liens ?? []).flatMap((l) => (l.type === 'evaluee_sur' && l.evaluation === 'ecart' ? [l.cible as string] : []))

/** Décision et ses raisons de comparabilité, avec son score ; `null` pour l'ADR qui décide pour l'initiative elle-même. */
const comparableDe = (
  ini: Initiative, adr: Decision, initiatives: ReadonlyMap<string, Initiative>, critere: CritereComparable, ncs: NcVisibles,
): DecisionComparable | null => {
  const { id, objet } = initiativeDe(adr, initiatives)
  if (id === ini.id) return null
  const liste = raisonsComparables(ini, adr, objet, critere, ncs)
  const score = liste.reduce((n, r) => n + POIDS[r.code], 0)
  return { adr: adr.id, titre: adr.titre, statut: adr.statut, dateDecision: adr.dateDecision, initiative: id as DecisionComparable['initiative'], score, raisons: liste }
}

/**
 * Décisions comparables à une initiative : score par règle en écart, application et gap communs, plus la catégorie.
 * Exclut les ADR qui décident pour l'initiative. `seuil` : score minimal retenu ; `max` : plafond.
 */
export const comparablesPour = (
  ini: Initiative, adrs: readonly Decision[], initiatives: ReadonlyMap<string, Initiative>, seuil = SEUIL_COMPARABLE, max = MAX_COMPARABLES, ncs: NcVisibles = new Map(),
): DecisionComparable[] => {
  const critere = { regles: new Set(reglesEnEcart(ini)), apps: new Set(cibles(ini, 'touche')), gaps: new Set(cibles(ini, 'vise')) }
  const resultat: DecisionComparable[] = []
  for (const adr of adrs) {
    const comparable = estDecision(adr) ? comparableDe(ini, adr, initiatives, critere, ncs) : null
    if (comparable !== null && comparable.score >= seuil) resultat.push(comparable)
  }
  return resultat.toSorted((a, b) => b.score - a.score || parDate(a, b)).slice(0, max)
}

/** Candidats soumis à l'assistant : les mieux notés, sans seuil, puis les plus récents. */
export const candidats = (ini: Initiative, adrs: readonly Decision[], initiatives: ReadonlyMap<string, Initiative>, ncs: NcVisibles = new Map()): DecisionComparable[] =>
  comparablesPour(ini, adrs, initiatives, 0, MAX_CANDIDATS, ncs)

/** Sortie du modèle : au plus 5 ADR avec un motif. */
export const SortieJurisprudence = z.strictObject({
  comparables: z.array(z.strictObject({ adr: z.string().max(32), motif: z.string().max(500) })).max(MAX_COMPARABLES_PROPOSES),
})
export type SortieJurisprudence = z.infer<typeof SortieJurisprudence>

/** Blocs délimités : consigne, initiative, décisions candidates. Tout est donnée ; texte nettoyé et plafonné. */
export const donneesJurisprudence = (
  ini: Initiative, regles: ReadonlyMap<string, string>, liste: readonly DecisionComparable[], adrs: ReadonlyMap<string, Decision>,
): DonneeAssistant[] => {
  const cibles = (type: string): string => ini.liens.filter((l) => l.type === type).map((l) => l.cible).join(', ') || '(aucun)'
  const ecarts = reglesEnEcart(ini)
  const ecartsEnTexte = ecarts.map((r) => {
    const titreRegle = nettoyer(regles.get(r) ?? '').slice(0, MAX_TITRE)
    return `${r} ${titreRegle}`.trim()
  }).join(' ; ')
  return [
    { nom: 'consigne', contenu: JSON.stringify({ maximum: MAX_COMPARABLES_PROPOSES, candidats: liste.length }) },
    {
      nom: 'initiative',
      contenu: [
        `${ini.id} · ${nettoyer(ini.titre).slice(0, MAX_TITRE)}`, `categorie : ${ini.categorie}`,
        `regles_en_ecart : ${ecarts.length === 0 ? '(aucune)' : ecartsEnTexte}`,
        `applications : ${cibles('touche')}`, `gaps : ${cibles('vise')}`,
      ].join('\n'),
    },
    {
      nom: 'decisions',
      contenu: liste.length === 0 ? '(aucune décision candidate)' : liste.map((c) => {
        const corps = nettoyer(adrs.get(c.adr)?.corps ?? '').slice(0, MAX_EXTRAIT_CORPS)
        const raisons = c.raisons.map((r) => `${r.code}=${r.ref}`).join(',') || 'aucune'
        return `${c.adr} · ${c.statut} · ${c.dateDecision ?? 'sans date'} · ${nettoyer(c.titre).slice(0, MAX_TITRE)} · raisons : ${raisons} · extrait : ${corps}`
      }).join('\n'),
    },
  ]
}

/** Chaque ADR cité est un candidat et n'est cité qu'une fois ; sinon la sortie est rejetée entière. */
export const verifierSortieJurisprudence = (
  sortie: SortieJurisprudence, liste: readonly DecisionComparable[],
): Result<{ comparable: DecisionComparable; motif: string }[], ErreurMetier> => {
  const index = new Map(liste.map((c) => [c.adr as string, c]))
  const vus = new Set<string>()
  const retenus: { comparable: DecisionComparable; motif: string }[] = []
  for (const c of sortie.comparables) {
    const trouve = index.get(c.adr)
    if (trouve === undefined) return err(validation('sortie', 'adr_hors_candidats'))
    if (vus.has(c.adr)) return err(validation('sortie', 'adr_en_double'))
    vus.add(c.adr)
    retenus.push({ comparable: trouve, motif: nettoyer(c.motif) })
  }
  return ok(retenus)
}

