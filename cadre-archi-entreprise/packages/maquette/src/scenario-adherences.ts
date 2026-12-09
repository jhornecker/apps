import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Ce que les seeds ne portent pas et que l'écran Adhérences montre : des applications touchées en commun (donc des adhérences à traiter), une
 * adhérence qualifiée en voisinage et une en conflit (décision d'arbitrage non tranchée), un prérequis moins prioritaire que le projet. Reste des
 * initiatives sans aucune adhérence (SSO, application mobile, licences CRM, assistant IA) : la matrice les écarte par défaut, « Tout voir » les rend.
 * Rejoué à l'initialisation par les vraies commandes du back (mêmes validations), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

export const jouerScenarioAdherences = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const commande = async (nom: string, corps: unknown): Promise<void> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_adherences: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
  }
  const touche = (id: string, cible: string): Promise<void> => commande('lierInitiative', { id, action: 'ajouter', lien: { type: 'touche', cible, nature: 'modifie' } })
  horloge.regler('2026-11-29T08:00:00.000Z')

  // Applications touchées en commun : le portail et l'entrepôt (APP-005), le bus, la facturation et l'entrepôt touchent tous trois la gestion des contrats (APP-007)
  await touche('INI-001', 'APP-005')
  await touche('INI-003', 'APP-007')
  await touche('INI-004', 'APP-007')
  await touche('INI-007', 'APP-007')

  // Une adhérence ignorée (voisinage) et une en conflit, dont la décision d'arbitrage reste à trancher
  horloge.regler('2026-11-29T09:00:00.000Z')
  await commande('qualifierAdherence', { a: 'INI-003', b: 'INI-004', qualification: 'voisinage', justification: 'Même application, mais des périmètres sans recouvrement : à suivre seulement.' })
  await commande('qualifierAdherence', { a: 'INI-004', b: 'INI-007', qualification: 'conflit', justification: 'Les deux chantiers modifient la même interface de facturation sur des périodes qui se chevauchent.' })

  // Un projet P1 qui dépend d'un prérequis P2 : conflit de priorité
  await commande('declarerDependance', { source: 'INI-001-L2', cible: 'INI-006', nature: 'livrable', criticite: 'bloquante', justification: 'Le portail lit le référentiel client unique pour identifier les distributeurs', livrableAttendu: 'API du référentiel client', aConfirmer: false })
}
