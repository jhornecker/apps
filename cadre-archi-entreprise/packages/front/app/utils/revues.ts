import type { ActionConfig, ChampForm } from '~/utils/actions'
import { encoderPersonne, type PersonneApi } from '~/utils/personnes'

/** Une action de suivi d'une revue, telle que la porte la fiche. */
export type ActionSuivi = { libelle: string; responsable: PersonneApi; echeance: string; statut: string }

const STATUTS = ['a_faire', 'fait', 'abandonne'] as const

/**
 * Formulaire d'ajout ou de modification d'une action de suivi (commande `gererActionRevue`). En modification, les champs
 * reprennent la valeur actuelle ; l'action est désignée par son rang dans la liste.
 */
export const configActionRevue = (operation: 'ajouter' | 'modifier', existante?: ActionSuivi, index?: number): ActionConfig => {
  const champs: ChampForm[] = [
    { cle: 'action.libelle', kind: 'texte', requis: true, ...(existante ? { defaut: existante.libelle } : {}) },
    { cle: 'action.responsable', kind: 'personne', requis: true, ...(existante ? { defaut: encoderPersonne(existante.responsable) } : {}) },
    { cle: 'action.echeance', kind: 'date', requis: true, ...(existante ? { defaut: existante.echeance } : {}) },
    { cle: 'action.statut', kind: 'choix', espace: 'statut_action', options: STATUTS, requis: true, defaut: existante?.statut ?? 'a_faire' },
  ]
  return {
    cle: `${operation}_action_revue`,
    commande: 'gererActionRevue',
    roles: ['architecte'],
    champId: 'revue',
    constantes: { operation, ...(index === undefined ? {} : { index }) },
    champs,
  }
}

export const corpsRetraitAction = (revue: string, index: number): Record<string, unknown> => ({ revue, operation: 'retirer', index })
