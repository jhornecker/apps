import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Lot d'écriture à valider (UX-E14), jeu fictif : préparé par la vraie commande `preparerLot` pour l'architecte de la maquette, avec des lignes
 * prêtes et refusées. Rien n'est écrit tant que la page ne valide pas (la validation et l'application passent par les vraies routes).
 */
type Routeur = ReturnType<typeof creerRouteur>

export const jouerScenarioLots = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const identite = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  horloge.regler('2026-11-29T09:30:00.000Z')
  await routeur.appeler('POST', '/commandes/preparerLot', { operations: [
    { op: 'creer', cle: 'a1', type: 'application', champs: { titre: 'Gestion des sinistres', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute' } },
    { op: 'creer', cle: 'a2', type: 'application', champs: { titre: 'Extranet partenaires', nature: 'developpement', hebergement: 'cloud', criticite: 'moyenne' } },
    { op: 'modifier', cible: { id: 'APP-001' }, champs: { editeur: 'Sage' } },
    { op: 'creer', cle: 'a3', type: 'application', champs: { titre: 'Gestion des litiges' } },
  ] }, identite)
}
