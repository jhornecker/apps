import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Ce que les seeds ne portent pas et que l'écran Matrice des gaps montre : un gap visé par plus de trois initiatives (alerte de recouvrement), deux
 * gaps encore sans initiative (alerte rouge, « Aucune initiative »), dont un sans enjeu (groupe « Sans enjeu »). Les seeds donnent déjà les couvertures
 * « couvert » et « partiel », un gap résorbé sans alerte, une initiative sans gap, et les deux niveaux de lien (réduit, contribue). Rejoué à
 * l'initialisation par les vraies commandes du back (mêmes validations), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

export const jouerScenarioGaps = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const commande = async (nom: string, corps: unknown): Promise<void> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_gaps: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
  }
  const vise = (id: string, cible: string, niveau: 'reduit' | 'contribue'): Promise<void> => commande('lierInitiative', { id, action: 'ajouter', lien: { type: 'vise', cible, niveau } })
  horloge.regler('2026-11-29T08:30:00.000Z')

  // Le référentiel client unique (G-01) est visé par quatre initiatives : au-delà de trois, risque de recouvrement
  await vise('INI-003', 'G-01', 'contribue')
  await vise('INI-007', 'G-01', 'contribue')

  // Deux gaps neufs que personne ne traite encore : l'un rattaché à un enjeu, l'autre sans enjeu
  await commande('creerGap', { titre: 'Documentation d\'architecture obsolète', priorite: 'haute', etatActuel: 'Schémas datant de plus de trois ans', etatCible: 'Schémas à jour, relus chaque trimestre', enjeu: 'ENJ-01' })
  await commande('creerGap', { titre: 'Environnements de test non automatisés', priorite: 'basse', etatActuel: 'Recettes manuelles avant chaque livraison', etatCible: 'Recette automatisée sur les parcours critiques' })
}
