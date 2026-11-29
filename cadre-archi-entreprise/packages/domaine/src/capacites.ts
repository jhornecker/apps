import type { ErreurMetier } from './erreur.ts'
import type { Capacite } from './objets/capacite.ts'

type NiveauCap = Capacite['niveau']

/** Niveau attendu du parent de chaque niveau (`null` : pas de parent). */
const NIVEAU_PARENT: Readonly<Record<NiveauCap, NiveauCap | null>> = { domaine: null, capacite: 'domaine', sous_capacite: 'capacite' }

const validation = (detail: string): ErreurMetier => ({ code: 'validation', chemin: 'parent', detail })

/**
 * Arborescence des capacités : un domaine n'a pas de parent, une capacité a un domaine pour parent, une sous-capacité
 * a une capacité pour parent ; le parent est actif. `null` si la combinaison est valide.
 */
export const erreurParent = (niveau: NiveauCap, parent: Pick<Capacite, 'id' | 'niveau' | 'statut'> | null): ErreurMetier | null => {
  const attendu = NIVEAU_PARENT[niveau]
  if (attendu === null) return parent === null ? null : validation('parent_interdit')
  if (parent === null) return validation('parent_requis')
  if (parent.niveau !== attendu) return validation('parent_niveau')
  if (parent.statut !== 'active') return { code: 'etat_incompatible', id: parent.id, statut: parent.statut }
  return null
}
