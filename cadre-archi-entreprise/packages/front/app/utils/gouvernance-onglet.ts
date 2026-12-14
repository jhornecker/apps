import type { EtapeParcoursApi } from '~/utils/validation'

/**
 * Affichage de l'onglet « Gouvernance » (UX-E20) : aucune règle métier ici. Les attendus, leur état « auto » et leurs indications viennent du serveur
 * (`lireRevues`, UX-E21-R6) ; il ne reste que la mise en forme du parcours.
 */

/** Porte jamais passée alors que le parcours est déjà plus loin : grisée, sans statut (décision du 13 décembre 2026). */
export const porteIgnoree = (type: 'a' | 'b', parcours: readonly EtapeParcoursApi[]): boolean => {
  const rang = parcours.findIndex((e) => e.code === `porte_${type}`)
  const courant = parcours.findIndex((e) => e.etat === 'courant')
  return rang >= 0 && courant > rang
}
