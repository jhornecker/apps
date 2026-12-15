import type { ActionConfig, ChampForm } from '~/utils/actions'
import type { EntreeStatutTacheAdr } from '~/api/instances.types'
import { encoderPersonne, type PersonneApi } from '~/utils/personnes'

/** Une tâche d'instruction complémentaire d'un ADR, telle que la porte la fiche. */
export type TacheAdrApi = {
  id: string; libelle: string; responsable: PersonneApi; echeance: string; statut: string
  revue: string | null; issue: string | null; creeLe: string; creePar: string; clotureLe: string | null; cloturePar: string | null; motif: string
}
/** Une entrée de la trace d'un ADR : issue ou transition, avec son motif et sa revue (`null` : hors séance). */
export type EvenementAdrApi = { date: string; auteur: string; nature: 'issue' | 'transition'; issue: string | null; de: string; vers: string; revue: string | null; motif: string }

const champsTache = (existante?: TacheAdrApi): ChampForm[] => [
  { cle: 'tache.libelle', kind: 'texte', requis: true, ...(existante ? { defaut: existante.libelle } : {}) },
  { cle: 'tache.responsable', kind: 'personne', requis: true, ...(existante ? { defaut: encoderPersonne(existante.responsable) } : {}) },
  { cle: 'tache.echeance', kind: 'date', requis: true, ...(existante ? { defaut: existante.echeance } : {}) },
]

/** Formulaires d'une tâche (`gererTacheAdr`) : ajout hors séance, correction (tant qu'elle est à faire), abandon (motif obligatoire). */
export const configTache = (operation: 'ajouter' | 'modifier' | 'abandonner', existante?: TacheAdrApi): ActionConfig => {
  const base = { roles: ['architecte', 'decideur'] as const, champId: 'adr' }
  if (operation === 'abandonner') {
    return { ...base, cle: 'abandonner_tache', commande: 'gererTacheAdr', constantes: { operation: 'statut', id: existante?.id ?? '', statut: 'abandonnee' }, champs: [{ cle: 'motif', kind: 'long', requis: true }] }
  }
  return {
    ...base,
    cle: `${operation}_tache`,
    commande: 'gererTacheAdr',
    constantes: { operation, ...(operation === 'modifier' ? { id: existante?.id ?? '' } : {}) },
    champs: champsTache(existante),
  }
}

export const corpsStatutTache = (adr: string, id: string, statut: string): EntreeStatutTacheAdr => ({ adr, operation: 'statut', id, statut })
