import { ok, revueTranchee, type Decision, type Initiative, type Instance, type InstanceId, type Lien, type Objet, type Result } from '@cadre/domaine'
import { extensionsActives } from '../extensions.ts'
import { objetVisible } from '@cadre/domaine'
import { preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { parametrageValidation } from './validation.ts'
import { revueDeLaDecision, verifierSeanceRevue } from './revues-commun.ts'

// Socle de `inscrireDecision` et `replanifierPoint` (UX-E35-P2, LLD parcours-portes-serveur § 4.1 et 4.2) : séances qui reçoivent un point, rang suivant, suivi de la séance
// de la revue pour une porte. Aucune règle de revue ici : elles sont dans le domaine (`controlerSeance`).

/** Une séance reçoit un point tant qu'elle n'est ni tenue ni close. */
export const SEANCE_OUVERTE = (s: Pick<Instance, 'statut'>): boolean => s.statut === 'planifiee' || s.statut === 'ordre_du_jour_valide'

/** Une décision se place à l'ordre du jour tant qu'elle n'est pas rendue. */
export const DECISION_EN_COURS = (d: Pick<Decision, 'statut'>): boolean => d.statut === 'brouillon' || d.statut === 'soumise'

/** Séance lue, visible selon les extensions actives, ouverte (ni tenue ni close). */
export const refusSeanceFermee = (deps: DepsEcriture, s: Instance): ErreurCommande | null => {
  if (!objetVisible(s, extensionsActives(deps))) return { code: 'objet_introuvable', id: s.id }
  return SEANCE_OUVERTE(s) ? null : { code: 'etat_incompatible', id: s.id, statut: s.statut }
}

/** Rang du prochain point d'une séance : après le dernier. */
export const prochainOrdre = async (deps: DepsEcriture, seance: InstanceId): Promise<number> => {
  let max = 0
  for (const d of await deps.depot.lister('decision')) {
    if (d.type !== 'decision') continue
    const l = d.liens.find((x): x is Extract<Lien, { type: 'inscrit_a' }> => x.type === 'inscrit_a' && x.cible === seance)
    if (l !== undefined) max = Math.max(max, l.ordre ?? 0)
  }
  return max + 1
}

/** Séance sans issue où la décision est inscrite, s'il y en a une. */
export const inscriptionOuverte = (d: Pick<Decision, 'liens'>): Extract<Lien, { type: 'inscrit_a' }> | undefined =>
  d.liens.find((l): l is Extract<Lien, { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.issue === null)

/**
 * Porte : la séance doit convenir à la revue (`controlerSeance`) et la séance de la revue suit, dans la même écriture que la décision. Une revue déjà tranchée (rouverte) garde la
 * séance de son ancienne décision. Rend l'initiative à écrire (`null` : rien à écrire), ou le refus. Autre décision : `null`.
 */
export const suivreSeanceDeLaPorte = async (
  deps: DepsEcriture, decision: Decision, seance: Instance, auteur: string,
): Promise<Result<Objet | null, ErreurCommande>> => {
  const cible = await revueDeLaDecision(deps, decision)
  if (!cible.ok) return cible
  if (cible.valeur === null) return ok(null)
  const { initiative, revue } = cible.valeur
  const controle = await verifierSeanceRevue(deps, { initiative, param: await parametrageValidation(deps) }, revue, seance.id)
  if (!controle.ok) return controle
  if (revueTranchee(revue) || revue.seance === seance.id) return ok(null)
  const suivie: Initiative = { ...initiative, revues: initiative.revues.map((r) => (r.id === revue.id ? { ...r, seance: seance.id } : r)) }
  const prepare = await preparer(deps, suivie, auteur)
  return prepare.ok ? ok(prepare.valeur) : prepare
}

/** Séance qui ne convient pas à une décision autre qu'une porte (type d'instance, portefeuille) : refus `seance_ne_convient_pas`. */
export const refusSeanceNeConvientPas = (): ErreurCommande => validation('revue', 'seance_ne_convient_pas')

