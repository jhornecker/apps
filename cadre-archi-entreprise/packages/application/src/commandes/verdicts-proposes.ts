import {
  CitationNotation, err, GraviteNc, MAX_CITATIONS_NOTATION, MAX_SOURCES_NOTATION, MAX_VERDICTS, ok, propositionDejaEnPlace, PropositionsNotation, PropositionsVerdicts,
  RegId, Verdict, type Application, type Evaluation, type PropositionCritere, type Regle, type Result, type VerdictPropose,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, type DepsAssistant } from './appel-assistant.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from './commun.ts'
import { modifierEvaluation, refusSiValidee } from './evaluation-commun.ts'
import { sourcesApplication, verifierCitation, type DepsSources, type SourcesLues } from './sources-notation.ts'

// Verdicts proposés par l'assistant (UX-E10-F13, LLD docs/lld/UX-E10-F12.md N13-1 à N13-7) : à la demande, sur les règles actives sans
// verdict d'une évaluation au graphe validé ; chaque verdict proposé est retenu ou rejeté par l'architecte.

export type DepsVerdictsProposes = DepsAssistant & DepsSources
export const MAX_REGLES_DEMANDE = 60

const texteNul = (max: number) => z.string().trim().min(1).max(max).nullable()
const VerdictSorti = z.strictObject({
  regle: z.string().max(40),
  statut: z.enum(['conforme', 'ecart', 'a_confirmer']),
  gravite: GraviteNc.nullable(),
  question: texteNul(1000),
  explication: texteNul(2000),
  preuve: z.strictObject({ source: z.string().trim().min(1).max(80), repere: texteNul(80), extrait: z.string().trim().min(1).max(1000) }).nullable(),
  appui: z.string().max(80).nullable(),
})
/** Note d'architecture proposée avec les verdicts (audit M5c) : note de 1 à 5, motif, citations vérifiées comme celles de `noter_application`. */
const ArchitectureSortie = z.strictObject({
  note: z.number().int().min(1).max(5),
  motif: z.string().trim().min(1).max(300),
  citations: z.array(CitationNotation).min(1).max(MAX_CITATIONS_NOTATION),
})
/** Sortie du modèle (`evaluer_regles`) : un verdict par règle (statut, gravité, question, explication, preuve, appui), la note d'architecture. */
export const SortieEvaluerRegles = z.strictObject({ verdicts: z.array(VerdictSorti).max(MAX_VERDICTS), architecture: ArchitectureSortie.nullable().default(null) })
export type SortieEvaluerRegles = z.infer<typeof SortieEvaluerRegles>

/**
 * Schéma de la sortie pour une demande (audit m2) : règle hors liste, en double, appui absent du graphe sont des refus du schéma, donc
 * tracés `sortie_invalide` par `appeler` et rejetés entiers, jamais réparés.
 */
export const sortieEvaluerReglesPour = (attendues: ReadonlySet<string>, cles: ReadonlySet<string>) =>
  SortieEvaluerRegles.superRefine((s, ctx) => {
    const vus = new Set<string>()
    for (const [i, v] of s.verdicts.entries()) {
      if (!attendues.has(v.regle)) ctx.addIssue({ code: 'custom', message: 'regle_inconnue', path: ['verdicts', i, 'regle'] })
      else if (vus.has(v.regle)) ctx.addIssue({ code: 'custom', message: 'regle_en_double', path: ['verdicts', i, 'regle'] })
      if (v.appui !== null && !cles.has(v.appui)) ctx.addIssue({ code: 'custom', message: 'appui_inconnu', path: ['verdicts', i, 'appui'] })
      vus.add(v.regle)
    }
  })

export const CONSIGNE = [
  'Statuts : conforme | ecart | a_confirmer.',
  'Gravité (écart seulement) : mineure | moyenne | majeure.',
  'Question (à confirmer seulement) : la question à poser à l\'équipe.',
  'Appui : clé d\'un élément ou d\'un échange du bloc graphe, ou null.',
  'Architecture : note de 1 à 5 de l\'architecture de l\'application, motif et citations, ou null.',
].join('\n')

const blocGraphe = (e: Evaluation): string => [
  'Éléments :', ...e.graphe.elements.map((x) => `  ${x.cle} : ${x.nom} (${x.type})`),
  'Échanges :', ...e.graphe.echanges.map((x) => `  ${x.cle} : ${x.de} → ${x.vers} (${x.mode})${x.libelle === null ? '' : ` ${x.libelle}`}`),
].join('\n')

export const blocRegles = (regles: readonly Regle[]): string =>
  regles.map((r) => `${r.id} : ${r.titre} (famille ${r.famille}, vérification ${r.verification})\n  critère : ${r.critere}`).join('\n')

/** Règles actives sans verdict, par ID, 60 au plus (N13-1). */
const reglesAEvaluer = async (deps: DepsVerdictsProposes, e: Evaluation): Promise<Regle[]> => {
  const jugees = new Set(e.verdicts.map((v) => v.regle as string))
  const regles = (await deps.depot.lister('regle')) as Regle[]
  return regles.filter((r) => r.statut === 'active' && !jugees.has(r.id)).toSorted((a, b) => a.id.localeCompare(b.id)).slice(0, MAX_REGLES_DEMANDE)
}

export type SortieProposerVerdicts = { degrade: boolean; propositions: number; sansPreuve: number; architecture: boolean }

/**
 * Note d'architecture proposée (audit M5c), écrite dans les propositions de notation de l'application : elle remplace la proposition
 * `architecture` du bloc en cours (ou ouvre un bloc), ses sources s'ajoutent. Citation invérifiable ou note déjà en place : rien.
 */
const proposerArchitecture = async (
  deps: DepsVerdictsProposes, appId: string, sortie: SortieEvaluerRegles['architecture'], lues: SourcesLues, trace: Pick<PropositionsNotation, 'demandeeLe' | 'demandeePar' | 'modele' | 'versionPrompt'>,
): Promise<boolean> => {
  if (sortie === null) return false
  const citations = sortie.citations.map((c) => verifierCitation(c, lues))
  if (citations.some((c) => c === null)) return false
  const proposition: PropositionCritere = { critere: 'architecture', valeur: sortie.note, motif: sortie.motif, citations: citations.filter((c) => c !== null), statut: 'propose' }
  const ecrit = await enEcriture(async () => {
    const actuel = await charger(deps.depot, appId, 'application')
    if (!actuel.ok) return actuel
    const app = actuel.valeur as Application
    if (propositionDejaEnPlace(app, proposition)) return ok(null)
    const avant = app.propositionsNotation
    const sources = [...(avant?.sources ?? []), ...lues.sources.filter((x) => !(avant?.sources ?? []).some((y) => y.nom === x.nom))].slice(0, MAX_SOURCES_NOTATION)
    const bloc = PropositionsNotation.safeParse({
      ...(avant ?? trace), sources, propositions: [...(avant?.propositions ?? []).filter((p) => p.critere !== 'architecture'), proposition],
    })
    if (!bloc.success) return ok(null)
    return enregistrer(deps, { ...app, propositionsNotation: bloc.data }, trace.demandeePar, noteAction('proposerVerdicts'))
  })
  return ecrit.ok && ecrit.valeur !== null
}

/**
 * Demande des verdicts à l'assistant (N13-3, N13-4, N13-7). Règle hors liste, en double, ou appui absent du graphe : sortie rejetée entière
 * par le schéma. Preuve non vérifiable dans la source citée : le verdict devient `a_confirmer` sans preuve. Le bloc remplace la demande
 * précédente et garde les descripteurs des sources lues ; la note d'architecture proposée va aux propositions de l'application.
 */
export const proposerVerdicts =
  (deps: DepsVerdictsProposes) =>
  async (entree: { id: string }): Promise<Result<SortieProposerVerdicts, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerVerdicts', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!actif(deps)) return ok({ degrade: true, propositions: 0, sansPreuve: 0, architecture: false })
    const lu = await charger(deps.depot, entree.id, 'evaluation')
    if (!lu.ok) return lu
    const e = lu.valeur
    const etat = refusSiValidee(e)
    if (!etat.ok) return etat
    if (e.grapheValideLe === null) return err(validation('graphe', 'graphe_non_valide'))
    const regles = await reglesAEvaluer(deps, e)
    if (regles.length === 0) return err(validation('regles', 'aucune_regle'))
    const cible = e.liens.find((l) => l.type === 'porte_sur')?.cible
    const app = cible === undefined ? null : await charger(deps.depot, cible, 'application')
    const le = deps.horloge.aujourdhui()
    const lues: SourcesLues = app === null || !app.ok ? { donnees: [], textes: new Map(), sources: [], passages: new Map() } : await sourcesApplication(deps, app.valeur as Application, le)
    const schema = sortieEvaluerReglesPour(new Set(regles.map((x) => x.id as string)), new Set([...e.graphe.elements, ...e.graphe.echanges].map((x) => x.cle as string)))
    const r = await appeler(deps, par, {
      usage: 'evaluer_regles', objet: e.id,
      donnees: [{ nom: 'consigne', contenu: CONSIGNE }, { nom: 'graphe', contenu: blocGraphe(e) }, { nom: 'regles', contenu: blocRegles(regles) }, ...lues.donnees],
    }, schema)
    if (!r.ok) return err(enErreurCommande(r.erreur))
    let sansPreuve = 0
    const propositions = r.valeur.sortie.verdicts.map((v) => {
      if (v.preuve === null) return v
      const preuve = verifierCitation({ ...v.preuve, locuteur: null }, lues)
      if (preuve !== null) return { ...v, preuve: { source: preuve.source, repere: preuve.repere, extrait: preuve.extrait } }
      sansPreuve += 1
      return { ...v, statut: 'a_confirmer' as const, gravite: null, preuve: null }
    })
    const trace = { demandeeLe: le, demandeePar: par, modele: r.valeur.reponse.modele.slice(0, 200), versionPrompt: r.valeur.reponse.versionPrompt.slice(0, 40) }
    const bloc = PropositionsVerdicts.safeParse({ ...trace, sources: lues.sources, propositions })
    if (!bloc.success) return err(validation('sortie', 'sortie_assistant_invalide'))
    const ecrit = await enEcriture(async () => {
      const actuel = await charger(deps.depot, e.id, 'evaluation')
      if (!actuel.ok) return actuel
      return enregistrer(deps, { ...actuel.valeur, propositionsVerdicts: bloc.data }, par, noteAction('proposerVerdicts'))
    })
    if (!ecrit.ok) return ecrit
    const architecture = cible === undefined ? false : await proposerArchitecture(deps, cible, r.valeur.sortie.architecture, lues, trace)
    return ok({ degrade: false, propositions: bloc.data.propositions.length, sansPreuve, architecture })
  }

export type SortieRetenirVerdicts = { evaluation: Evaluation; retenues: string[]; ignorees: string[] }

/**
 * Retient des verdicts proposés (N13-5) : sans `regles`, tous ceux en attente. Chaque verdict passe les contrôles d'`enregistrerVerdict`
 * (graphe validé, règle active, `Verdict`) ; une règle qui a reçu un verdict humain entre-temps est sautée (`ignorees`). Une écriture.
 */
export const retenirVerdictsProposes =
  (deps: DepsVerdictsProposes) =>
  async (entree: { id: string; regles?: string[] | undefined }): Promise<Result<SortieRetenirVerdicts, ErreurCommande>> => {
    if (entree.regles !== undefined && (entree.regles.length === 0 || entree.regles.some((x) => !RegId.safeParse(x).success))) return err(validation('regles', 'valeur_invalide'))
    const retenues: string[] = []
    const ignorees: string[] = []
    const ecrit = await modifierEvaluation(deps, 'retenirVerdictsProposes', entree.id, async (e, par, le) => {
      const etat = refusSiValidee(e)
      if (!etat.ok) return etat
      if (e.grapheValideLe === null) return err(validation('graphe', 'graphe_non_valide'))
      const bloc = e.propositionsVerdicts
      const choisis = (bloc?.propositions ?? []).filter((p) => p.etat === 'propose' && (entree.regles === undefined || entree.regles.includes(p.regle)))
      if (bloc === null || choisis.length === 0) return err(validation('regles', 'aucune_proposition'))
      const verdicts = [...e.verdicts]
      for (const p of choisis) {
        if (verdicts.some((v) => v.regle === p.regle)) { ignorees.push(p.regle); continue }
        const regle = await deps.depot.lire(p.regle)
        if (!regle.ok || regle.valeur.type !== 'regle' || regle.valeur.statut !== 'active') { ignorees.push(p.regle); continue }
        const v = Verdict.safeParse({ regle: p.regle, statut: p.statut, gravite: p.gravite, question: p.question, explication: p.explication, preuve: p.preuve, appui: p.appui, raison: null, nc: null, par, le })
        if (!v.success) return err(validation(`regles.${p.regle}`, 'verdict_incoherent'))
        verdicts.push(v.data)
        retenues.push(p.regle)
      }
      const propositions = bloc.propositions.map((p): VerdictPropose => (retenues.includes(p.regle) ? { ...p, etat: 'retenue' } : p))
      return ok({ verdicts, propositionsVerdicts: { ...bloc, propositions } })
    })
    return ecrit.ok ? ok({ evaluation: ecrit.valeur, retenues, ignorees }) : ecrit
  }

/** Rejette un verdict proposé (N13-6) : il passe `ecartee`. */
export const ecarterVerdictPropose =
  (deps: DepsVerdictsProposes) =>
  async (entree: { id: string; regle: string }): Promise<Result<Evaluation, ErreurCommande>> =>
    modifierEvaluation(deps, 'ecarterVerdictPropose', entree.id, (e) => {
      const etat = refusSiValidee(e)
      if (!etat.ok) return etat
      const bloc = e.propositionsVerdicts
      if (bloc === null || !bloc.propositions.some((p) => p.regle === entree.regle && p.etat === 'propose')) return err(validation('regle', 'aucune_proposition'))
      return ok({ propositionsVerdicts: { ...bloc, propositions: bloc.propositions.map((p) => (p.regle === entree.regle ? { ...p, etat: 'ecartee' as const } : p)) } })
    })
