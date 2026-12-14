import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { compareDatesIso, indexDe, type DateIso } from './temps.ts'
import { trimestreDeDate } from './consolidation.ts'
import type { Initiative } from './objets/initiative.ts'
import type { CodePorte, IssueDePorte, ParametrageValidation } from './parametrage-validation.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { niveauValeur, type Wsjf } from './priorisation.ts'
import { lotEstCouvert, lotsCouverts, porteAtteinteRevues, porteNonPassee, revueDuType, revueFranchie } from './revues-lecture.ts'

/**
 * Cycle de validation de l'initiative (spec-roadmap › Validation des initiatives : portes A et B), distinct de son état d'exécution
 * et de son étape d'instruction : idee → (porte A) → avant_projet → (porte B) → en_realisation → livree ; ajournee et abandonnee
 * sont possibles à chaque porte. L'avant-projet est la période entre la porte A et la porte B.
 */
export const VALIDATIONS = ['idee', 'avant_projet', 'en_realisation', 'livree', 'ajournee', 'abandonnee', 'suspendue'] as const
export const ValidationInitiative = z.enum(VALIDATIONS)
export type ValidationInitiative = z.infer<typeof ValidationInitiative>

/**
 * État d'un attendu d'une revue : fourni (compte dans le score), partiel, non démarré. Jamais bloquant (RG-GAT-04), à deux exceptions nommées :
 * « on n'engage pas sans valeur » (`refusFranchissement`, RG-VPB-06) et « on n'engage pas sans chiffre » (RG-REV-26, `revues-regles.ts`).
 */
export const StatutAttendu = z.enum(['fourni', 'partiel', 'non_demarre'])
export type StatutAttendu = z.infer<typeof StatutAttendu>

/** Ce que le cycle de validation ajoute à l'initiative (fusionné dans `Initiative`). Les portes A et B sont des revues d'engagement (`revues`, UX-E21). */
export const champsValidation = {
  validation: ValidationInitiative.default('idee'),
  /** Complexité **validée par un humain** (code paramétré) : seule celle-là est prise en compte (RG-TRV-04). */
  complexite: CodeParametre.nullable().default(null),
  /** Complexité proposée par l'assistant, en brouillon tant qu'un humain ne l'a pas validée. */
  complexiteProposee: CodeParametre.nullable().default(null),
  complexiteValidePar: z.string().trim().min(1).nullable().default(null),
} as const

/** Ce que ces lectures voient de l'initiative : son cycle et ses revues. */
type SurValidation = Pick<Initiative, 'validation' | 'revues'>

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
 * `decidee` n'a pas franchi la porte B (aucune décision de porte n'existe) ; la porte est alors « non passée » (jamais un refus).
 */
export const validationDepuisStatut = (statut: string): ValidationInitiative => VALIDATION_DEPUIS_STATUT[statut] ?? 'idee'

// --- Porte tranchée : effet de l'issue d'une porte ---

/** La porte `a` ou `b` est franchie quand une de ses revues l'est (go, go avec réserves, validé en partie). */
export const porteFranchie = (i: Pick<Initiative, 'revues'>, porte: CodePorte): boolean => i.revues.some((r) => r.type === porte && revueFranchie(r))

/**
 * Cycle de validation après l'issue d'une porte. Un go fait avancer sans jamais faire reculer (une porte A acceptée sur une
 * initiative déjà en réalisation n'y change rien : l'ordre non respecté est une alerte, jamais un refus) ; un ajournement ou un
 * no-go placent l'initiative à `ajournee` ou `abandonnee`. Une initiative déjà livrée ou abandonnée ne bouge plus.
 */
export const validationApresPorte = (courante: ValidationInitiative, porte: CodePorte, issue: IssueDePorte): ValidationInitiative => {
  if (courante === 'livree' || courante === 'abandonnee') return courante
  if (issue === 'no_go') return 'abandonnee'
  if (issue === 'ajourne') return 'ajournee'
  if (porte === 'a') return courante === 'idee' || courante === 'ajournee' ? 'avant_projet' : courante
  return courante === 'en_realisation' ? courante : 'en_realisation'
}

/** Issues offertes par le paramétrage pour une porte (une issue hors liste n'est pas proposée). */
export const issuePermise = (parametrage: ParametrageValidation, porte: CodePorte, issue: IssueDePorte): boolean => parametrage.portes[porte].issues.includes(issue)

/** `livree` : seule transition directe (de `en_realisation`) ; les autres passent par une décision de revue. */
export const verifierLivraison = (initiative: { readonly id: string; readonly validation: ValidationInitiative }): Result<'livree', ErreurMetier> =>
  initiative.validation === 'en_realisation' ? ok('livree') : err({ code: 'etat_incompatible', id: initiative.id, statut: initiative.validation })

/**
 * La porte B est-elle **atteinte** ? Franchie par une revue, ou « non passée » (projet lancé sans revue B : on n'invente ni alerte ni incohérence pour un projet déjà
 * lancé, B5, LLD § 2.6).
 */
export const porteBAtteinte = (i: SurValidation): boolean => porteAtteinteRevues(i, 'b')

// --- État d'une porte ---

export const ETATS_PORTE = ['franchie', 'ajournee', 'refusee', 'prevue', 'a_preparer', 'non_passee'] as const
export type EtatPorte = (typeof ETATS_PORTE)[number]

/**
 * État d'une porte A ou B lu sur sa revue : franchie ; « non passée » (projet lancé sans revue franchie, J4) ; « à préparer » quand aucune revue n'existe ou que la revue n'a
 * pas de séance (rien n'est imposé, D17) ; « prévue » quand une séance est choisie ; ajournée ou refusée selon l'issue.
 */
export const etatPorte = (i: SurValidation, porte: CodePorte): EtatPorte => {
  const revue = revueDuType(i.revues, porte)
  if (revue !== null && revueFranchie(revue)) return 'franchie'
  if (porteNonPassee(i, porte)) return 'non_passee'
  if (revue === null) return 'a_preparer'
  if (revue.issue === 'ajourne') return 'ajournee'
  if (revue.issue === 'no_go') return 'refusee'
  return revue.seance === null ? 'a_preparer' : 'prevue'
}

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
 * go avec réserves, validé en partie) tant que la valeur n'est pas déclarée (quatre notes). Exception explicite à RG-GAT-04, limitée à l'issue franchie de la
 * porte B : les autres issues et la porte A restent libres. Règle métier, indépendante du paramétrage des attendus. `null` : permis.
 */
export const refusFranchissement = (initiative: { readonly wsjf: Wsjf | null }, porte: CodePorte, issue: IssueDePorte): RefusFranchissement | null =>
  porte === 'b' && (issue === 'go' || issue === 'go_reserves' || issue === 'go_partiel') && statutValeurDeclaree(initiative) !== 'fourni' ? 'valeur_non_declaree' : null

// --- Alertes de validation (jamais bloquantes) ---

/**
 * Rouge : porte B sans avis. Orange : les autres. `attendus_incomplets_proche` est calculée par la lecture de validation (elle lit la séance de la revue et son score) ;
 * `lot_hors_perimetre` remplace `lot_avant_porte_b` (RG-REV-27) ; `porte_non_tracee` est retirée (une porte non passée n'est pas une anomalie, § 2.6).
 */
export const ALERTES_VALIDATION = [
  'porte_b_sans_avis',
  'chiffrage_non_ferme',
  'lot_hors_perimetre',
  'attendus_incomplets_proche',
  'complexite_a_valider',
] as const
export type AlerteValidation = (typeof ALERTES_VALIDATION)[number]
export type NiveauAlerteValidation = 'rouge' | 'orange'

export const NIVEAU_ALERTE_VALIDATION: Readonly<Record<AlerteValidation, NiveauAlerteValidation>> = {
  porte_b_sans_avis: 'rouge',
  chiffrage_non_ferme: 'orange',
  lot_hors_perimetre: 'orange',
  attendus_incomplets_proche: 'orange',
  complexite_a_valider: 'orange',
}

/** Jours calendaires entre deux dates ISO (`b - a`), sans objet `Date` persistant. */
export const joursEntre = (a: DateIso, b: DateIso): number => Math.round((Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10))) - Date.UTC(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10)))) / 86_400_000)

/** « À moins d'un mois » de la séance : 30 jours, séance dépassée comprise (revue non tranchée). */
export const SEUIL_ATTENDUS_JOURS = 30

type InitiativeAlertable = Pick<Initiative, 'validation' | 'revues' | 'lots' | 'sousEnveloppes' | 'complexite' | 'complexiteProposee'>

export type ContexteAlertesValidation = {
  readonly aujourdhui: DateIso
  readonly parametrage: ParametrageValidation
}

/** Nombre de trimestres qui suivent la porte B pendant lesquels un budget non donné lève l'alerte (RG-GAT-03). */
export const TRIMESTRES_CHIFFRAGE_APRES_PORTE_B = 2

const dateIsoValide = (d: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const t = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))))
  return t.toISOString().slice(0, 10) === d
}

/**
 * Chiffrage non fermé (RG-GAT-03) : la porte B fige un budget. Le chiffrage est fermé quand la porte B est franchie et que le budget
 * (sous-enveloppes saisies) est donné. L'alerte vaut de la date de la décision de la revue B (`trancheeLe`) jusqu'à la fin du 2e trimestre qui suit
 * le trimestre où elle a été tranchée. Date tranchée ou date du jour absente ou invalide : pas d'alerte (rien ne bloque).
 */
export const chiffrageNonFerme = (i: Pick<Initiative, 'revues' | 'sousEnveloppes'>, aujourdhui: DateIso): boolean => {
  const b = revueDuType(i.revues, 'b')
  if (b === null || !revueFranchie(b) || b.trancheeLe === null || i.sousEnveloppes.some((s) => s.montant > 0)) return false
  if (!dateIsoValide(b.trancheeLe) || !dateIsoValide(aujourdhui) || compareDatesIso(aujourdhui, b.trancheeLe) < 0) return false
  return indexDe(trimestreDeDate(aujourdhui)) <= indexDe(trimestreDeDate(b.trancheeLe)) + TRIMESTRES_CHIFFRAGE_APRES_PORTE_B
}

/**
 * Alertes de validation d'une initiative (RG-GAT-01 à 03), calculées à la lecture, jamais stockées, jamais bloquantes :
 * - rouge : porte B préparée (séance choisie, décision ouverte) ou franchie sans avis d'architecture rattaché (RG-GAT-02) ;
 * - orange : budget non donné dans les 2 trimestres qui suivent la porte B franchie ; lot en cours hors des lots couverts (RG-REV-27) ; complexité proposée non validée.
 */
export const alertesValidation = (initiative: InitiativeAlertable, contexte: ContexteAlertesValidation): readonly AlerteValidation[] => {
  const alertes = new Set<AlerteValidation>()
  if (porteBSansAvis(initiative, contexte)) alertes.add('porte_b_sans_avis')
  if (chiffrageNonFerme(initiative, contexte.aujourdhui)) alertes.add('chiffrage_non_ferme')
  if (lotHorsPerimetre(initiative)) alertes.add('lot_hors_perimetre')
  if (initiative.complexiteProposee !== null && initiative.complexite === null) alertes.add('complexite_a_valider')
  return ALERTES_VALIDATION.filter((x) => alertes.has(x))
}

/** Porte B concernée (séance choisie, décision ouverte ou franchie) sans l'avis d'architecture que le paramétrage exige. Une porte B non passée n'alerte pas (§ 2.6). */
const porteBSansAvis = (initiative: InitiativeAlertable, contexte: ContexteAlertesValidation): boolean => {
  const b = revueDuType(initiative.revues, 'b')
  if (b === null) return false
  const concernee = b.seance !== null || b.decision !== null || revueFranchie(b)
  return concernee && contexte.parametrage.portes.b.prerequis === 'avis_architecture' && b.avisArchi === null
}

/** Lot en cours hors des lots couverts par la porte B et les revues intermédiaires (RG-REV-27). */
const lotHorsPerimetre = (initiative: InitiativeAlertable): boolean => {
  const couverts = lotsCouverts(initiative)
  return initiative.lots.some((l) => l.statut === 'en_cours' && !lotEstCouvert(couverts, l.id))
}

// --- Maturité du chiffrage ---

export const MATURITES_CHIFFRAGE = ['indicative', 'macro', 'fermee'] as const
export type MaturiteChiffrage = (typeof MATURITES_CHIFFRAGE)[number]
