import type { DecisionId, LotIniId } from './id.ts'
import type { Initiative } from './objets/initiative.ts'
import { type IssueRevue, type TypeRevue } from './parametrage-validation.ts'
import type { NatureDemande, RevueEngagement } from './revues-engagement.ts'
import type { MaturiteChiffrage } from './validation.ts'

// Lecture des revues d'une initiative (UX-E21, LLD § 2.2, 2.5 et 2.6) : `revueA`, `revueB`, lots couverts (RG-REV-28), maturité du chiffrage
// (RG-REV-29), état d'une revue et « porte non passée ». Fonctions pures (le champ `portes` de l'initiative n'existe plus).

/** Ce que ces lectures voient de l'initiative. */
export type InitiativeRevues = Pick<Initiative, 'validation' | 'revues' | 'lots'>

/** Issues qui franchissent une porte : go, go avec réserves, validé en partie. */
const FRANCHIES: readonly IssueRevue[] = ['go', 'go_reserves', 'go_partiel']
/** Issues d'une revue intermédiaire qui ajoutent son périmètre aux lots couverts. */
const COUVRANTES: readonly IssueRevue[] = ['confirme', 'reduit']

export const revueTranchee = (r: Pick<RevueEngagement, 'issue'>): boolean => r.issue !== null
/**
 * Re-tranchage (UX-E35, LLD parcours-portes-serveur § 2.4 et 4.7) : une revue tranchée se tranche de nouveau seulement par la décision qui remplace celle qui l'a tranchée
 * (`remplace` : la décision remplacée par la nouvelle). Une revue non tranchée n'est pas « re »-tranchée.
 */
export const retranchable = (r: Pick<RevueEngagement, 'issue' | 'decision'>, remplace: DecisionId | null): boolean => r.issue !== null && r.decision !== null && r.decision === remplace

export const revueFranchie = (r: Pick<RevueEngagement, 'issue'>): boolean => r.issue !== null && FRANCHIES.includes(r.issue)

/**
 * La revue du type la plus récente : la franchie en priorité (il n'y en a qu'une, RG-REV-01), sinon la non tranchée, sinon la dernière
 * ajournée ou refusée. Les revues sont rangées par ordre de création ; `null` s'il n'y en a aucune.
 */
export const revueDuType = (revues: readonly RevueEngagement[], type: TypeRevue): RevueEngagement | null => {
  const duType = revues.filter((r) => r.type === type)
  return duType.findLast(revueFranchie) ?? duType.findLast((r) => !revueTranchee(r)) ?? duType.at(-1) ?? null
}
export const revueA = (i: Pick<Initiative, 'revues'>): RevueEngagement | null => revueDuType(i.revues, 'a')
export const revueB = (i: Pick<Initiative, 'revues'>): RevueEngagement | null => revueDuType(i.revues, 'b')

/** Le projet est lancé : en réalisation, livré ou suspendu. */
export const projetLance = (i: Pick<Initiative, 'validation'>): boolean => i.validation === 'en_realisation' || i.validation === 'livree' || i.validation === 'suspendue'

/** Porte « non passée » (J4) : projet lancé sans revue du type franchie ; grisée, sans statut, sans alerte. */
export const porteNonPassee = (i: Pick<Initiative, 'validation' | 'revues'>, type: 'a' | 'b'): boolean => projetLance(i) && !i.revues.some((r) => r.type === type && revueFranchie(r))

/** Porte atteinte : franchie par une revue, ou non passée sur un projet lancé (B5 : compte comme atteinte pour `porteBAtteinte` et `statutBudgetCoherent`). */
export const porteAtteinteRevues = (i: Pick<Initiative, 'validation' | 'revues'>, type: 'a' | 'b'): boolean => i.revues.some((r) => r.type === type && revueFranchie(r)) || porteNonPassee(i, type)

// --- Lots couverts (RG-REV-28) ---

/** `tous` : la portée `initiative` (ou une porte B non passée) couvre tous les lots, présents et à venir ; sinon la liste des lots couverts. */
export type LotsCouverts = { readonly tous: boolean; readonly lots: readonly LotIniId[] }

/**
 * RG-REV-28 : union des périmètres de la revue B franchie (go, go avec réserves, validé en partie) et des revues intermédiaires confirmées ou réduites.
 * Une portée `initiative` couvre tous les lots ; une porte B non passée aussi (pas d'alerte `lot_hors_perimetre`). Une revue refusée, suspendue, arrêtée
 * ou ajournée n'ajoute rien.
 */
export const lotsCouverts = (i: Pick<Initiative, 'validation' | 'revues'>): LotsCouverts => {
  if (porteNonPassee(i, 'b')) return { tous: true, lots: [] }
  const lots = new Set<LotIniId>()
  for (const r of i.revues) {
    const couvre = (r.type === 'b' && revueFranchie(r)) || (r.type === 'intermediaire' && r.issue !== null && COUVRANTES.includes(r.issue))
    if (!couvre) continue
    if (r.perimetre.portee === 'initiative') return { tous: true, lots: [] }
    for (const l of r.perimetre.lots) lots.add(l)
  }
  return { tous: false, lots: [...lots] }
}

export const lotEstCouvert = (couverts: LotsCouverts, lot: LotIniId): boolean => couverts.tous || couverts.lots.includes(lot)

// --- Maturité du chiffrage (RG-REV-29) ---

type InitiativeMaturite = Pick<Initiative, 'validation' | 'revues' | 'lots' | 'sousEnveloppes'>

/**
 * Maturité **calculée**, jamais saisie : indicative sans coût saisi ; macro avec un coût, tant que la porte B n'est pas franchie ; ferme quand la porte B
 * est franchie (ou non passée) **pour les lots couverts** : un lot hors des lots couverts reste macro. Sans lot, la maturité de l'initiative est ferme
 * quand tous ses lots non abandonnés sont couverts (au moins un).
 */
export const maturiteChiffrageRevues = (i: InitiativeMaturite, lot?: LotIniId): MaturiteChiffrage => {
  if (!i.sousEnveloppes.some((s) => s.montant > 0)) return 'indicative'
  if (!porteAtteinteRevues(i, 'b')) return 'macro'
  const couverts = lotsCouverts(i)
  if (lot !== undefined) return lotEstCouvert(couverts, lot) ? 'fermee' : 'macro'
  if (couverts.tous) return 'fermee'
  const actifs = i.lots.filter((l) => l.statut !== 'abandonne')
  return actifs.length > 0 && actifs.every((l) => couverts.lots.includes(l.id)) ? 'fermee' : 'macro'
}

// --- État d'une revue ---

export const ETATS_REVUE_ENGAGEMENT = ['franchie', 'ajournee', 'refusee', 'confirmee', 'reduite', 'refusee_demande', 'suspendue', 'arretee', 'prevue', 'a_planifier', 'non_passee'] as const
export type EtatRevueEngagement = (typeof ETATS_REVUE_ENGAGEMENT)[number]

const ETAT_PAR_ISSUE: Readonly<Record<IssueRevue, EtatRevueEngagement>> = {
  go: 'franchie', go_reserves: 'franchie', go_partiel: 'franchie', ajourne: 'ajournee', no_go: 'refusee',
  confirme: 'confirmee', reduit: 'reduite', refuse: 'refusee_demande', suspendu: 'suspendue', arrete: 'arretee',
}

/** État d'une revue : celui de son issue ; non tranchée, « prévue » si une séance est choisie, sinon « à planifier ». */
export const etatRevueEngagement = (r: Pick<RevueEngagement, 'issue' | 'seance'>): EtatRevueEngagement => (r.issue !== null ? ETAT_PAR_ISSUE[r.issue] : r.seance !== null ? 'prevue' : 'a_planifier')

/** État d'une porte sur la frise : `non_passee` (J4), `a_preparer` quand aucune revue n'existe (rien n'est imposé, D17), sinon celui de la revue du type. */
export const etatPorteRevues = (i: Pick<Initiative, 'validation' | 'revues'>, type: 'a' | 'b'): EtatRevueEngagement | 'a_preparer' => {
  const r = revueDuType(i.revues, type)
  if (r !== null && revueFranchie(r)) return 'franchie'
  if (porteNonPassee(i, type)) return 'non_passee'
  return r === null ? 'a_preparer' : etatRevueEngagement(r)
}

/** Nature de la demande : celle choisie (D32), sinon initiale pour A et B, supplémentaire pour une revue intermédiaire. */
export const natureRevue = (r: Pick<RevueEngagement, 'nature' | 'type'>): NatureDemande => r.nature ?? (r.type === 'intermediaire' ? 'supplementaire' : 'initiale')
