import { CREATIONS, type ActionConfig } from '~/utils/actions'
import { NIVEAUX, NIVEAU_PARENT, type NiveauCapacite } from '~/utils/capacites'

/**
 * Ajouter une capacité « sous » une autre : un seul endroit donne le niveau enfant et construit le formulaire de création
 * prérempli (niveau enfant + parent). Réutilisé par la fiche d'une capacité et par la carte des capacités.
 */
/** Capacité sous laquelle on ajoute : ce que la fiche et la carte savent déjà d'elle. */
export type ParentCapacite = { id: string; titre: string; niveau: NiveauCapacite }

/** Niveau lu dans une donnée d'API (inconnu) ; `undefined` s'il n'est pas un niveau de la carte POS. */
export const niveauCapacite = (valeur: unknown): NiveauCapacite | undefined => NIVEAUX.find((n) => n === valeur)

/** Niveau des enfants directs (zone → quartier → îlot → capacité métier) ; `null` pour une capacité métier, qui n'en a pas. */
export const niveauEnfant = (niveau: NiveauCapacite): NiveauCapacite | null => NIVEAUX.find((n) => NIVEAU_PARENT[n] === niveau) ?? null

/**
 * Création de capacité prérempli sous ce parent : niveau et parent sont fixés et verrouillés dans le formulaire.
 * `undefined` si le niveau n'a pas d'enfant. Le rôle n'est pas vérifié ici (voir `creationVisible`).
 */
export const actionAjoutEnfant = (parent: ParentCapacite): ActionConfig | undefined => {
  const enfant = niveauEnfant(parent.niveau)
  const base = CREATIONS['capacite']
  if (enfant === null || base === undefined) return undefined
  return {
    ...base,
    champs: base.champs.map((c) => {
      if (c.cle === 'niveau') return { ...c, defaut: enfant, verrouille: true }
      if (c.cle === 'parent') return { ...c, defaut: parent.id, libelleDefaut: parent.titre, verrouille: true }
      return c
    }),
  }
}
