import { verifierTransitionLot, type CommandeSaisie, type Initiative, type StatutLot } from '@cadre/domaine'
import { exerciceModifiable } from '../../commandes/budget-initiative.ts'
import type { DepsEcriture } from '../../commandes/commun.ts'
import { champsModifiablesPour, roleSurObjet } from '../../commandes/modifier-objet.ts'
import { peutModifierPriorisation } from '../../commandes/priorite.ts'
import { statutsAtteignablesPour } from '../../commandes/changer-statut.ts'
import type { Utilisateur } from '../../ports/identite.ts'
import { autoriser } from '../../securite/autoriser.ts'
import type { CibleChargee } from './planifier.ts'

/**
 * Raison pour laquelle l'utilisateur ne peut pas faire ce changement (UX-E13-L1, RG-MOD-06), sans rien écrire : le rôle de la matrice
 * (refus journalisé comme tout refus), puis les mêmes prédicats que les commandes (`roleSurObjet`, `champsModifiablesPour`,
 * `peutModifierPriorisation`, `statutsAtteignablesPour`, `exerciceModifiable`). Les commandes refont le contrôle à la confirmation : c'est
 * elles qui font foi, ce prédicat ne sert qu'à ne pas proposer ce qui sera refusé.
 */
export type RaisonRefus = 'non_autorise' | 'pas_sur_cet_objet' | 'statut_final' | 'etat_incompatible' | 'exercice_clos' | 'champ_non_modifiable' | 'transition_interdite'

const FINALS: readonly string[] = ['cloturee', 'abandonnee']

const COMMANDES_BUDGET: readonly CommandeSaisie[] = ['definirSousEnveloppes', 'definirRunInitiative', 'definirStatutBudget', 'definirTransversesInitiative']

/** Obstacle des commandes valables sur tout objet ; `undefined` si la commande n'en relève pas (elle ne vaut que pour une initiative). */
const obstacleToutObjet = (utilisateur: Utilisateur, cible: CibleChargee, commande: CommandeSaisie, champ: string, vers: string | null): RaisonRefus | null | undefined => {
  const objet = cible.objet
  switch (commande) {
    case 'modifierObjet': case 'modifierRegle': case 'mettreAJourApplication': {
      if (!roleSurObjet(objet, utilisateur)) return 'pas_sur_cet_objet'
      const permis = champsModifiablesPour(objet, utilisateur)
      if (permis.length === 0) return 'statut_final'
      return permis.includes(champ) ? null : 'champ_non_modifiable'
    }
    case 'changerStatut':
      return vers !== null && statutsAtteignablesPour(objet, utilisateur).includes(vers) ? null : 'transition_interdite'
    default: return undefined
  }
}

/** Chiffrage, run, démarrage, statut budget : initiative non finale ; le porteur n'agit que sur la sienne (sauf statut budget). */
const obstacleChiffrage = async (deps: DepsEcriture, utilisateur: Utilisateur, i: Initiative, commande: CommandeSaisie): Promise<RaisonRefus | null> => {
  if (FINALS.includes(i.statut)) return 'statut_final'
  if (commande !== 'definirStatutBudget' && !roleSurObjet(i, utilisateur)) return 'pas_sur_cet_objet'
  if (COMMANDES_BUDGET.includes(commande) && !(await exerciceModifiable(deps, undefined)).ok) return 'exercice_clos'
  return null
}

/** Obstacle des commandes propres à l'initiative (priorisation, lots, budget). */
const obstacleInitiative = async (deps: DepsEcriture, utilisateur: Utilisateur, cible: CibleChargee, i: Initiative, commande: CommandeSaisie, vers: string | null): Promise<RaisonRefus | null> => {
  switch (commande) {
    case 'definirPriorite': case 'noterValeur':
      if (peutModifierPriorisation(i, utilisateur, commande)) return null
      return roleSurObjet(i, utilisateur) ? 'statut_final' : 'pas_sur_cet_objet'
    case 'modifierLot': case 'changerStatutLot': {
      if (!roleSurObjet(i, utilisateur)) return 'pas_sur_cet_objet'
      if (commande === 'changerStatutLot' && cible.lot !== null && vers !== null && !verifierTransitionLot(cible.lot, vers as StatutLot).ok) return 'transition_interdite'
      return null
    }
    default: return obstacleChiffrage(deps, utilisateur, i, commande)
  }
}

export const obstacleSaisie = async (
  deps: DepsEcriture, utilisateur: Utilisateur, cible: CibleChargee, commande: CommandeSaisie, champ: string, vers: string | null,
): Promise<RaisonRefus | null> => {
  if (!autoriser(deps, commande, cible.objet.id).ok) return 'non_autorise'
  const general = obstacleToutObjet(utilisateur, cible, commande, champ, vers)
  if (general !== undefined) return general
  if (cible.objet.type !== 'initiative') return 'etat_incompatible'
  return obstacleInitiative(deps, utilisateur, cible, cible.objet, commande, vers)
}
