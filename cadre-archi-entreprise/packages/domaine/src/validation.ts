import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { DateIso } from './temps.ts'
import type { CodePorte, IssueDePorte, ParametrageValidation } from './parametrage-validation.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { niveauValeur, type Wsjf } from './priorisation.ts'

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
/** Note de cadrage de la porte B (UX-E40, C4) : périmètre et hors périmètre ; les enjeux visés sont les liens directs `sert`, rien n'en est copié ici. */
export const NoteCadrage = z.strictObject({
  perimetre: z.string().trim().min(1).max(2000),
  horsPerimetre: z.string().trim().max(1000).default(''),
  origine: z.enum(['personne', 'assistant']),
  par: z.string().trim().min(1),
  le: DateIso,
})
export type NoteCadrage = z.infer<typeof NoteCadrage>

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
  /** Note de cadrage (porte B) : omise tant qu'il n'y en a pas. */
  noteCadrage: NoteCadrage.optional(),
} as const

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

// --- État d'une porte ---

export const ETATS_PORTE = ['franchie', 'ajournee', 'refusee', 'prevue', 'a_preparer', 'non_passee'] as const
export type EtatPorte = (typeof ETATS_PORTE)[number]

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
 * `lot_hors_perimetre` remplace `lot_avant_porte_b` (RG-REV-27) ; `lot_en_cours_suspendue` : lot en cours d'une initiative suspendue (§ 2.4) ; `porte_non_tracee` est retirée (une porte non passée n'est pas une anomalie, § 2.6).
 */
export const ALERTES_VALIDATION = [
  'porte_b_sans_avis',
  'chiffrage_non_ferme',
  'lot_hors_perimetre',
  'lot_en_cours_suspendue',
  'attendus_incomplets_proche',
  'complexite_a_valider',
] as const
export type AlerteValidation = (typeof ALERTES_VALIDATION)[number]
export type NiveauAlerteValidation = 'rouge' | 'orange'

export const NIVEAU_ALERTE_VALIDATION: Readonly<Record<AlerteValidation, NiveauAlerteValidation>> = {
  porte_b_sans_avis: 'rouge',
  chiffrage_non_ferme: 'orange',
  lot_hors_perimetre: 'orange',
  lot_en_cours_suspendue: 'orange',
  attendus_incomplets_proche: 'orange',
  complexite_a_valider: 'orange',
}

/** Jours calendaires entre deux dates ISO (`b - a`), sans objet `Date` persistant. */
export const joursEntre = (a: DateIso, b: DateIso): number => Math.round((Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10))) - Date.UTC(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10)))) / 86_400_000)

/** « À moins d'un mois » de la séance : 30 jours, séance dépassée comprise (revue non tranchée). */
export const SEUIL_ATTENDUS_JOURS = 30

// --- Maturité du chiffrage ---

export const MATURITES_CHIFFRAGE = ['indicative', 'macro', 'fermee'] as const
export type MaturiteChiffrage = (typeof MATURITES_CHIFFRAGE)[number]
