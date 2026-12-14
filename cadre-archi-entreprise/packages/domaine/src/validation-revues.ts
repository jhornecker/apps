import type { DateIso } from './temps.ts'
import { compareDatesIso, indexDe } from './temps.ts'
import { trimestreDeDate } from './consolidation.ts'
import type { Initiative } from './objets/initiative.ts'
import type { CodePorte, ParametrageValidation } from './parametrage-validation.ts'
import { lotEstCouvert, lotsCouverts, porteAtteinteRevues, porteNonPassee, revueDuType, revueFranchie } from './revues-lecture.ts'
import { ALERTES_VALIDATION, type AlerteValidation, type EtatPorte } from './validation.ts'

// Lecture du cycle de validation à partir des revues d'engagement (UX-E21-R5) : porte franchie ou atteinte, état d'une porte, alertes de validation. Ces fonctions lisent
// l'initiative (`revues`), ce que `validation.ts` ne fait pas (il est lu par la fiche de l'initiative : pas de cycle d'import).

/** Ce que ces lectures voient de l'initiative : son cycle et ses revues. */
type SurValidation = Pick<Initiative, 'validation' | 'revues'>

/** La porte `a` ou `b` est franchie quand une de ses revues l'est (go, go avec réserves, validé en partie). */
export const porteFranchie = (i: Pick<Initiative, 'revues'>, porte: CodePorte): boolean => i.revues.some((r) => r.type === porte && revueFranchie(r))

/**
 * La porte B est-elle **atteinte** ? Franchie par une revue, ou « non passée » (projet lancé sans revue B : on n'invente ni alerte ni incohérence pour un projet déjà
 * lancé, B5, LLD § 2.6).
 */
export const porteBAtteinte = (i: SurValidation): boolean => porteAtteinteRevues(i, 'b')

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
  if (initiative.validation === 'suspendue' && initiative.lots.some((l) => l.statut === 'en_cours')) alertes.add('lot_en_cours_suspendue')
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

