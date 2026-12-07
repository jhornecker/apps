import { compacterWsjf, err, fusionnerWsjf, ok, Priorite, SaisieWsjf, type IniId, type Initiative, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { contenuStable } from './empreinte.ts'

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']
type ActionPriorisation = 'definirPriorite' | 'noterWsjf' | 'noterValeur'

/** Ce qui empêche l'utilisateur de modifier la priorisation de l'initiative (hors rôle de la matrice) : rôle sur l'objet, puis statut final ; `null` sinon. */
const obstaclePriorisation = (i: Initiative, utilisateur: Utilisateur): 'role_insuffisant' | 'statut_final' | null =>
  !roleSurObjet(i, utilisateur) ? 'role_insuffisant' : FINALS.includes(i.statut) ? 'statut_final' : null

/**
 * Prédicat commun (UX-E08, audit m4) : l'utilisateur peut-il exécuter cette action de priorisation sur l'initiative ? Rôle de la matrice, rôle sur l'initiative
 * (architecte, ou porteur de ses initiatives modifiables), initiative non finale. C'est la garde de `modifierPriorisation` ; l'aperçu de la valeur l'annonce.
 */
export const peutModifierPriorisation = (i: Initiative, utilisateur: Utilisateur, action: ActionPriorisation): boolean =>
  utilisateur.roles.some((role) => PERMISSIONS[action].includes(role)) && obstaclePriorisation(i, utilisateur) === null

/** Garde commune : rôle de la matrice, rôle sur l'initiative (architecte, ou porteur de ses initiatives modifiables), initiative non finale ; le tout exclusif. */
export const modifierPriorisation = async (
  deps: DepsEcriture,
  action: ActionPriorisation,
  id: IniId,
  transformer: (i: Initiative) => Result<Initiative, ErreurCommande>,
): Promise<Result<Initiative, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const utilisateur = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    const obstacle = obstaclePriorisation(lue.valeur, utilisateur)
    if (obstacle === 'role_insuffisant') {
      deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    const final = refuserSiFinal(lue.valeur, obstacle === 'statut_final' ? FINALS : [])
    if (!final.ok) return final
    const modifiee = transformer(lue.valeur)
    if (!modifiee.ok) return modifiee
    const prepare = await preparer(deps, modifiee.valeur, utilisateur.id)
    if (!prepare.ok) return prepare
    // Sans changement réel : rien n'est écrit, pas même une version d'historique.
    if (contenuStable(prepare.valeur) === contenuStable(lue.valeur)) return ok(lue.valeur)
    // La priorité (geste de la campagne, UX-E04-F03) et l'onglet Valeur (UX-E08-F01) sont tracés ; les notes du WSJF restent sans note.
    const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id, action === 'noterWsjf' ? undefined : noteAction(action))
    return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
  })
}

export type EntreeDefinirPriorite = { id: IniId; priorite: Priorite }

/** Transformation de `definirPriorite` : une P1 classée ne change de priorité que par décision (`priorite_par_decision`). Partagée avec `arbitrerInitiatives`. */
export const appliquerPriorite = (i: Initiative, priorite: Priorite): Result<Initiative, ErreurCommande> =>
  i.priorite === 'p1' && i.rang !== null && priorite !== 'p1' ? err(validation('priorite', 'priorite_par_decision')) : ok({ ...i, priorite })

/**
 * Fixe la priorité d'une initiative (P2 et P3 : librement, RG-PRI-01). Promouvoir en P1 ne donne **aucun rang** : l'initiative devient une
 * « P1 non classée » ; dépasser le plafond n'est jamais refusé (alerte permanente). Une P1 **qui porte un rang** ne change de priorité
 * que par une décision de priorisation (`priorite_par_decision`), car son rang est décidé. Le rang n'est jamais écrit ici.
 */
export const definirPriorite =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirPriorite): Promise<Result<Initiative, ErreurCommande>> => {
    const priorite = Priorite.safeParse(entree.priorite)
    if (!priorite.success) return err(validation('priorite', 'valeur_invalide'))
    return modifierPriorisation(deps, 'definirPriorite', entree.id, (i) => appliquerPriorite(i, priorite.data))
  }

export type EntreeNoterWsjf = { id: IniId; wsjf: SaisieWsjf | null }

/**
 * Saisit les notes du WSJF (coût du retard sur 1..5, taille sur 1, 2, 3, 5, 8 ; chacune facultative). Une clé absente garde la note en
 * place (l'effet de levier, que l'écran de priorisation n'envoie pas, est conservé) ; `null` efface les quatre notes du WSJF et garde le
 * levier. Le score est calculé à la lecture, jamais saisi.
 */
export const noterWsjf =
  (deps: DepsEcriture) =>
  async (entree: EntreeNoterWsjf): Promise<Result<Initiative, ErreurCommande>> => {
    const notes = entree.wsjf === null ? { success: true as const, data: null } : SaisieWsjf.safeParse(entree.wsjf)
    if (!notes.success) return err(validation('wsjf', 'valeur_invalide'))
    const saisie: SaisieWsjf = notes.data ?? { valeurMetier: null, urgence: null, reductionRisque: null, taille: null }
    return modifierPriorisation(deps, 'noterWsjf', entree.id, (i) => ok({ ...i, wsjf: compacterWsjf(fusionnerWsjf(i.wsjf, saisie)) }))
  }
