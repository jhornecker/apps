import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'
import { designeeMaquette } from './donnees-utilisateurs.ts'

/**
 * Ce que les seeds et les scénarios précédents ne portent pas et que l'écran Décisions montre : chaque type de décision (arbitrage, porte, avis
 * d'architecture, ADR) à chaque statut du cycle (brouillon, soumise, acceptée, rejetée, remplacée, dépréciée), des portefeuilles variés, une décision soumise
 * et inscrite à une séance dont l'ordre du jour est validé (avec une décision reportée et ses tâches), une décision soumise retirée de l'ordre du jour (inscrite à aucune séance). Le type « arbitrage budgétaire » n'existe qu'avec l'extension Budget, absente de la maquette. Rejoué à
 * l'initialisation par les vraies commandes du back (mêmes validations), jamais écrit à la main dans les données. Les données sont génériques.
 */
type Routeur = ReturnType<typeof creerRouteur>
type Acteur = { utilisateur: () => { id: string; roles: readonly ('architecte' | 'decideur')[] } }

export const jouerScenarioDecisions = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte: Acteur = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] }) }
  const decideur: Acteur = { utilisateur: () => ({ id: 'c.bernard', roles: ['decideur'] }) }
  const appeler = async (acteur: Acteur, nom: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, acteur)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_decisions: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  const jour = (iso: string): void => horloge.regler(`${iso}T09:00:00.000Z`)
  const brouillon = async (corps: Record<string, unknown>): Promise<string> => ((await appeler(architecte, 'redigerBrouillonDecision', { decideur: designeeMaquette('c.bernard'), ...corps })) as { id: string }).id
  /** Au moins deux options pour soumettre (UX-E36) : jeu par défaut du scénario. */
  const soumettre = async (id: string): Promise<void> => {
    await appeler(architecte, 'definirOptionsDecision', { decision: id, options: [{ titre: 'Retenir', resume: 'Retenir la proposition telle quelle.', recommandee: true }, { titre: 'Écarter', resume: 'Ne pas donner suite.' }] })
    await appeler(architecte, 'soumettreDecision', { id })
  }
  const decider = async (id: string, issue: string, motif: string, plus: Record<string, unknown> = {}): Promise<void> => void (await appeler(decideur, 'deciderAdr', { id, issue, motif, ...plus }))

  // Décisions prises hors séance, à des dates passées : acceptée, rejetée, remplacée, dépréciée
  jour('2026-09-21')
  const plafond = await brouillon({ typeDecision: 'arbitrage', portefeuille: 'data', titre: 'Arbitrer le décalage de la plateforme de pilotage', corps: 'Deux initiatives demandent la même équipe au même trimestre.' })
  await soumettre(plafond)
  jour('2026-09-28')
  await decider(plafond, 'accepte', 'Le décalage d\'un trimestre est retenu.')
  jour('2026-10-05')
  const refus = await brouillon({ typeDecision: 'arbitrage', portefeuille: 'digital', titre: 'Arbitrer l\'avance du site de réservation', corps: 'Demande d\'avancer le site d\'un trimestre sans moyens supplémentaires.' })
  await soumettre(refus)
  jour('2026-10-12')
  await decider(refus, 'refuse', 'Sans moyens supplémentaires, l\'avance n\'est pas tenable.')
  jour('2026-10-14')
  const ecartAssume = await brouillon({ typeDecision: 'arbitrage', portefeuille: 'finance', titre: 'Assumer l\'écart de calendrier de la consolidation comptable', corps: 'La consolidation démarre avant la fin du référentiel comptable.' })
  await soumettre(ecartAssume)
  jour('2026-10-19')
  await decider(ecartAssume, 'accepte', 'Écart assumé jusqu\'à la fin de l\'exercice.')
  jour('2026-10-20')
  const reportRefuse = await brouillon({ typeDecision: 'arbitrage', portefeuille: 'socle', titre: 'Arbitrer le report de la mise en conformité de la zone d\'hébergement', corps: 'Demande de reporter la mise en conformité de la zone d\'hébergement.' })
  await soumettre(reportRefuse)
  jour('2026-10-26')
  await decider(reportRefuse, 'refuse', 'La mise en conformité ne peut pas attendre.')
  jour('2026-10-27')
  const porteRefusee = await brouillon({ typeDecision: 'arbitrage', typeInstance: 'comite_dsi', portefeuille: 'data', titre: 'Arbitrer le lancement de la plateforme de pilotage', corps: 'Dossier de lancement présenté sans chiffrage du run.' })
  await soumettre(porteRefusee)
  jour('2026-11-03')
  await decider(porteRefusee, 'refuse', 'Chiffrage du run manquant : dossier à représenter.')
  jour('2026-11-04')
  const avisAccepte = await brouillon({ typeDecision: 'avis_architecture', portefeuille: 'digital', titre: 'Avis d\'architecture · site de réservation', corps: 'Avis favorable sous réserve de l\'authentification unique.' })
  await soumettre(avisAccepte)
  jour('2026-11-10')
  await decider(avisAccepte, 'accepte', 'Avis favorable, réserve notée.')
  jour('2026-11-11')
  const adrDepreciee = await brouillon({ typeDecision: 'adr', titre: 'Utiliser un format d\'échange propriétaire pour les commandes', corps: 'Format retenu en 2025 pour les échanges de commandes avec les distributeurs.' })
  await soumettre(adrDepreciee)
  jour('2026-11-13')
  await decider(adrDepreciee, 'accepte', 'Conforme à la cible de l\'époque.')
  jour('2026-11-20')
  await appeler(architecte, 'changerStatut', { id: adrDepreciee, vers: 'depreciee', motif: 'Le format ouvert adopté depuis rend celui-ci inutile.' })

  // Brouillons : un arbitrage (une porte ne se crée plus sans revue, UX-E36) et un avis qui attendent leur rédaction
  jour('2026-11-24')
  await brouillon({ typeDecision: 'arbitrage', portefeuille: 'socle', titre: 'Arbitrer l\'opportunité de la refonte du socle', corps: '' })
  await brouillon({ typeDecision: 'avis_architecture', portefeuille: 'finance', titre: 'Avis d\'architecture · consolidation comptable', corps: 'Avis à rédiger avec l\'équipe Comptabilité.' })

  // Deux décisions soumises du comité du portefeuille Socle : la première s'inscrit d'elle-même à sa séance (INS-03), puis à un rang et une durée choisis ;
  // la seconde est retirée de l'ordre du jour (soumise, mais inscrite à aucune séance) : l'architecte peut l'inscrire de nouveau depuis sa fiche
  jour('2026-11-26')
  const inscrite = await brouillon({ typeDecision: 'arbitrage', portefeuille: 'socle', titre: 'Arbitrer la charge de l\'équipe Plateforme', corps: 'La charge dépasse la capacité de l\'équipe sur deux trimestres.' })
  await soumettre(inscrite)
  await appeler(architecte, 'desinscrireAdr', { revue: 'INS-03', id: inscrite })
  await appeler(architecte, 'inscrireAdrARevue', { id: inscrite, revue: 'INS-03', ordre: 1, dureeMin: 20 })
  const retiree = await brouillon({ typeDecision: 'arbitrage', portefeuille: 'socle', titre: 'Assumer le report de la rotation des clés de l\'annuaire', corps: 'La rotation annuelle des clés est repoussée le temps de la migration.' })
  await soumettre(retiree)
  await appeler(architecte, 'desinscrireAdr', { revue: 'INS-03', id: retiree })

  // Une séance dont l'ordre du jour est validé : une décision y est reportée, avec ses tâches
  jour('2026-11-27')
  const seance = ((await appeler(architecte, 'planifierRevue', { typeInstance: 'comite_dsi', date: '2026-12-10', dureeMin: 90, titre: 'Comité DSI du 10 décembre', membres: ['a.durand', 'c.bernard', 'k.leroy', 'm.martin'].map(designeeMaquette) })) as { id: string }).id
  const reportee = await brouillon({ typeDecision: 'arbitrage', typeInstance: 'comite_dsi', portefeuille: 'finance', titre: 'Arbitrer le lancement de la consolidation comptable', corps: 'Dossier de lancement de la consolidation comptable.' })
  await soumettre(reportee)
  await appeler(architecte, 'validerOrdreDuJour', { revue: seance, sujets: [{ id: reportee, ordre: 1, dureeMin: 30 }] })
  jour('2026-11-28')
  await decider(reportee, 'reporte', 'Pièces du dossier incomplètes : report à la prochaine séance.', {
    revue: seance,
    taches: [{ libelle: 'Compléter l\'analyse des risques du dossier', responsable: designeeMaquette('k.leroy'), echeance: '2026-12-08' }],
  })
  // Deux décisions rendues début décembre, dans la fenêtre -15 j / +30 j de l'écran en colonnes (une Design Authority, une Gouvernance roadmap)
  jour('2026-12-05')
  const adrRecente = await brouillon({ typeDecision: 'adr', titre: 'Journaliser les accès aux données sensibles', corps: 'Tout accès aux données sensibles est journalisé et conservé un an.' })
  await soumettre(adrRecente)
  jour('2026-12-08')
  await decider(adrRecente, 'accepte', 'Le principe est retenu, la durée de conservation est confirmée.')
  const porteRecente = await brouillon({ typeDecision: 'arbitrage', typeInstance: 'comite_dsi', portefeuille: 'digital', titre: 'Arbitrer l\'opportunité du portail distributeur', corps: 'Dossier d\'opportunité du portail distributeur.' })
  await soumettre(porteRecente)
  jour('2026-12-11')
  await decider(porteRecente, 'accepte', 'Opportunité confirmée, passage à l\'instruction.')
  // Les options d'un ADR soumis (fiche décision unique) : trois partis pris à comparer, saisis comme le ferait l'architecte (les lignes calculées restent vides, un ADR n'a pas d'effet sur une initiative).
  jour('2026-11-20')
  await appeler(architecte, 'definirOptionsDecision', { decision: 'ADR-002', options: [
    { titre: 'Progiciel SaaS du marché', resume: 'On remplace l\'ERP par un progiciel SaaS standard.', recommandee: true, accepte: 'Un éditeur de plus à piloter, un run facturé à l\'usage.', origine: 'personne' },
    { titre: 'Évolution de l\'ERP existant', resume: 'On garde l\'ERP et on le modernise par étapes.', accepte: 'Une dette technique à reprendre en 2028.', origine: 'personne' },
    { titre: 'Développement maison', resume: 'On construit une application sur mesure par l\'équipe Socle.', accepte: 'Une équipe à constituer et un délai long.', origine: 'personne' },
  ] })
  horloge.regler('2026-11-29T10:05:00.000Z')
}
