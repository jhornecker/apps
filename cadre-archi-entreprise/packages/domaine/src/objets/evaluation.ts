import { z } from 'zod'
import { AppId, EvaId, NcId, RegId } from '../id.ts'
import { SourceProposition } from '../notation-champs.ts'
import { CleElement } from '../schemas.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, Personne } from './commun.ts'
import { GraviteNc } from './nc.ts'

// Évaluation d'architecture datée d'une application (UX-E10-F07, LLD docs/lld/UX-E10-F07.md). Codes neutres ; libellés dans
// `locales/fr/evaluation.json`. Le graphe est saisi à la main ou rechargé d'un `.md` (N7-5) ; l'assistant viendra en F13.

/** Cycle : brouillon → validée (finale). Une nouvelle évaluation est une nouvelle fiche (N7-1). */
export const StatutEvaluation = z.enum(['brouillon', 'validee'])
export type StatutEvaluation = z.infer<typeof StatutEvaluation>

export const TypeElementGraphe = z.enum(['acteur', 'systeme_externe', 'conteneur'])
export type TypeElementGraphe = z.infer<typeof TypeElementGraphe>
export const ModeEchange = z.enum(['utilisation', 'api_synchrone', 'api_asynchrone', 'commande', 'evenement', 'batch'])
export type ModeEchange = z.infer<typeof ModeEchange>
export const ConfianceGraphe = z.enum(['haute', 'moyenne', 'basse'])
export type ConfianceGraphe = z.infer<typeof ConfianceGraphe>
/** Vocabulaire repris de `evaluee_sur` (initiative), plus `non_applicable` (RG-EVA-06). */
export const VerdictRegle = z.enum(['conforme', 'ecart', 'a_confirmer', 'non_applicable'])
export type VerdictRegle = z.infer<typeof VerdictRegle>
export const IssueContradiction = z.enum(['retenue', 'ignoree', 'question'])
export type IssueContradiction = z.infer<typeof IssueContradiction>

export const MAX_ELEMENTS_GRAPHE = 40
export const MAX_ECHANGES_GRAPHE = 80
export const MAX_CONTRADICTIONS = 20
export const MAX_VERDICTS = 300

const texte = (max: number) => z.string().trim().min(1).max(max)
const texteOuNul = (max: number) => texte(max).nullable().default(null)

/** Preuve : la source (document, transcription, fiche), un repère (diapositive, horodatage) et un extrait. */
export const Preuve = z.strictObject({ source: texte(200), repere: texteOuNul(80), extrait: texteOuNul(1000) })
export type Preuve = z.infer<typeof Preuve>

export const ElementGraphe = z.strictObject({
  cle: CleElement,
  type: TypeElementGraphe,
  nom: texte(80),
  /** Application du référentiel rapprochée (système externe seulement), confirmée par l'architecte. */
  application: AppId.nullable().default(null),
  description: texteOuNul(240),
  preuve: Preuve.nullable().default(null),
  confiance: ConfianceGraphe.nullable().default(null),
})
export type ElementGraphe = z.infer<typeof ElementGraphe>

export const EchangeGraphe = z.strictObject({
  cle: CleElement,
  de: CleElement,
  vers: CleElement,
  mode: ModeEchange,
  libelle: texte(120),
  preuve: Preuve.nullable().default(null),
  confiance: ConfianceGraphe.nullable().default(null),
})
export type EchangeGraphe = z.infer<typeof EchangeGraphe>

/** Contradiction entre sources (RG-EVA-03, LLD N7-6) : à trancher avant de valider le graphe. */
export const Contradiction = z.strictObject({
  cle: CleElement,
  sujet: texte(240),
  /** Élément ou échange concerné, ou rien (« absent du diagramme »). */
  porteSur: CleElement.nullable().default(null),
  versions: z.array(Preuve).min(2).max(5),
  issue: IssueContradiction.nullable().default(null),
  /** Rang (à partir de 0) de la version retenue, pour l'issue `retenue`. */
  retenue: z.number().int().min(0).nullable().default(null),
  /** Question pour la prochaine revue, pour l'issue `question`. */
  question: texteOuNul(1000),
})
export type Contradiction = z.infer<typeof Contradiction>

export const GrapheEvaluation = z
  .strictObject({
    elements: z.array(ElementGraphe).max(MAX_ELEMENTS_GRAPHE).default([]),
    echanges: z.array(EchangeGraphe).max(MAX_ECHANGES_GRAPHE).default([]),
    contradictions: z.array(Contradiction).max(MAX_CONTRADICTIONS).default([]),
  })
  .superRefine((g, ctx) => {
    const issue = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path, message })
    const cles = new Set<string>()
    const unique = (cle: string, path: (string | number)[]): void => {
      if (cles.has(cle)) issue(path, 'cle_dupliquee')
      cles.add(cle)
    }
    g.elements.forEach((e, i) => {
      unique(e.cle, ['elements', i, 'cle'])
      if (e.application !== null && e.type !== 'systeme_externe') issue(['elements', i, 'application'], 'application_interdite')
    })
    const elements = new Set(g.elements.map((e) => e.cle))
    g.echanges.forEach((x, i) => {
      unique(x.cle, ['echanges', i, 'cle'])
      if (!elements.has(x.de) || !elements.has(x.vers)) issue(['echanges', i], 'relation_inconnue')
      if (x.de === x.vers) issue(['echanges', i], 'relation_vers_soi')
    })
    g.contradictions.forEach((c, i) => {
      unique(c.cle, ['contradictions', i, 'cle'])
      if (c.porteSur !== null && !elements.has(c.porteSur) && !g.echanges.some((x) => x.cle === c.porteSur)) issue(['contradictions', i, 'porteSur'], 'relation_inconnue')
      if ((c.issue === 'retenue') !== (c.retenue !== null) || (c.retenue !== null && c.retenue >= c.versions.length)) issue(['contradictions', i, 'retenue'], 'issue_incoherente')
      if ((c.issue === 'question') !== (c.question !== null)) issue(['contradictions', i, 'question'], 'issue_incoherente')
    })
  })
export type GrapheEvaluation = z.infer<typeof GrapheEvaluation>

/** Verdict d'une règle (RG-EVA-06, LLD N7-8). La vérification affichée est celle de la règle (lue, pas copiée). */
export const Verdict = z
  .strictObject({
    regle: RegId,
    statut: VerdictRegle,
    /** Gravité proposée de la NC (écart seulement, requise). */
    gravite: GraviteNc.nullable().default(null),
    /** Question pour la prochaine revue (indéterminée seulement, facultative). */
    question: texteOuNul(1000),
    /** Pourquoi la règle ne s'applique pas (non applicable seulement, requise). */
    raison: texteOuNul(500),
    explication: texteOuNul(2000),
    preuve: Preuve.nullable().default(null),
    /** Élément ou échange du graphe sur lequel le verdict s'appuie. */
    appui: CleElement.nullable().default(null),
    /** NC créée depuis ce verdict (`creerNcDepuisEvaluation`). */
    nc: NcId.nullable().default(null),
    par: Personne,
    le: DateIso,
  })
  .superRefine((v, ctx) => {
    if ((v.statut === 'ecart') !== (v.gravite !== null)) ctx.addIssue({ code: 'custom', path: ['gravite'], message: 'verdict_incoherent' })
    if (v.question !== null && v.statut !== 'a_confirmer') ctx.addIssue({ code: 'custom', path: ['question'], message: 'verdict_incoherent' })
    if ((v.statut === 'non_applicable') !== (v.raison !== null)) ctx.addIssue({ code: 'custom', path: ['raison'], message: 'verdict_incoherent' })
    if (v.nc !== null && v.statut !== 'ecart') ctx.addIssue({ code: 'custom', path: ['nc'], message: 'verdict_incoherent' })
  })
export type Verdict = z.infer<typeof Verdict>

/** Verdict proposé par l'assistant (UX-E10-F13, LLD N13-2) : jamais compté tant qu'il n'est pas retenu. */
export const EtatVerdictPropose = z.enum(['propose', 'retenue', 'ecartee'])
export type EtatVerdictPropose = z.infer<typeof EtatVerdictPropose>
export const VerdictPropose = z
  .strictObject({
    regle: RegId,
    statut: VerdictRegle.exclude(['non_applicable']),
    gravite: GraviteNc.nullable().default(null),
    question: texteOuNul(1000),
    explication: texteOuNul(2000),
    preuve: Preuve.nullable().default(null),
    appui: CleElement.nullable().default(null),
    etat: EtatVerdictPropose.default('propose'),
  })
  .superRefine((v, ctx) => {
    if ((v.statut === 'ecart') !== (v.gravite !== null)) ctx.addIssue({ code: 'custom', path: ['gravite'], message: 'verdict_incoherent' })
    if (v.question !== null && v.statut !== 'a_confirmer') ctx.addIssue({ code: 'custom', path: ['question'], message: 'verdict_incoherent' })
  })
export type VerdictPropose = z.infer<typeof VerdictPropose>

/** Dernière demande de verdicts à l'assistant ; une nouvelle demande remplace le bloc. Omise du fichier tant qu'elle est nulle. */
export const PropositionsVerdicts = z.strictObject({
  demandeeLe: DateIso,
  demandeePar: Personne,
  modele: z.string().max(200),
  versionPrompt: z.string().max(40),
  /** Sources lues (descripteurs posés par le code), pour le libellé des preuves. */
  sources: z.array(SourceProposition).max(12).default([]),
  propositions: z.array(VerdictPropose).max(MAX_VERDICTS).default([])
    .refine((l) => new Set(l.map((p) => p.regle)).size === l.length, { message: 'regle_en_double' }),
})
export type PropositionsVerdicts = z.infer<typeof PropositionsVerdicts>

export const Evaluation = z
  .strictObject({
    id: EvaId,
    type: z.literal('evaluation'),
    statut: StatutEvaluation,
    graphe: GrapheEvaluation.prefault({}),
    grapheValideLe: DateIso.nullable().default(null),
    grapheValidePar: Personne.nullable().default(null),
    verdicts: z.array(Verdict).max(MAX_VERDICTS).default([]),
    valideeLe: DateIso.nullable().default(null),
    valideePar: Personne.nullable().default(null),
    propositionsVerdicts: PropositionsVerdicts.nullable().default(null),
    ...champsCommuns,
  })
  .superRefine((e, ctx) => {
    const issue = (path: string, message: string): void => ctx.addIssue({ code: 'custom', path: [path], message })
    const regles = e.verdicts.map((v) => v.regle)
    if (new Set(regles).size !== regles.length) issue('verdicts', 'regle_en_double')
    if ((e.grapheValideLe === null) !== (e.grapheValidePar === null)) issue('grapheValidePar', 'validation_incoherente')
    if ((e.valideeLe === null) !== (e.valideePar === null) || (e.statut === 'validee') !== (e.valideeLe !== null)) issue('valideeLe', 'validation_incoherente')
    if (e.statut === 'validee' && e.grapheValideLe === null) issue('grapheValideLe', 'graphe_non_valide')
    if (e.grapheValideLe === null && e.verdicts.length > 0) issue('verdicts', 'graphe_non_valide')
  })
export type Evaluation = z.infer<typeof Evaluation>
