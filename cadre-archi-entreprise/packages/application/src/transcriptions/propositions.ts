import {
  DecisionId, DateIso, err, IssueDecision, MAX_EXTRAIT, MAX_PROPOSITIONS, ok, PropositionsRevue,
  type Citation, type ErreurMetier, type PropositionAction, type PropositionIssue, type InstanceId, type Result, type SegmentTranscription,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { MOTIF_MAX } from '../commandes/trace-decision.ts'
import type { DonneeAssistant } from '../ports/assistant.ts'
import { versOctets, versTexte } from '../schemas/utf8.ts'
import { nettoyer } from './format.ts'

export const nomPropositions = (revue: InstanceId | string): string => `propositions-${revue}.md`
export const TAILLE_MAX_PIECE_PROPOSITIONS = 1_000_000

/** Sortie du modèle : une proposition d'issue par ADR et les actions, chacune avec son passage cité. Rejetée telle quelle si elle n'y est pas conforme. */
export const SortieTranscription = z.strictObject({
  issues: z.array(z.strictObject({
    adr: z.string().max(32), issue: IssueDecision, segment: z.number().int().min(1), extrait: z.string().max(MAX_EXTRAIT), motif: z.string().max(1000),
  })).max(MAX_PROPOSITIONS),
  actions: z.array(z.strictObject({
    libelle: z.string().max(1000), responsable: z.string().max(200), echeance: z.string().max(10).nullable(), segment: z.number().int().min(1), extrait: z.string().max(MAX_EXTRAIT),
  })).max(MAX_PROPOSITIONS),
  /** Compte rendu (UX-E32) : une synthèse et un résumé par ADR de l'ordre du jour ; le code compose le markdown. */
  compteRendu: z.strictObject({
    synthese: z.string().max(1500),
    points: z.array(z.strictObject({ adr: z.string().max(32), resume: z.string().max(800), segment: z.number().int().min(1) })).max(MAX_PROPOSITIONS),
  }).nullable().default(null),
})
export type SortieTranscription = z.infer<typeof SortieTranscription>

/** Blocs délimités transmis au modèle : consigne, ordre du jour, intervenants et transcription (une ligne numérotée par segment). Tout est donnée. */
export const donneesTranscription = (
  adrs: readonly { readonly id: string; readonly titre: string }[],
  transcription: { readonly intervenants: readonly string[]; readonly segments: readonly SegmentTranscription[] },
): DonneeAssistant[] => [
  { nom: 'consigne', contenu: JSON.stringify({ issues: ['accepte', 'refuse', 'reporte', 'complement_demande'], format_echeance: 'AAAA-MM-JJ ou null', segments: transcription.segments.length }) },
  { nom: 'ordre_du_jour', contenu: adrs.length === 0 ? '(aucun ADR sans issue)' : adrs.map((a) => `${a.id} · ${nettoyer(a.titre).slice(0, 160)}`).join('\n') },
  { nom: 'intervenants', contenu: transcription.intervenants.length === 0 ? '(inconnus)' : transcription.intervenants.join('\n') },
  {
    nom: 'transcription',
    contenu: transcription.segments.map((s, i) => {
      const debut = s.debut === null ? '' : ` (${s.debut})`
      return `[${String(i + 1)}] ${s.locuteur === '' ? '?' : s.locuteur}${debut} : ${s.texte}`
    }).join('\n'),
  },
]

/** Comparaison d'un extrait au segment : sans casse, apostrophes unifiées, espaces normalisés. */
const normaliser = (s: string): string => nettoyer(s).toLowerCase().replaceAll(/[‘’ʼ]/g, "'").replaceAll(/[“”]/g, '"')
const extraitPresent = (extrait: string, segment: string): boolean => {
  const e = normaliser(extrait)
  return e !== '' && normaliser(segment).includes(e)
}
const refus = (detail: string): Result<never, ErreurMetier> => err(validation('sortie', detail))

/**
 * Vérifie la sortie du modèle contre ce que sait le code : ADR candidats (inscrits, sans issue), un seul passage par ADR,
 * segments existants, extraits réellement présents dans le segment cité, échéances au format ISO. Tout écart rejette la
 * sortie entière : rien n'est réparé.
 */
export const verifierSortieTranscription = (
  sortie: SortieTranscription,
  contexte: { readonly adrs: ReadonlySet<string>; readonly segments: readonly SegmentTranscription[]; readonly titres?: ReadonlyMap<string, string> },
): Result<{ issues: PropositionIssue[]; actions: PropositionAction[]; compteRendu: string | null }, ErreurMetier> => {
  const issues: PropositionIssue[] = []
  const vus = new Set<string>()
  const citation = (segment: number, extrait: string): Citation | undefined => {
    const s = contexte.segments[segment - 1]
    return s !== undefined && extraitPresent(extrait, s.texte) ? { segment, extrait: nettoyer(extrait) } : undefined
  }
  for (const i of sortie.issues) {
    const adr = DecisionId.safeParse(i.adr)
    if (!adr.success || !contexte.adrs.has(i.adr)) return refus('adr_hors_ordre_du_jour')
    if (vus.has(i.adr)) return refus('adr_en_double')
    vus.add(i.adr)
    const c = citation(i.segment, i.extrait)
    if (c === undefined) return refus('citation_introuvable')
    issues.push({ adr: adr.data, issue: i.issue, citation: c, motif: nettoyer(i.motif), statut: 'propose', issueRetenue: null, taches: [], commentaire: '' })
  }
  const actions: PropositionAction[] = []
  for (const a of sortie.actions) {
    const c = citation(a.segment, a.extrait)
    if (c === undefined) return refus('citation_introuvable')
    const libelle = nettoyer(a.libelle)
    if (libelle === '') return refus('action_vide')
    if (a.echeance !== null && !DateIso.safeParse(a.echeance).success) return refus('echeance_invalide')
    actions.push({ libelle, responsable: nettoyer(a.responsable), echeance: a.echeance, citation: c, statut: 'propose' })
  }
  const compteRendu = composerCompteRendu(sortie.compteRendu, contexte, new Map(issues.map((i) => [i.adr as string, i.issue as string])))
  if (!compteRendu.ok) return compteRendu
  return ok({ issues, actions, compteRendu: compteRendu.valeur })
}

const LIBELLE_ISSUE: Readonly<Record<string, string>> = { accepte: 'acceptée', refuse: 'refusée', reporte: 'reportée', complement_demande: 'complément demandé' }

/** Markdown du compte rendu composé par le code : le modèle ne rend que des phrases ; un ADR hors ordre du jour, en double ou un segment inexistant rejette la sortie. */
const composerCompteRendu = (
  cr: SortieTranscription['compteRendu'],
  contexte: { readonly adrs: ReadonlySet<string>; readonly segments: readonly SegmentTranscription[]; readonly titres?: ReadonlyMap<string, string> },
  issues: ReadonlyMap<string, string> = new Map(),
): Result<string | null, ErreurMetier> => {
  if (cr === null) return ok(null)
  const vus = new Set<string>()
  const corps: string[] = []
  for (const p of cr.points) {
    if (!contexte.adrs.has(p.adr)) return refus('adr_hors_ordre_du_jour')
    if (vus.has(p.adr)) return refus('adr_en_double')
    vus.add(p.adr)
    if (contexte.segments[p.segment - 1] === undefined) return refus('citation_introuvable')
    const titre = contexte.titres?.get(p.adr)
    const issue = issues.get(p.adr)
    // D7 : une issue par décision, dite en toutes lettres (le code la pose, le modèle ne rend que les phrases).
    const ligneIssue = issue === undefined ? '' : `\n\n**Issue : ${LIBELLE_ISSUE[issue] ?? issue}**`
    corps.push(`### ${p.adr}${titre === undefined ? '' : ` · ${nettoyer(titre).slice(0, 160)}`}\n\n${nettoyer(p.resume)}${ligneIssue}`)
  }
  const synthese = nettoyer(cr.synthese)
  if (synthese === '') return refus('compte_rendu_vide')
  return ok([`## Synthèse\n\n${synthese}`, ...corps].join('\n\n'))
}

/** Motif tracé dans l'ADR : composé par le code (revue, segment, extrait vérifié, note de l'architecte), jamais écrit par le modèle. */
export const motifTrace = (revue: string, citation: Citation, commentaire: string): string => {
  const base = `Transcription ${revue}, segment ${String(citation.segment)} : « ${citation.extrait} »`
  return (commentaire === '' ? base : `${base} — ${commentaire}`).slice(0, MOTIF_MAX)
}

export const propositionsVersMarkdown = (p: PropositionsRevue): Uint8Array =>
  versOctets(`# Propositions de l'assistant pour ${p.revue}\n\nBrouillon généré par l'assistant : validation humaine obligatoire.\n\n\`\`\`json\n${JSON.stringify(p)}\n\`\`\`\n`)

export const propositionsDepuisMarkdown = (octets: Uint8Array, revue: InstanceId | string): Result<PropositionsRevue, ErreurCommande> => {
  if (octets.byteLength > TAILLE_MAX_PIECE_PROPOSITIONS) return err(validation('propositions', 'propositions_invalides'))
  const bloc = /```json\n([\s\S]*?)\n```/.exec(versTexte(octets))
  if (bloc?.[1] === undefined) return err(validation('propositions', 'propositions_invalides'))
  let brut: unknown
  try {
    brut = JSON.parse(bloc[1])
  } catch {
    return err(validation('propositions', 'propositions_invalides'))
  }
  const lu = PropositionsRevue.safeParse(brut)
  return lu.success && lu.data.revue === revue ? ok(lu.data) : err(validation('propositions', 'propositions_invalides'))
}
