import type { CouleurStatut } from '~/utils/statuts'
import type { EntreeOptionApi, EtatRevueApi, IssueRevueApi, LotRevueApi, OptionRevueApi, PerimetreRevueApi, RevueApi, SeanceRevueApi } from '~/api/revues.types'

/**
 * Affichage des revues d'engagement (UX-E21-R6) : mise en forme seulement. Aucune règle ici : gestes, volet budgétaire, phrases par code et préremplissage
 * viennent du serveur (`lireRevues`, `lireDecisionRevue`).
 */

/** Un identifiant de lot « INI-001-L2 » se lit « L2 ». */
export const codeLot = (id: string): string => /-(L\d+)$/.exec(id)?.[1] ?? id
export const codesLots = (lots: readonly LotRevueApi[]): string[] => lots.map((l) => codeLot(l.id))

/** « L1 et L2 », « L1, L2 et L3 » : la conjonction vient d'`Intl.ListFormat` de la langue courante. */
export const listeDe = (elements: readonly string[], langue: string): string => new Intl.ListFormat(langue, { style: 'long', type: 'conjunction' }).format(elements)

/** Périmètre de lots sous forme de liste (« L1 et L2 ») ; vide pour l'initiative entière. */
export const lotsDuPerimetre = (p: PerimetreRevueApi, langue: string): string => (p.portee === 'initiative' ? '' : listeDe(codesLots(p.lots), langue))

/** Couleur de la pastille d'état d'une revue (codes neutres du serveur). */
const COULEURS_ETAT: Readonly<Record<EtatRevueApi, CouleurStatut>> = {
  franchie: 'conforme', confirmee: 'conforme', reduite: 'attente', ajournee: 'attente', refusee: 'ecart', refusee_demande: 'ecart', suspendue: 'attente', arretee: 'ecart',
  prevue: 'attente', a_planifier: 'attente', non_passee: 'brouillon',
}
export const couleurEtatRevue = (etat: string): CouleurStatut => COULEURS_ETAT[etat as EtatRevueApi] ?? 'brouillon'

/** Une revue tranchée porte une issue (instantané figé) ; sinon elle est ouverte. */
export const estTranchee = (r: Pick<RevueApi, 'issue'>): boolean => r.issue !== null

/** Statut d'affichage d'une décision de revue dans le tableau Décisions (clés `validation.onglet.statut.*`). */
export const statutDecisionRevue = (r: Pick<RevueApi, 'issue' | 'decision'>): string => {
  const issue: IssueRevueApi | null = r.issue
  if (issue === null) return r.decision?.statut ?? 'brouillon'
  if (issue === 'go' || issue === 'confirme') return 'acceptee'
  if (issue === 'go_reserves' || issue === 'go_partiel' || issue === 'reduit') return 'partielle'
  if (issue === 'no_go' || issue === 'refuse') return 'refusee'
  if (issue === 'ajourne') return 'ajournee'
  return issue === 'suspendu' ? 'suspendue' : 'arretee'
}

/** Séance de revue en une ligne : type d'instance et date. */
export const cleSeance = (s: SeanceRevueApi): string => `${s.typeInstance}|${s.date}`


/** Montant saisi en k€ (« 1 100 », « 980,5 ») vers des euros ; `null` si illisible. */
export const eurosDepuisK = (saisie: string): number | null => {
  const n = Number(saisie.replaceAll(/[\s\u00a0\u202f]/g, '').replace(',', '.'))
  return saisie.trim() === '' || !Number.isFinite(n) ? null : Math.round(n * 1000)
}

/** Liste actuelle des options, renvoyée telle quelle à `definirOptionsDecision` (identifiants gardés) ; `O1`, la demande du projet, n'a pas de demande propre. */
export const entreesDesOptions = (options: readonly OptionRevueApi[]): EntreeOptionApi[] => options.map((o) => ({
  id: o.id, titre: o.titre, resume: o.resume, recommandee: o.recommandee,
  ...(o.id === 'O1' ? {} : { demande: { perimetre: o.demande.perimetre.portee === 'initiative' ? { portee: 'initiative' as const } : { portee: 'lots' as const, lots: o.demande.perimetre.lots.map((l) => l.id) }, ecart: o.demande.ecart } }),
}))
