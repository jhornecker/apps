import {
  avecPropositions, axeDuCritere, AxeNotation, CritereProposable, DateIso, noteProposee, NoteSurCinq, propositionDejaEnPlace, SourceProposition,
  type Application, type Evaluation, type Regle, type Technologie,
} from '@cadre/domaine'
import { z } from 'zod'
import type { Utilisateur } from '../ports/identite.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { entreesProposition, evaluationRetenueDe } from './notation.ts'

// Propositions de l'assistant à l'écran (UX-E10-F12, LLD N12-6, N12-10, N12-12) : état, effet sur la note proposée, note qui résulterait
// des propositions en attente d'un axe. Tout est calculé ici ; le front affiche.

/**
 * Citation à l'écran (audit M5a) : le descripteur de la source posé par le code (nature, titre, date) au lieu du nom de bloc, le repère,
 * le locuteur et l'extrait. Le front compose le libellé (« Transcription · 03/12/2026 ») ; source `null` : bloc sans descripteur.
 */
export const CitationEcran = z.strictObject({ source: SourceProposition.nullable(), repere: z.string().nullable(), locuteur: z.string().nullable(), extrait: z.string() })
export type CitationEcran = z.infer<typeof CitationEcran>

export const citationEcran = (c: { source: string; repere: string | null; locuteur?: string | null | undefined; extrait: string | null }, sources: readonly SourceProposition[]): CitationEcran => ({
  source: sources.find((s) => s.nom === c.source) ?? null, repere: c.repere, locuteur: c.locuteur ?? null, extrait: c.extrait ?? '',
})

export const EffetProposition = z.strictObject({ axe: AxeNotation, note: NoteSurCinq.nullable(), plafonnee: z.boolean() })
export const EtatPropositionEcran = z.enum(['propose', 'retenue', 'ecartee', 'deja'])
export const PropositionEcran = z.strictObject({
  critere: CritereProposable,
  valeur: z.union([z.string(), z.number()]),
  motif: z.string(),
  citations: z.array(CitationEcran),
  etat: EtatPropositionEcran,
  /** Note proposée de l'axe si cette proposition seule était retenue ; `null` hors attente. */
  effet: EffetProposition.nullable(),
})
export type PropositionEcran = z.infer<typeof PropositionEcran>
export const PropositionsEcran = z.strictObject({ demandeeLe: DateIso, sources: z.array(SourceProposition), liste: z.array(PropositionEcran), enAttente: z.number().int() })
export type PropositionsEcran = z.infer<typeof PropositionsEcran>
/** Case d'un axe du parc : note qui résulterait des propositions en attente de l'axe, et leur nombre. */
export const AssistantAxe = z.strictObject({ note: NoteSurCinq.nullable(), propositions: z.number().int() })
export type AssistantAxe = z.infer<typeof AssistantAxe>

type Lu = { technologies: readonly Technologie[]; evaluations: readonly Evaluation[]; aujourdhui: string; regles?: readonly Pick<Regle, 'id' | 'famille'>[] | undefined }

const proposee = (app: Application, axe: AxeNotation, lu: Lu) =>
  noteProposee(axe, entreesProposition(app, lu.technologies, lu.aujourdhui, evaluationRetenueDe(app, lu.evaluations), lu.regles))

/** Propositions en attente qui changeraient quelque chose (ni retenues, ni rejetées, ni déjà en place). */
const enAttente = (app: Application) => (app.propositionsNotation?.propositions ?? []).filter((p) => p.statut === 'propose' && !propositionDejaEnPlace(app, p))

export const propositionsEcran = (app: Application, lu: Lu): PropositionsEcran | null => {
  const bloc = app.propositionsNotation
  if (bloc === null) return null
  const liste = bloc.propositions.map((p): PropositionEcran => {
    const deja = p.statut === 'propose' && propositionDejaEnPlace(app, p)
    const axe = axeDuCritere(p.critere)
    const effet = p.statut !== 'propose' || deja ? null : (() => {
      const r = proposee(avecPropositions(app, [p], { par: app.modifiePar, le: lu.aujourdhui }), axe, lu)
      return { axe, note: r.note, plafonnee: r.plafonnee }
    })()
    return { critere: p.critere, valeur: p.valeur, motif: p.motif, citations: p.citations.map((c) => citationEcran(c, bloc.sources)), etat: deja ? 'deja' : p.statut, effet }
  })
  return { demandeeLe: bloc.demandeeLe, sources: bloc.sources, liste, enAttente: liste.filter((p) => p.etat === 'propose').length }
}

export const assistantAxes = (app: Application, lu: Lu): Record<AxeNotation, AssistantAxe | null> => {
  const attente = enAttente(app)
  const pour = (axe: AxeNotation): AssistantAxe | null => {
    const de = attente.filter((p) => axeDuCritere(p.critere) === axe)
    return de.length === 0 ? null : { note: proposee(avecPropositions(app, de, { par: app.modifiePar, le: lu.aujourdhui }), axe, lu).note, propositions: de.length }
  }
  return { sante: pour('sante'), adequation: pour('adequation') }
}

export const nombreEnAttente = (app: Application): number => enAttente(app).length

/** Geste de l'assistant : le rôle d'abord, puis l'assistant actif (mode dégradé : `assistant_inactif`, N12-8). */
export const gesteAssistant = (u: Utilisateur, assistant: { readonly actif: boolean } | undefined, ...actions: Action[]): { permis: boolean; raison: 'role' | 'assistant_inactif' | null } => {
  if (!actions.every((a) => u.roles.some((r) => (PERMISSIONS[a] as readonly string[]).includes(r)))) return { permis: false, raison: 'role' }
  return assistant?.actif === true ? { permis: true, raison: null } : { permis: false, raison: 'assistant_inactif' }
}
