import { z } from 'zod'
import { CodeParametre, TypeInstance } from './codes.ts'
import { DecisionId } from './id.ts'
import { DateIso, compareDatesIso } from './temps.ts'
import { AvisArchitecture, CODES_PORTE, IssuePorte, type CodePorte, type ParametragePorte, type ParametrageValidation } from './parametrage-validation.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { niveauValeur, type Wsjf } from './priorisation.ts'

/**
 * Cycle de validation de l'initiative (spec-roadmap › Validation des initiatives : portes A et B), distinct de son état d'exécution
 * et de son étape d'instruction : idee → (porte A) → avant_projet → (porte B) → en_realisation → livree ; ajournee et abandonnee
 * sont possibles à chaque porte. L'avant-projet est la période entre la porte A et la porte B.
 */
export const VALIDATIONS = ['idee', 'avant_projet', 'en_realisation', 'livree', 'ajournee', 'abandonnee'] as const
export const ValidationInitiative = z.enum(VALIDATIONS)
export type ValidationInitiative = z.infer<typeof ValidationInitiative>

/**
 * État d'un attendu d'une porte : fourni (compte dans le score), partiel, non démarré. Jamais bloquant (RG-GAT-04), à une exception près :
 * la porte B ne se franchit pas sans valeur déclarée (`refusFranchissement`, UX-E08-F02 RG-VPB-06, décision du porteur du 7 décembre 2026).
 */
export const StatutAttendu = z.enum(['fourni', 'partiel', 'non_demarre'])
export type StatutAttendu = z.infer<typeof StatutAttendu>

export const AttenduPorte = z.strictObject({
  code: CodeParametre,
  statut: StatutAttendu,
  /** Précision libre (« Note de cadrage v1.2, validée par le métier ») ; texte non fiable, affiché assaini. */
  note: z.string().trim().max(500).nullable().default(null),
})
export type AttenduPorte = z.infer<typeof AttenduPorte>

/** Une porte d'une initiative : décision qui l'a tranchée, issue appliquée, date prévue, instance, attendus déclarés. */
const champsPorte = {
  /** Décision `porte` acceptée dont l'issue a été appliquée ; nul tant que la porte n'est pas tranchée. */
  decision: DecisionId.nullable().default(null),
  issue: IssuePorte.nullable().default(null),
  /** Date de l'acceptation de la décision. */
  franchieLe: DateIso.nullable().default(null),
  /** Date prévue de la séance (jamais bloquante : une porte sans date est « à préparer »). */
  prevue: DateIso.nullable().default(null),
  /** Instance qui doit la franchir ; nul : celle du paramétrage. */
  instance: TypeInstance.nullable().default(null),
  attendus: z.array(AttenduPorte).max(50).default([]),
}
export const PorteInitiative = z.strictObject(champsPorte)
export type PorteInitiative = z.infer<typeof PorteInitiative>

export const PorteB = z.strictObject({
  ...champsPorte,
  /** Avis d'architecture accepté qui remplit le prérequis de la porte B, et sa teneur. */
  avisArchi: DecisionId.nullable().default(null),
  avis: AvisArchitecture.nullable().default(null),
})
export type PorteB = z.infer<typeof PorteB>

export const PortesInitiative = z.strictObject({ a: PorteInitiative.prefault({}), b: PorteB.prefault({}) })
export type PortesInitiative = z.infer<typeof PortesInitiative>

/** Ce que le cycle de validation ajoute à l'initiative (fusionné dans `Initiative`). */
export const champsValidation = {
  validation: ValidationInitiative.default('idee'),
  portes: PortesInitiative.prefault({}),
  /** Complexité **validée par un humain** (code paramétré) : seule celle-là est prise en compte (RG-TRV-04). */
  complexite: CodeParametre.nullable().default(null),
  /** Complexité proposée par l'assistant, en brouillon tant qu'un humain ne l'a pas validée. */
  complexiteProposee: CodeParametre.nullable().default(null),
  complexiteValidePar: z.string().trim().min(1).nullable().default(null),
} as const

type SurValidation = {
  readonly validation: ValidationInitiative
  readonly portes: PortesInitiative
}

// --- Étapes d'instruction du MVP → cycle de validation (migration et lecture tolérante) ---

const VALIDATION_DEPUIS_STATUT: Readonly<Record<string, ValidationInitiative>> = {
  brouillon: 'idee',
  en_qualification: 'idee',
  en_instruction: 'avant_projet',
  en_arbitrage: 'avant_projet',
  decidee: 'avant_projet',
  en_realisation: 'en_realisation',
  cloturee: 'livree',
  abandonnee: 'abandonnee',
}

/**
 * Cycle de validation d'une initiative d'avant L4-E10, d'après son étape d'instruction. Hypothèse prudente : une initiative
 * `decidee` n'a pas franchi la porte B (aucune décision de porte n'existe) ; `porte_non_tracee` le signale (jamais un refus).
 */
export const validationDepuisStatut = (statut: string): ValidationInitiative => VALIDATION_DEPUIS_STATUT[statut] ?? 'idee'

// --- Porte tranchée : effet de l'acceptation d'une décision `porte` ---

/** La porte est franchie quand son issue est un go (avec ou sans réserves). */
export const porteFranchie = (porte: Pick<PorteInitiative, 'issue'>): boolean => porte.issue === 'go' || porte.issue === 'go_reserves'

/**
 * Cycle de validation après l'issue d'une porte. Un go fait avancer sans jamais faire reculer (une porte A acceptée sur une
 * initiative déjà en réalisation n'y change rien : l'ordre non respecté est une alerte, jamais un refus) ; un ajournement ou un
 * no-go placent l'initiative à `ajournee` ou `abandonnee`. Une initiative déjà livrée ou abandonnée ne bouge plus.
 */
export const validationApresPorte = (courante: ValidationInitiative, porte: CodePorte, issue: IssuePorte): ValidationInitiative => {
  if (courante === 'livree' || courante === 'abandonnee') return courante
  if (issue === 'no_go') return 'abandonnee'
  if (issue === 'ajourne') return 'ajournee'
  if (porte === 'a') return courante === 'idee' || courante === 'ajournee' ? 'avant_projet' : courante
  return courante === 'en_realisation' ? courante : 'en_realisation'
}

/** Applique l'issue acceptée d'une porte à l'initiative (pure : rend l'initiative modifiée). */
export const appliquerIssuePorte = <T extends SurValidation>(initiative: T, porte: CodePorte, effet: { readonly decision: DecisionId; readonly issue: IssuePorte; readonly date: DateIso }): T => ({
  ...initiative,
  validation: validationApresPorte(initiative.validation, porte, effet.issue),
  portes: { ...initiative.portes, [porte]: { ...initiative.portes[porte], decision: effet.decision, issue: effet.issue, franchieLe: effet.date } },
})

/** Applique un avis d'architecture accepté à la porte B (le dernier avis accepté remplace le précédent). */
export const appliquerAvisAccepte = <T extends SurValidation>(initiative: T, effet: { readonly decision: DecisionId; readonly avis: AvisArchitecture }): T => ({
  ...initiative,
  portes: { ...initiative.portes, b: { ...initiative.portes.b, avisArchi: effet.decision, avis: effet.avis } },
})

/** Issues offertes par le paramétrage pour une porte (une issue hors liste n'est pas proposée). */
export const issuePermise = (parametrage: ParametrageValidation, porte: CodePorte, issue: IssuePorte): boolean => parametrage.portes[porte].issues.includes(issue)

/** `livree` : seule transition directe (de `en_realisation`) ; les autres passent par une décision de porte. */
export const verifierLivraison = (initiative: { readonly id: string; readonly validation: ValidationInitiative }): Result<'livree', ErreurMetier> =>
  initiative.validation === 'en_realisation' ? ok('livree') : err({ code: 'etat_incompatible', id: initiative.id, statut: initiative.validation })

/**
 * La porte B est-elle **atteinte** ? Franchie par une décision, ou cycle déjà en réalisation (initiative migrée sans décision de porte :
 * `porte_non_tracee` le signale, mais on n'invente pas d'alerte de lot pour un projet déjà lancé).
 */
export const porteBAtteinte = (initiative: SurValidation): boolean => porteFranchie(initiative.portes.b) || initiative.validation === 'en_realisation' || initiative.validation === 'livree'

// --- État d'une porte, score indicatif ---

export const ETATS_PORTE = ['franchie', 'ajournee', 'refusee', 'prevue', 'a_preparer'] as const
export type EtatPorte = (typeof ETATS_PORTE)[number]

export const etatPorte = (porte: Pick<PorteInitiative, 'issue' | 'prevue'>): EtatPorte => {
  if (porte.issue === 'go' || porte.issue === 'go_reserves') return 'franchie'
  if (porte.issue === 'ajourne') return 'ajournee'
  if (porte.issue === 'no_go') return 'refusee'
  return porte.prevue === null ? 'a_preparer' : 'prevue'
}

export type ScoreAttendus = { readonly fournis: number; readonly total: number; readonly pourcent: number }

/**
 * Score de complétude d'une porte : attendus fournis sur attendus du paramétrage, en pourcentage entier (`4 / 7 · 57 %`). Indicatif :
 * la décision reste celle de l'instance (RG-GAT-04), rien ne bloque (seule exception : `refusFranchissement`, RG-VPB-06).
 */
export const scoreAttendus = (attendus: readonly string[], saisis: readonly AttenduPorte[], derives: Readonly<Record<string, StatutAttendu>> = {}): ScoreAttendus => {
  const statut = (code: string): StatutAttendu => derives[code] ?? saisis.find((a) => a.code === code)?.statut ?? 'non_demarre'
  const fournis = attendus.filter((c) => statut(c) === 'fourni').length
  return { fournis, total: attendus.length, pourcent: attendus.length === 0 ? 100 : Math.round((fournis * 100) / attendus.length) }
}

/** Statut d'un attendu : calculé par le code quand il se déduit des données de l'initiative, sinon déclaré. */
export const statutAttendu = (code: string, saisis: readonly AttenduPorte[], derives: Readonly<Record<string, StatutAttendu>> = {}): StatutAttendu =>
  derives[code] ?? saisis.find((a) => a.code === code)?.statut ?? 'non_demarre'

/** Donnée fournie, partiellement renseignée ou absente. */
const statutDonnee = (fournie: boolean, partielle: boolean): StatutAttendu => {
  if (fournie) return 'fourni'
  return partielle ? 'partiel' : 'non_demarre'
}

/**
 * Valeur déclarée (UX-E08-F02, RG-VPB-02, révisée le 7 décembre 2026) : fournie dès que les quatre axes sont notés (la valeur attendue
 * décrite est conseillée, sans effet sur le statut) ; partielle dès une note ; non démarrée sinon.
 */
export const statutValeurDeclaree = (initiative: { readonly wsjf: Wsjf | null }): StatutAttendu => {
  const { comptees, total } = niveauValeur(initiative.wsjf)
  return statutDonnee(comptees === total, comptees > 0)
}

/** Raison pour laquelle une issue de porte ne peut pas être retenue (UX-E08-F02, RG-VPB-06). */
export const REFUS_FRANCHISSEMENT = ['valeur_non_declaree'] as const
export type RefusFranchissement = (typeof REFUS_FRANCHISSEMENT)[number]

/**
 * « On n'engage pas sans valeur » (UX-E08-F02, RG-VPB-06, décision du porteur du 7 décembre 2026) : la porte B ne se **franchit** pas (go,
 * go avec réserves) tant que la valeur n'est pas déclarée (quatre notes). Exception explicite à RG-GAT-04, limitée à l'issue franchie de la
 * porte B : les autres issues et la porte A restent libres. Règle métier, indépendante du paramétrage des attendus. `null` : permis.
 */
export const refusFranchissement = (initiative: { readonly wsjf: Wsjf | null }, porte: CodePorte, issue: IssuePorte): RefusFranchissement | null =>
  porte === 'b' && porteFranchie({ issue }) && statutValeurDeclaree(initiative) !== 'fourni' ? 'valeur_non_declaree' : null

/**
 * Accepter une décision de porte (RG-VPB-06), annoncé à l'écran de décision : refusé quand l'issue du lien `franchit` fait franchir la porte B
 * à une initiative sans valeur déclarée. Issue non fixée dans le lien : rien à annoncer (l'acceptation la demande, puis la contrôle).
 */
export const refusAcceptationPorte = (lien: { readonly porte: CodePorte; readonly issue: IssuePorte | null }, initiative: { readonly wsjf: Wsjf | null }): RefusFranchissement | null =>
  lien.issue === null ? null : refusFranchissement(initiative, lien.porte, lien.issue)

/** Attendus qui se déduisent des données de l'initiative (calculés par du code, non déclarables à la main). */
export const attendusDerives = (
  initiative: { readonly valeur: { readonly valeurAttendue: string | null; readonly cout: unknown }; readonly wsjf: Wsjf | null; readonly complexite: string | null; readonly complexiteProposee: string | null; readonly portefeuille: string | null; readonly origine: string | null; readonly lots: readonly unknown[] },
): Readonly<Record<string, StatutAttendu>> => ({
  valeur: statutDonnee(initiative.valeur.valeurAttendue !== null, initiative.valeur.cout !== null),
  valeur_declaree: statutValeurDeclaree(initiative),
  complexite: statutDonnee(initiative.complexite !== null, initiative.complexiteProposee !== null),
  portefeuille_origine: statutDonnee(initiative.portefeuille !== null && initiative.origine !== null, initiative.portefeuille !== null || initiative.origine !== null),
  lots: initiative.lots.length > 0 ? 'fourni' : 'non_demarre',
})

// --- Alertes de validation (jamais bloquantes) ---

/** Rouge : porte B sans avis. Orange : les autres. */
export const ALERTES_VALIDATION = [
  'porte_b_sans_avis',
  'chiffrage_non_ferme',
  'lot_avant_porte_b',
  'attendus_incomplets_proche',
  'porte_non_tracee',
  'complexite_a_valider',
] as const
export type AlerteValidation = (typeof ALERTES_VALIDATION)[number]
export type NiveauAlerteValidation = 'rouge' | 'orange'

export const NIVEAU_ALERTE_VALIDATION: Readonly<Record<AlerteValidation, NiveauAlerteValidation>> = {
  porte_b_sans_avis: 'rouge',
  chiffrage_non_ferme: 'orange',
  lot_avant_porte_b: 'orange',
  attendus_incomplets_proche: 'orange',
  porte_non_tracee: 'orange',
  complexite_a_valider: 'orange',
}

/** Jours calendaires entre deux dates ISO (`b - a`), sans objet `Date` persistant. */
export const joursEntre = (a: DateIso, b: DateIso): number => Math.round((Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10))) - Date.UTC(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10)))) / 86_400_000)

/** « À moins d'un mois » de la séance prévue : 30 jours, séance dépassée comprise (porte non tranchée). */
export const SEUIL_ATTENDUS_JOURS = 30

type InitiativeAlertable = SurValidation & {
  readonly complexite: string | null
  readonly complexiteProposee: string | null
  readonly valeur: { readonly valeurAttendue: string | null; readonly cout: unknown }
  readonly wsjf: Wsjf | null
  readonly portefeuille: string | null
  readonly origine: string | null
  readonly lots: readonly { readonly id: string; readonly statut: string }[]
}

export type ContexteAlertesValidation = {
  readonly aujourdhui: DateIso
  readonly parametrage: ParametrageValidation
  /** Trimestre de début des lots dans le scénario élu (`AAAA-Tn`), par lot (ou initiative pour le lot implicite) ; absent : non évalué. */
  readonly debutsLots?: Readonly<Record<string, string>>
}

const indexTrimestre = (t: string): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6, 7)) - 1
const trimestreDe = (d: DateIso): string => `${d.slice(0, 4)}-T${String(Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1)}`

/** Nombre de trimestres qui suivent la porte B pendant lesquels un budget non donné lève l'alerte (RG-GAT-03). */
export const TRIMESTRES_CHIFFRAGE_APRES_PORTE_B = 2

const dateIsoValide = (d: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const t = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))))
  return t.toISOString().slice(0, 10) === d
}

/**
 * Chiffrage non fermé (RG-GAT-03) : la porte B fige un budget. Le chiffrage est fermé quand la porte B est franchie et que le budget
 * (coût de l'initiative, `valeur.cout`) est donné. L'alerte vaut de la date franchie de la porte B (`franchieLe`) jusqu'à la fin du
 * 2e trimestre qui suit le trimestre de franchissement. Date franchie ou date du jour absente ou invalide : pas d'alerte (rien ne bloque).
 */
export const chiffrageNonFerme = (initiative: InitiativeAlertable, aujourdhui: DateIso): boolean => {
  const b = initiative.portes.b
  if (!porteFranchie(b) || b.franchieLe === null || initiative.valeur.cout !== null) return false
  if (!dateIsoValide(b.franchieLe) || !dateIsoValide(aujourdhui) || compareDatesIso(aujourdhui, b.franchieLe) < 0) return false
  return indexTrimestre(trimestreDe(aujourdhui)) <= indexTrimestre(trimestreDe(b.franchieLe)) + TRIMESTRES_CHIFFRAGE_APRES_PORTE_B
}

const porteTranchee = (p: Pick<PorteInitiative, 'issue'>): boolean => p.issue !== null

/**
 * Alertes de validation d'une initiative (RG-GAT-01 à 03), calculées à la lecture, jamais stockées, jamais bloquantes :
 * - rouge : porte B prévue, présentée ou franchie sans avis d'architecture accepté (RG-GAT-02) ;
 * - orange : budget non donné dans les 2 trimestres qui suivent la porte B franchie ; lot en construction avant la porte B ; attendus incomplets à moins d'un
 *   mois de la séance prévue ; cycle avancé sans décision de porte (RG-GAT-01) ; complexité proposée non validée.
 */
export const alertesValidation = (initiative: InitiativeAlertable, contexte: ContexteAlertesValidation): readonly AlerteValidation[] => {
  const alertes = new Set<AlerteValidation>()
  const { a, b } = initiative.portes
  const pb = contexte.parametrage.portes.b
  const derives = attendusDerives(initiative)
  const bConcernee = b.prevue !== null || b.decision !== null || initiative.validation === 'en_realisation' || initiative.validation === 'livree'
  const bFranchie = porteBAtteinte(initiative)

  if (bConcernee && pb.prerequis === 'avis_architecture' && b.avisArchi === null) alertes.add('porte_b_sans_avis')
  if (chiffrageNonFerme(initiative, contexte.aujourdhui)) alertes.add('chiffrage_non_ferme')
  if (!bFranchie && initiative.lots.some((l) => l.statut === 'en_cours')) alertes.add('lot_avant_porte_b')
  if (!bFranchie && b.prevue !== null && contexte.debutsLots !== undefined) {
    const limite = indexTrimestre(trimestreDe(b.prevue))
    if (initiative.lots.some((l) => l.statut !== 'livre' && l.statut !== 'abandonne' && (contexte.debutsLots?.[l.id] ?? null) !== null && indexTrimestre(contexte.debutsLots?.[l.id] ?? '') < limite)) alertes.add('lot_avant_porte_b')
  }
  for (const code of CODES_PORTE) {
    const porte = initiative.portes[code]
    const param: ParametragePorte = contexte.parametrage.portes[code]
    if (porteTranchee(porte) || porte.prevue === null) continue
    if (joursEntre(contexte.aujourdhui, porte.prevue) <= SEUIL_ATTENDUS_JOURS && scoreAttendus(param.attendus, porte.attendus, derives).pourcent < 100) alertes.add('attendus_incomplets_proche')
  }
  const avance = initiative.validation === 'avant_projet' || initiative.validation === 'en_realisation' || initiative.validation === 'livree'
  if ((avance && !porteFranchie(a)) || ((initiative.validation === 'en_realisation' || initiative.validation === 'livree') && !porteFranchie(b))) alertes.add('porte_non_tracee')
  if (initiative.complexiteProposee !== null && initiative.complexite === null) alertes.add('complexite_a_valider')
  return ALERTES_VALIDATION.filter((x) => alertes.has(x))
}

// --- Prochaines échéances d'une porte (pour le parcours) ---

/** La date prévue d'une porte est-elle dépassée sans qu'elle soit tranchée ? Affichage seulement. */
export const porteEnRetard = (porte: Pick<PorteInitiative, 'issue' | 'prevue'>, aujourdhui: DateIso): boolean =>
  porte.issue === null && porte.prevue !== null && compareDatesIso(porte.prevue, aujourdhui) < 0

// --- Maturité du chiffrage (confiance du chiffrage ; filtre de la roadmap, L4-E09) ---

export const MATURITES_CHIFFRAGE = ['indicative', 'macro', 'fermee'] as const
export type MaturiteChiffrage = (typeof MATURITES_CHIFFRAGE)[number]

/** Indicative avant la porte A, macro (± 30 % par défaut) entre A et B, fermée après la porte B sur la période chiffrée. */
export const maturiteChiffrage = (initiative: Pick<SurValidation, 'portes'>): MaturiteChiffrage => {
  if (porteFranchie(initiative.portes.b)) return 'fermee'
  if (porteFranchie(initiative.portes.a)) return 'macro'
  return 'indicative'
}

/** Marqueur de porte pour la roadmap : losange plein si franchie, vide si prévue (consommé par L4-E09-F01). */
export type LosangePorte = { readonly porte: CodePorte; readonly etat: 'franchie' | 'prevue'; readonly date: DateIso }

export const losangesDePorte = (initiative: Pick<SurValidation, 'portes'>): readonly LosangePorte[] =>
  CODES_PORTE.flatMap((code): LosangePorte[] => {
    const p = initiative.portes[code]
    if (porteFranchie(p) && p.franchieLe !== null) return [{ porte: code, etat: 'franchie', date: p.franchieLe }]
    if (p.issue === null && p.prevue !== null) return [{ porte: code, etat: 'prevue', date: p.prevue }]
    return []
  })
