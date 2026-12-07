import {
  err, extraitPresent, GraviteNc, MAX_VERDICTS, ok, PropositionsVerdicts, RegId, Verdict,
  type Application, type VerdictPropose, type Evaluation, type Regle, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, type DepsAssistant } from './appel-assistant.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from './commun.ts'
import { modifierEvaluation, refusSiValidee } from './evaluation-commun.ts'
import { nomBloc, sourcesApplication, type DepsSources } from './sources-notation.ts'

// Verdicts proposés par l'assistant (UX-E10-F13, LLD docs/lld/UX-E10-F12.md N13-1 à N13-7) : à la demande, sur les règles actives sans
// verdict d'une évaluation au graphe validé ; chaque verdict proposé est retenu ou rejeté par l'architecte.

export type DepsVerdictsProposes = DepsAssistant & DepsSources
export const MAX_REGLES_DEMANDE = 60

const texteNul = (max: number) => z.string().trim().min(1).max(max).nullable()
/** Sortie du modèle (`evaluer_regles`) : règle, statut, gravité (écart), question (à confirmer), explication, preuve, appui. */
export const SortieEvaluerRegles = z.strictObject({
  verdicts: z.array(z.strictObject({
    regle: z.string().max(40),
    statut: z.enum(['conforme', 'ecart', 'a_confirmer']),
    gravite: GraviteNc.nullable(),
    question: texteNul(1000),
    explication: texteNul(2000),
    preuve: z.strictObject({ source: z.string().trim().min(1).max(80), repere: texteNul(80), extrait: z.string().trim().min(1).max(1000) }).nullable(),
    appui: z.string().max(80).nullable(),
  })).max(MAX_VERDICTS),
})

const CONSIGNE = [
  'Statuts : conforme | ecart | a_confirmer.',
  'Gravité (écart seulement) : mineure | moyenne | majeure.',
  'Question (à confirmer seulement) : la question à poser à l\'équipe.',
  'Appui : clé d\'un élément ou d\'un échange du bloc graphe, ou null.',
].join('\n')

const blocGraphe = (e: Evaluation): string => [
  'Éléments :', ...e.graphe.elements.map((x) => `  ${x.cle} : ${x.nom} (${x.type})`),
  'Échanges :', ...e.graphe.echanges.map((x) => `  ${x.cle} : ${x.de} → ${x.vers} (${x.mode})${x.libelle === null ? '' : ` ${x.libelle}`}`),
].join('\n')

const blocRegles = (regles: readonly Regle[]): string =>
  regles.map((r) => `${r.id} : ${r.titre} (famille ${r.famille}, vérification ${r.verification})\n  critère : ${r.critere}`).join('\n')

/** Règles actives sans verdict, par ID, 60 au plus (N13-1). */
const reglesAEvaluer = async (deps: DepsVerdictsProposes, e: Evaluation): Promise<Regle[]> => {
  const jugees = new Set(e.verdicts.map((v) => v.regle as string))
  const regles = (await deps.depot.lister('regle')) as Regle[]
  return regles.filter((r) => r.statut === 'active' && !jugees.has(r.id)).toSorted((a, b) => a.id.localeCompare(b.id)).slice(0, MAX_REGLES_DEMANDE)
}

export type SortieProposerVerdicts = { degrade: boolean; propositions: number; sansPreuve: number }

/**
 * Demande des verdicts à l'assistant (N13-3, N13-4, N13-7). Règle hors liste, en double, ou appui absent du graphe : sortie rejetée entière.
 * Preuve non vérifiable dans la source citée : le verdict devient `a_confirmer` sans preuve. Le bloc remplace la demande précédente.
 */
export const proposerVerdicts =
  (deps: DepsVerdictsProposes) =>
  async (entree: { id: string }): Promise<Result<SortieProposerVerdicts, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerVerdicts', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!actif(deps)) return ok({ degrade: true, propositions: 0, sansPreuve: 0 })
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
    const sources = app === null || !app.ok ? { donnees: [], textes: new Map<string, string>() } : await sourcesApplication(deps, app.valeur as Application, le)
    const r = await appeler(deps, par, {
      usage: 'evaluer_regles', objet: e.id,
      donnees: [{ nom: 'consigne', contenu: CONSIGNE }, { nom: 'graphe', contenu: blocGraphe(e) }, { nom: 'regles', contenu: blocRegles(regles) }, ...sources.donnees],
    }, SortieEvaluerRegles)
    if (!r.ok) return err(enErreurCommande(r.erreur))
    const attendues = new Set(regles.map((x) => x.id as string))
    const cles = new Set([...e.graphe.elements, ...e.graphe.echanges].map((x) => x.cle as string))
    const vus = new Set<string>()
    for (const v of r.valeur.sortie.verdicts) {
      if (!attendues.has(v.regle) || vus.has(v.regle) || (v.appui !== null && !cles.has(v.appui))) return err(validation('sortie', 'sortie_assistant_invalide'))
      vus.add(v.regle)
    }
    let sansPreuve = 0
    const propositions = r.valeur.sortie.verdicts.map((v) => {
      const verifiee = v.preuve === null || extraitPresent(v.preuve.extrait, sources.textes.get(nomBloc(v.preuve.source)) ?? '')
      if (verifiee) return v
      sansPreuve += 1
      return { ...v, statut: 'a_confirmer' as const, gravite: null, preuve: null }
    })
    const bloc = PropositionsVerdicts.safeParse({
      demandeeLe: le, demandeePar: par, modele: r.valeur.reponse.modele.slice(0, 200), versionPrompt: r.valeur.reponse.versionPrompt.slice(0, 40), propositions,
    })
    if (!bloc.success) return err(validation('sortie', 'sortie_assistant_invalide'))
    const ecrit = await enEcriture(async () => {
      const actuel = await charger(deps.depot, e.id, 'evaluation')
      if (!actuel.ok) return actuel
      return enregistrer(deps, { ...actuel.valeur, propositionsVerdicts: bloc.data }, par, noteAction('proposerVerdicts'))
    })
    if (!ecrit.ok) return ecrit
    return ok({ degrade: false, propositions: bloc.data.propositions.length, sansPreuve })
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
