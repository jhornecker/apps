import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'
import { designeeMaquette } from './donnees-utilisateurs.ts'

/**
 * Ce que les seeds ne portent pas et que l'écran Roadmap montre : des initiatives des quatre portefeuilles étalées de 2027 à 2028, des lots datés ou « à la
 * suite », un lot placé avant le démarrage de son initiative, des dépendances entre lots tenues (celles entre initiatives, dont certaines ne le sont pas, viennent
 * des scénarios précédents) et une initiative qui attend une date. Aucune adhérence nouvelle entre initiatives : l'écran Adhérences reste ce qu'il est. Rejoué à
 * l'initialisation par les vraies commandes du back (mêmes validations), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

/** Ce que le scénario Équipes retrouve pour affecter ses équipes : les initiatives et les lots créés ici. */
export type ReperesRoadmap = { readonly pilotage: string; readonly indicateurs: string; readonly tableaux: string; readonly site: string; readonly cadrage: string; readonly catalogue: string; readonly nuage: string; readonly zone: string; readonly bascule: string; readonly consolidation: string; readonly fournisseurs: string }

export const jouerScenarioRoadmap = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<ReperesRoadmap> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const appeler = async (nom: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_roadmap: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  /** Crée une initiative rattachée à un portefeuille, la prioritise, la date (démarrage et durée) et rend son identifiant. */
  const initiative = async (corps: Record<string, unknown>, priorite: string, demarrage: string | null, dureeTrimestres: number | null): Promise<string> => {
    const { id } = (await appeler('creerInitiative', { ...corps, porteur: designeeMaquette(corps['porteur']) })) as { id: string }
    await appeler('definirPriorite', { id, priorite })
    if (demarrage !== null) await appeler('definirDemarrage', { id, demarrage, ...(dureeTrimestres === null ? {} : { dureeTrimestres }) })
    return id
  }
  /** Premier lot d'une initiative : celui qu'elle a déjà (« Réalisation », RG-LOT-01) est renseigné ; les suivants sont ajoutés. Rend l'identifiant du lot. */
  const renseignes = new Set<string>()
  const lot = async (corps: Record<string, unknown>): Promise<string> => {
    const initiative = String(corps['initiative'])
    if (!renseignes.has(initiative)) {
      renseignes.add(initiative)
      const champs = Object.fromEntries(Object.entries(corps).filter(([cle]) => cle !== 'initiative'))
      await appeler('modifierLot', { lot: `${initiative}-L1`, livrables: null, dureeTrimestres: 1, demarrage: null, equipe: null, ...champs })
      return `${initiative}-L1`
    }
    const { lots } = (await appeler('ajouterLot', { livrables: null, dureeTrimestres: 1, demarrage: null, equipe: null, ...corps })) as { lots: { id: string }[] }
    const id = lots.at(-1)?.id
    if (id === undefined) throw new Error(`scenario_maquette_roadmap: lot sans identifiant ${JSON.stringify(corps)}`)
    return id
  }
  const dependance = (source: string, cible: string, justification: string, livrableAttendu: string | null = null, criticite = 'bloquante'): Promise<unknown> =>
    appeler('declarerDependance', { source, cible, nature: livrableAttendu === null ? 'fin_debut' : 'livrable', criticite, justification, livrableAttendu, aConfirmer: false })
  horloge.regler('2026-11-29T09:30:00.000Z')

  // Data : la plateforme de pilotage (le portefeuille n'avait encore aucune initiative datée), ses deux lots s'enchaînent
  const pilotage = await initiative({ titre: 'Plateforme de pilotage des données', categorie: 'nouveau_produit', sponsor: 'Direction de la donnée', porteur: 'k.leroy', portefeuille: 'data', origine: 'metier', dateSouhaitee: '2027-T1' }, 'p1', '2027-T1', 3)
  const indicateurs = await lot({ initiative: pilotage, titre: 'Socle d\'indicateurs', livrables: 'Catalogue d\'indicateurs, premiers entrepôts thématiques', dureeTrimestres: 2, demarrage: '2027-T1' })
  const tableaux = await lot({ initiative: pilotage, titre: 'Tableaux de bord de direction', livrables: 'Tableaux de bord mensuels' })
  await dependance(tableaux, indicateurs, 'Les tableaux lisent le catalogue d\'indicateurs')

  // Digital : la refonte du site marchand, dont un lot est placé avant le démarrage prévu : le chantier est avancé au T4 2026 (règle du 18 décembre, plus d'alerte « avant démarrage » à saisir)
  const site = await initiative({ titre: 'Refonte du site marchand', categorie: 'evolution', sponsor: 'Direction du digital', porteur: 'm.martin', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T1' }, 'p2', '2027-T1', 2)
  const cadrage = await lot({ initiative: site, titre: 'Cadrage des parcours', livrables: 'Parcours cibles, maquettes', demarrage: '2026-T4' })
  const catalogue = await lot({ initiative: site, titre: 'Catalogue et panier', livrables: 'Nouveau catalogue, panier unifié', dureeTrimestres: 2, demarrage: '2027-T1' })

  // Socle technique : la migration vers le cloud souverain, sur 2028, deux lots enchaînés
  const nuage = await initiative({ titre: 'Migration vers le cloud souverain', categorie: 'remplacement', sponsor: 'DSI', porteur: 'k.leroy', portefeuille: 'socle', origine: 'technique', dateSouhaitee: '2028-T1' }, 'p2', '2028-T1', 4)
  const zone = await lot({ initiative: nuage, titre: 'Zone d\'accueil et sécurité', livrables: 'Zone d\'accueil, politique de sécurité', dureeTrimestres: 2, demarrage: '2028-T1' })
  const bascule = await lot({ initiative: nuage, titre: 'Migration des applications', livrables: 'Applications migrées, ancien hébergement fermé', dureeTrimestres: 2 })
  await dependance(bascule, zone, 'On migre vers une zone d\'accueil prête')

  // Finance : une consolidation comptable lointaine, peu prioritaire
  const consolidation = await initiative({ titre: 'Consolidation comptable du groupe', categorie: 'evolution', sponsor: 'Direction financière', porteur: 'l.petit', portefeuille: 'finance', origine: 'reglementaire', dateSouhaitee: '2028-T2' }, 'p3', '2028-T2', 2)
  await lot({ initiative: consolidation, titre: 'Plan de comptes unique', livrables: 'Plan de comptes du groupe', dureeTrimestres: 2, demarrage: '2028-T2' })

  // À dater : un souhait sans trimestre de démarrage
  const fournisseurs = await initiative({ titre: 'Portail fournisseurs', categorie: 'nouveau_produit', sponsor: 'Direction des achats', porteur: 'm.martin', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T4' }, 'p3', null, null)

  horloge.regler('2026-11-29T09:45:00.000Z')
  return { pilotage, indicateurs, tableaux, site, cadrage, catalogue, nuage, zone, bascule, consolidation, fournisseurs }
}
