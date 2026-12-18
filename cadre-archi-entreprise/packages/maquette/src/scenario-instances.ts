import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'
import { designeeMaquette } from './donnees-utilisateurs.ts'

/**
 * Ce que les seeds ne portent pas et que l'écran Instances montre : des séances passées (closes), la semaine du jour de la maquette (lundi 30 novembre au
 * vendredi 4 décembre), le reste de décembre, et des décisions soumises, inscrites à la prochaine séance de leur instance. Rejoué à l'initialisation par
 * les vraies commandes du back (mêmes validations, même inscription automatique), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

export const jouerScenarioInstances = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const appeler = async (nom: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_instances: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  const jour = (iso: string): void => horloge.regler(`${iso}T09:00:00.000Z`)
  /** Planifie une séance et rend son identifiant. */
  const planifier = async (corps: Record<string, unknown>): Promise<string> => {
    const seance = (await appeler('planifierRevue', { membres: ['a.durand', 'c.bernard', 'k.leroy', 'm.martin'].map(designeeMaquette), ...corps })) as { id: string }
    return seance.id
  }
  const clore = async (revue: string, compteRendu: string): Promise<void> => {
    await appeler('validerOrdreDuJour', { revue, sujets: [] })
    await appeler('cloreRevue', { revue, actions: [], compteRendu })
  }
  const soumettre = async (corps: Record<string, unknown>): Promise<void> => {
    const decision = (await appeler('redigerBrouillonDecision', { decideur: designeeMaquette('c.bernard'), ...corps })) as { id: string }
    // Une décision se soumet avec au moins deux options (UX-E36) : celles-ci sont le jeu par défaut du scénario.
    await appeler('definirOptionsDecision', { decision: decision.id, options: [{ titre: 'Retenir', resume: 'Retenir la proposition telle quelle.', recommandee: true }, { titre: 'Écarter', resume: 'Ne pas donner suite.' }] })
    await appeler('soumettreDecision', { id: decision.id })
  }

  // Séances de novembre, tenues puis closes
  jour('2026-11-02')
  const dsi = await planifier({ typeInstance: 'comite_dsi', date: '2026-11-10', dureeMin: 90, titre: 'Comité DSI de novembre' })
  const technique = await planifier({ typeInstance: 'revue_architecture', organe: 'revue_technique', date: '2026-11-12', dureeMin: 60, titre: 'Instance technique du 2026-11-12' })
  const digital = await planifier({ typeInstance: 'comite_portefeuille', portefeuille: 'digital', date: '2026-11-19', dureeMin: 60, titre: 'Comité du portefeuille Digital de novembre' })
  const architecture = await planifier({ typeInstance: 'revue_architecture', organe: 'comite_architecture', date: '2026-11-24', dureeMin: 60, titre: 'Design Authority du 2026-11-24' })
  jour('2026-11-10')
  await clore(dsi, 'Budget 2027 présenté, trajectoire de la facturation électronique validée.')
  jour('2026-11-12')
  await clore(technique, 'Revue des écarts de la plateforme d\'intégration.')
  jour('2026-11-19')
  await clore(digital, 'Périmètre du portail distributeurs confirmé.')
  jour('2026-11-24')
  await clore(architecture, 'Cadre d\'usage des API revu.')

  // Séances à venir : la semaine du jour de la maquette, le reste de décembre
  jour('2026-11-25')
  await planifier({ typeInstance: 'comite_portefeuille', portefeuille: 'finance', date: '2026-12-01', dureeMin: 60, titre: 'Comité du portefeuille Finance de décembre' })
  await planifier({ typeInstance: 'revue_architecture', organe: 'revue_technique', date: '2026-12-02', dureeMin: 60, titre: 'Instance technique du 2026-12-02' })
  await planifier({ typeInstance: 'comite_dsi', date: '2026-12-04', dureeMin: 90, titre: 'Comité DSI de décembre' })
  await planifier({ typeInstance: 'comite_portefeuille', portefeuille: 'data', date: '2026-12-08', dureeMin: 60, titre: 'Comité du portefeuille Data de décembre' })
  const designAuthority = await planifier({ typeInstance: 'revue_architecture', organe: 'comite_architecture', date: '2026-12-17', dureeMin: 60, titre: 'Design Authority du 2026-12-17' })
  await planifier({ typeInstance: 'comite_portefeuille', portefeuille: 'data', date: '2026-12-22', dureeMin: 60, titre: 'Comité du portefeuille Data de fin d\'année' })

  // Le Design Authority du 17 décembre examine deux ADR à trancher, déplacés ici depuis les séances du jeu de base
  await appeler('replanifierPoint', { decision: 'ADR-002', de: 'REV-2026-09', vers: designAuthority })
  await appeler('replanifierPoint', { decision: 'ADR-006', de: 'REV-2027-01', vers: designAuthority })

  // Décisions soumises : chacune s'inscrit d'elle-même à la prochaine séance de son instance
  jour('2026-11-26')
  await soumettre({ typeDecision: 'arbitrage', portefeuille: 'finance', titre: 'Arbitrer le plafond de projets P1 du portefeuille Finance', corps: 'Le plafond de deux projets P1 est dépassé par la facturation électronique.' })
  await soumettre({ typeDecision: 'arbitrage', portefeuille: 'finance', titre: 'Séquencer émission et réception des factures', corps: 'La réception dépend de la plateforme agréée, dont le calendrier a glissé.' })
  await soumettre({ typeDecision: 'arbitrage', portefeuille: 'data', titre: 'Assumer le démarrage de l\'entrepôt avant le référentiel client', corps: 'L\'alimentation de l\'entrepôt démarre avant le référentiel client.' })
  await soumettre({ typeDecision: 'adr', titre: 'Normaliser les identifiants d\'événements du bus', corps: 'Un format d\'identifiant commun à tous les producteurs d\'événements.' })
  await soumettre({ typeDecision: 'arbitrage', typeInstance: 'comite_dsi', titre: 'Valider la trajectoire budgétaire 2027', corps: 'Trajectoire des investissements et du run pour l\'exercice 2027.' })
}
