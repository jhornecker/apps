import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Rapprochement des doublons : deux paires d'initiatives qui semblent être la même (données fictives), créées par les VRAIES commandes du back
 * (création, applications touchées, enjeu servi, chiffrage par les sous-enveloppes du budget), puis une paire d'idées liée par la vraie commande `lierIdees`.
 * Jouées après tous les autres scénarios pour ne pas décaler les identifiants existants. La proximité et les décisions sont celles du serveur.
 */
type Routeur = ReturnType<typeof creerRouteur>

export const jouerScenarioRapprochement = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const appeler = async (nom: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_rapprochement: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  const initiative = async (titre: string, sponsor: string, portefeuille: string, build: number, dateSouhaitee: string, applications: string[], enjeu: string): Promise<string> => {
    const { id } = (await appeler('creerInitiative', { titre, categorie: 'evolution', sponsor, porteur: 'm.martin', portefeuille, origine: 'metier', dateSouhaitee })) as { id: string }
    for (const cible of applications) await appeler('gererLien', { id, action: 'ajouter', lien: { type: 'touche', cible, nature: 'modifie' } })
    await appeler('gererLien', { id, action: 'ajouter', lien: { type: 'sert', cible: enjeu } })
    // Le coût passe par le budget (sous-enveloppes de l'exercice), plus par valeur.cout
    await appeler('definirSousEnveloppes', { id, exercice: 'EXE-2027', sousEnveloppes: [{ libelle: 'Réalisation', montant: build, nature: 'capex', source: 'interne' }] })
    return id
  }
  horloge.regler('2026-11-27T09:00:00.000Z')
  // Paire très proche : le même parcours de commande en ligne, sous deux noms
  await initiative('Refonte du parcours de commande en ligne', 'Direction du digital', 'digital', 420_000, '2027-T2', ['APP-002', 'APP-003'], 'ENJ-03')
  horloge.regler('2026-11-28T09:00:00.000Z')
  await initiative('Nouveau tunnel d\'achat pour les distributeurs', 'Direction du digital', 'digital', 380_000, '2027-T3', ['APP-002', 'APP-003'], 'ENJ-03')
  // Paire un peu proche : un assistant pour le support, vu depuis deux directions
  horloge.regler('2026-11-28T10:00:00.000Z')
  await initiative('Assistant de réponse aux demandes du support', 'Direction du support', 'socle', 150_000, '2027-T1', ['APP-010'], 'ENJ-04')
  horloge.regler('2026-11-28T11:00:00.000Z')
  await initiative('Base de connaissances augmentée par IA', 'Direction du digital', 'digital', 210_000, '2027-T2', ['APP-010', 'APP-003'], 'ENJ-04')
  // Paire d'idées déjà liée : IDE-007 (prévision IA des ruptures) et IDE-009 (tableau de bord des livraisons) sont à l'étude et partagent les données de livraison
  horloge.regler('2026-11-29T08:00:00.000Z')
  await appeler('lierIdees', { a: 'IDE-007', b: 'IDE-009' })
}
