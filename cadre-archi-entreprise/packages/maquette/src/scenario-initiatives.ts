import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Ce que les seeds ne portent pas et que les écrans Initiatives et Lots montrent : lots datés et chiffrés, dépendances entre lots et entre initiatives
 * (dont une non tenue), notes de valeur, portes et attendus, commentaires, documents, modifications datées. Rejoué à l'initialisation par les vraies
 * commandes du back (mêmes validations), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

const base64 = (texte: string): string => btoa(String.fromCharCode(...new TextEncoder().encode(texte)))

export const jouerScenarioInitiatives = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const porteur = { utilisateur: () => ({ id: 'm.martin', roles: ['porteur'] as const }) }
  const jouer = (identite: typeof architecte | typeof porteur) => async (nom: string, corps: unknown): Promise<void> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, identite)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_initiatives: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
  }
  const commande = jouer(architecte)
  const commandePorteur = jouer(porteur)
  const jour = (iso: string): void => horloge.regler(`${iso}T09:00:00.000Z`)
  const dep = (source: string, cible: string, nature: string, criticite: string, justification: string, livrableAttendu: string | null = null) =>
    commande('declarerDependance', { source, cible, nature, criticite, justification, livrableAttendu, aConfirmer: false })

  // Portail distributeurs : lots chiffrés, dépendance tenue, notes de valeur, premiers échanges
  jour('2026-11-04')
  await commande('modifierLot', { lot: 'INI-001-L1', dureeTrimestres: 1 })
  await commande('modifierLot', { lot: 'INI-001-L2', dureeTrimestres: 2, demarrage: null, livrables: 'Suivi des livraisons, factures en ligne, relances automatiques' })
  await commande('noterValeur', { id: 'INI-001', valeurMetier: 5, urgence: 4, reductionRisque: 2, effetLevier: 3, taille: 5, nature: ['croissance', 'productivite'], valeurAttendue: 'Réduction de 40 % des saisies de commandes' })
  await commandePorteur('ajouterCommentaire', { id: 'INI-001', texte: 'Les deux métiers concernés ont validé le périmètre en atelier ; reste à confirmer la date de mise en production avec la comptabilité.' })
  jour('2026-11-09')
  await commande('ajouterCommentaire', { id: 'INI-001', texte: 'À traiter avant la porte B : les flux partenaires du HLD (voir la fiche de l\'ERP, INI-002).' })
  await commande('joindreDocument', { id: 'INI-001', nom: 'Note-de-cadrage-v1-2.md', contenuBase64: base64('# Note de cadrage v1.2\n\nPortail self-service distributeurs : périmètre, utilisateurs, intégrations (document fictif de la maquette).\n') })
  // Schéma C1 conservé de l'initiative (source markdown déposée comme pièce jointe) : l'aperçu se dessine sans service de rendu, « Ouvrir en grand » aussi.
  const sourceC1 = {
    niveau: 'c1', titre: 'C1 · Portail self-service distributeurs', origine: 'manuel', genereLe: '2026-11-09',
    elements: [
      { cle: 'distributeur', nom: 'Distributeurs', type: 'personne', description: 'Passent et suivent leurs commandes', application: null },
      { cle: 'portail', nom: 'Portail self-service', type: 'systeme', description: 'Commandes, suivi des livraisons, factures', application: null },
      { cle: 'erp', nom: 'ERP commandes', type: 'externe', description: 'Référentiel des commandes et des stocks', application: null },
      { cle: 'facturation', nom: 'Facturation', type: 'externe', description: 'Émission des factures', application: null },
    ],
    relations: [
      { de: 'distributeur', vers: 'portail', libelle: 'Commande et suit', technologie: 'Web' },
      { de: 'portail', vers: 'erp', libelle: 'Lit et crée les commandes', technologie: 'API' },
      { de: 'portail', vers: 'facturation', libelle: 'Récupère les factures', technologie: 'API' },
    ],
  }
  // Les sources de schéma ne se déposent plus en pièce jointe (nom réservé, droit d'architecte) : la vraie commande `enregistrerSchema` les écrit.
  const ecrireSchema = async (niveau: 'c1' | 'c2', face: 'actuel' | 'cible', revision: number, contenu: unknown): Promise<void> => {
    const r = await routeur.appeler('PATCH', `/initiatives/INI-001/schemas/${niveau}`, { face, revision, contenu }, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_initiatives: enregistrerSchema ${niveau} ${face} -> ${JSON.stringify(r?.corps)}`)
  }
  await ecrireSchema('c1', 'actuel', 0, { elements: sourceC1.elements.map((x) => ({ ...x, technologies: '', x: null, y: null })), relations: sourceC1.relations.map((x) => ({ ...x, mode: null })) })
  // Schéma C2 de la même initiative, pour l'éditeur de schéma. Première version (sans position) écrite par la vraie commande, puis enregistrée à la main
  // par la vraie commande `enregistrerSchema` : positions, technologies et modes d'échange, puis une cible enregistrée à part (écart actuel → cible, images 1 et 4).
  const sourceC2 = {
    niveau: 'c2', titre: 'C2 · Portail self-service distributeurs', origine: 'assistant', genereLe: '2026-11-09', face: 'actuel', genese: { origine: 'assistant', le: '2026-11-09' }, revision: 1,
    elements: [
      { cle: 'distributeur', nom: 'Distributeur', type: 'personne', description: 'Passe ses commandes', application: null },
      { cle: 'portail_web', nom: 'Portail web', type: 'application', description: 'Interface distributeurs', application: 'APP-002' },
      { cle: 'api_commandes', nom: 'API Commandes', type: 'composant', description: 'Règles de commande', application: null },
      { cle: 'base_portail', nom: 'Base portail', type: 'base', description: 'PostgreSQL', application: null },
      { cle: 'erp', nom: 'ERP Lumenor', type: 'externe', description: 'Facturation, stocks', application: 'APP-003' },
      { cle: 'referentiel_client', nom: 'Référentiel client', type: 'externe', description: 'Fiches distributeurs', application: 'APP-001' },
    ],
    relations: [
      { de: 'distributeur', vers: 'portail_web', libelle: 'Commande', technologie: 'HTTPS' },
      { de: 'portail_web', vers: 'api_commandes', libelle: 'Appelle', technologie: 'REST / JSON' },
      { de: 'api_commandes', vers: 'base_portail', libelle: 'Lit et écrit', technologie: 'JDBC' },
      { de: 'api_commandes', vers: 'erp', libelle: 'Transmet les commandes', technologie: 'Kafka' },
      { de: 'api_commandes', vers: 'referentiel_client', libelle: 'Lit les fiches client', technologie: 'REST / JSON' },
    ],
  }
  await ecrireSchema('c2', 'actuel', 0, { elements: sourceC2.elements.map((x) => ({ ...x, technologies: '', x: null, y: null })), relations: sourceC2.relations.map((x) => ({ ...x, mode: null })) })
  jour('2026-11-18')
  const enregistrer = (face: 'actuel' | 'cible', revision: number, contenu: unknown): Promise<void> => ecrireSchema('c2', face, revision, contenu)
  const boite = (cle: string, nom: string, type: string, description: string, application: string | null, technologies: string, x: number, y: number) => ({ cle, nom, type, description, application, technologies, x, y })
  const flux = (de: string, vers: string, libelle: string, technologie: string, mode: string | null = null) => ({ de, vers, libelle, technologie, mode })
  const boitesActuel = [
    boite('distributeur', 'Distributeur', 'personne', 'Passe ses commandes', null, '', 40, 100),
    boite('portail_web', 'Portail web', 'application', 'Interface distributeurs', 'APP-002', '', 330, 40),
    boite('api_commandes', 'API Commandes', 'composant', 'Règles de commande', null, '', 330, 300),
    boite('base_portail', 'Base portail', 'base', 'Base du portail', null, 'PostgreSQL', 330, 520),
    boite('erp', 'ERP Lumenor', 'externe', 'Facturation, stocks', 'APP-003', '', 790, 150),
    boite('referentiel_client', 'Référentiel client', 'externe', 'Fiches distributeurs', 'APP-001', '', 790, 410),
  ]
  const fluxActuel = [
    flux('distributeur', 'portail_web', 'Commande', 'HTTPS'),
    flux('portail_web', 'api_commandes', 'Appelle', 'REST / JSON'),
    flux('api_commandes', 'base_portail', 'Lit et écrit', 'JDBC'),
    flux('api_commandes', 'erp', 'Transmet les commandes', 'Kafka', 'evenement'),
    flux('api_commandes', 'referentiel_client', 'Lit les fiches client', 'REST / JSON'),
  ]
  await enregistrer('actuel', 1, { elements: boitesActuel, relations: fluxActuel })
  // Cible : le référentiel client disparaît, un cache des commandes arrive, l'écriture en base devient une réplique
  await enregistrer('cible', 0, {
    elements: [...boitesActuel.filter((x) => x.cle !== 'referentiel_client'), boite('cache_commandes', 'Cache commandes', 'base', 'Lectures fréquentes', null, 'Redis', 330, 680)],
    relations: [...fluxActuel.filter((x) => x.libelle !== 'Lit les fiches client' && x.libelle !== 'Lit et écrit'), flux('api_commandes', 'base_portail', 'Lit et écrit (réplique)', 'JDBC', 'batch'), flux('api_commandes', 'cache_commandes', 'Met en cache', 'Redis')],
  })
  await commande('modifierObjet', { id: 'INI-001', champs: { sponsor: 'Direction commerciale et ADV' } })
  // Le sponsor est ramené à l'intitulé de la direction : l'historique garde la modification, et la direction retrouve ses trois initiatives dans le Flash.
  jour('2026-11-19')
  await commande('modifierObjet', { id: 'INI-001', champs: { sponsor: 'Direction commerciale' } })
  // Le porteur est une personne de l'annuaire (affichée par son nom, jamais par son identifiant).
  await commande('modifierObjet', { id: 'INI-001', champs: { porteur: { annuaire: 'm.martin' } } })

  // Remplacement de l'ERP : trois lots enchaînés, dont la bascule qui attend le bus d'événements (INI-003)
  jour('2026-11-05')
  await commande('ajouterLot', { initiative: 'INI-002', titre: 'Cadrage et sélection de la solution', livrables: 'Cahier des charges, grille de sélection, choix de la solution', dureeTrimestres: 2, demarrage: '2028-T1' })
  await commande('ajouterLot', { initiative: 'INI-002', titre: 'Reprise des données et interfaces', livrables: 'Référentiels repris, interfaces portail et entrepôt', dureeTrimestres: 3, demarrage: null })
  await commande('ajouterLot', { initiative: 'INI-002', titre: 'Bascule et arrêt de l\'ancien ERP', livrables: 'Bascule comptable, décommissionnement', dureeTrimestres: 1, demarrage: null })
  await dep('INI-002-L2', 'INI-002-L1', 'fin_debut', 'bloquante', 'La reprise suppose la solution choisie')
  await dep('INI-002-L3', 'INI-002-L2', 'fin_debut', 'bloquante', 'On ne bascule qu\'une fois les données reprises')
  await dep('INI-002-L2', 'INI-003-L1', 'livrable', 'bloquante', 'Les interfaces publient sur le bus d\'événements', 'Catalogue d\'événements publié')
  await commande('modifierLot', { lot: 'INI-002-L1', liens: [{ type: 'touche', cible: 'APP-001', nature: 'decommissionne' }] })
  jour('2026-11-12')
  await commande('ajouterCommentaire', { id: 'INI-002', texte: 'Arbitrage attendu avant la revue d\'architecture du 3 décembre.' })
  await commande('joindreDocument', { id: 'INI-002', nom: 'Analyse-des-options-ERP.md', contenuBase64: base64('# Analyse des options\n\nProgiciel du marché, développement spécifique, statu quo (document fictif de la maquette).\n') })
  await commande('noterValeur', { id: 'INI-002', valeurMetier: 4, urgence: 5, reductionRisque: 5, effetLevier: 4, taille: 8, nature: ['cout_evite', 'risque_reduit'], valeurAttendue: 'Fin de l\'ERP en fin de support et réduction du coût d\'exploitation' })

  // Bus d'événements et facturation électronique : durées et avancement
  jour('2026-11-06')
  await commande('modifierLot', { lot: 'INI-003-L1', dureeTrimestres: 3, demarrage: '2026-T4' })
  await commande('ajouterLot', { initiative: 'INI-003', titre: 'Raccordement des applications historiques', livrables: 'Connecteurs ERP, CRM et entrepôt', dureeTrimestres: 2, demarrage: null })
  await dep('INI-003-L2', 'INI-003-L1', 'fin_debut', 'bloquante', 'Les connecteurs utilisent la plateforme livrée')
  await commande('modifierLot', { lot: 'INI-004-L1', dureeTrimestres: 2, livrables: 'Format Factur-X en émission, transmission à la plateforme agréée' })
  await commande('modifierLot', { lot: 'INI-004-L2', dureeTrimestres: 2 })
  // Le lot d'archivage (INI-004-L4) vient des seeds : il est ajouté par la revue intermédiaire INI-004-E3 (UX-E21, § 3.1) ; le scénario ne pose que sa dépendance.
  await dep('INI-004-L4', 'INI-004-L1', 'fin_debut', 'bloquante', 'On archive ce qui a été émis')
  jour('2026-11-23')
  await commande('ajouterCommentaire', { id: 'INI-004', texte: 'Retard de la plateforme agréée : la réception des factures fournisseurs ne démarrera pas au T2 comme prévu.' })
  await commande('joindreDocument', { id: 'INI-004', nom: 'Planning-facturation-electronique.md', contenuBase64: base64('# Planning\n\nÉmission puis réception puis archivage (document fictif de la maquette).\n') })
  await commandePorteur('ajouterCommentaire', { id: 'INI-004', texte: 'Le planning de la réception est à recaler avec le fournisseur.' })

  // Entrepôt de données (en instruction) : un lot qui attend le référentiel client, trop tard : dépendance non tenue
  jour('2026-11-10')
  await commande('noterWsjf', { id: 'INI-007', wsjf: { valeurMetier: 4, urgence: 2, reductionRisque: 3, effetLevier: 5, taille: 5 } })
  await commande('ajouterLot', { initiative: 'INI-007', titre: 'Socle et alimentation depuis l\'ERP', livrables: 'Entrepôt cloud, flux de commandes et de factures', dureeTrimestres: 2, demarrage: '2027-T3' })
  await commande('ajouterLot', { initiative: 'INI-007', titre: 'Vue client à 360 degrés', livrables: 'Tableaux de bord clients', dureeTrimestres: 2, demarrage: null })
  await dep('INI-007-L1', 'INI-006', 'fin_debut', 'bloquante', 'L\'alimentation s\'appuie sur le référentiel client unique')
  await dep('INI-007-L2', 'INI-007-L1', 'fin_debut', 'souhaitable', 'La vue client lit l\'entrepôt alimenté')
  await commande('ajouterCommentaire', { id: 'INI-007', texte: 'Dépendance au référentiel client unique (INI-006) : le planning actuel ne la tient pas, à arbitrer en comité Finance.' })
  await commande('preparerRevue', { id: 'INI-007', type: 'a' })

  // Référentiel client unique et chantiers à qualifier
  jour('2026-11-13')
  await commande('ajouterLot', { initiative: 'INI-006', titre: 'Dédoublonnage et modèle de données', livrables: 'Modèle client cible, règles de dédoublonnage', dureeTrimestres: 2, demarrage: '2028-T1' })
  await commande('noterWsjf', { id: 'INI-008', wsjf: { valeurMetier: 3, urgence: 2, taille: 3 } })
  await commande('ajouterCommentaire', { id: 'INI-008', texte: 'À rattacher à un portefeuille avant la prochaine campagne.' })
  await commande('ajouterCommentaire', { id: 'INI-010', texte: 'Idée issue du support : à instruire avec la sécurité (données clients envoyées à un modèle externe).' })
  jour('2026-11-20')
  await commande('definirPriorite', { id: 'INI-006', priorite: 'p2' })
  await commande('classerInitiative', { id: 'INI-006', classement: 'transitoire', echeance: '2028' })

  jour('2026-11-29')
}

/** Joué en dernier (les identifiants de décision des autres scénarios ne bougent pas) : la décision de la porte B de INI-001 est proposée au comité (UX-E21, R1), exemple de la fiche décision « à trancher ». */
export const jouerScenarioRevueEngagement = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  horloge.regler('2026-11-20T09:00:00.000Z')
  const archi = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const jouer = async (nom: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, archi)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_revue_engagement: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  // Entrepôt de données cloud : trois lots, porte B proposée au comité (décideur désigné à la décision)
  await jouer('ajouterLot', { initiative: 'INI-007', titre: 'Socle et ingestion', livrables: 'Socle cloud, ingestion des sources', dureeTrimestres: 1, demarrage: null })
  await jouer('ajouterLot', { initiative: 'INI-007', titre: 'Modèle et restitution', livrables: 'Modèle de données, premiers tableaux de bord', dureeTrimestres: 2, demarrage: null })
  await jouer('ajouterLot', { initiative: 'INI-007', titre: 'Bascule des usages', livrables: 'Migration des usages, arrêt de l\'ancien entrepôt', dureeTrimestres: 1, demarrage: null })
  await jouer('preparerRevue', { id: 'INI-007', type: 'b' })
  const proposee = await jouer('proposerDecisionRevue', { id: 'INI-007', revue: 'INI-007-E2', issue: null, decideur: { annuaire: 'c.bernard' } }) as { id?: string } | undefined
  const idDecision = proposee?.id
  // Une seconde séance du comité d'investissement permet de replanifier la porte B (parcours porte B).
  await jouer('planifierRevue', { typeInstance: 'comite_investissement', date: '2027-02-18', dureeMin: 120, titre: 'Comité d\'investissement de février' })
  // La porte B est planifiée au comité d'investissement du 21 janvier 2027 : la décision y est inscrite (blocs de la séance, parcours porte B).
  await jouer('modifierRevue', { id: 'INI-007', revue: 'INI-007-E2', seance: 'INS-04' })
  if (idDecision?.startsWith('DEC-')) await jouer('modifierObjet', { id: idDecision, champs: { titre: 'Porte B · Lancement · Entrepôt de données cloud' } })
  if (idDecision === 'DEC-037') {
    await jouer('definirOptionsDecision', { decision: idDecision, options: [
      { id: 'O1', titre: 'Lancer les trois lots', resume: 'Toute la demande du projet, validée d\'un bloc.', recommandee: false },
      { titre: 'Lancer le socle et l\'ingestion, décaler la suite', resume: 'Premier lot seul, le reste après la revue du premier trimestre.', demande: { perimetre: { portee: 'lots', lots: ['INI-007-L1'] }, ecart: { montant: 180000, dureeTrimestres: 1 } } },
    ] })
    await jouer('definirDocumentDecision', { decision: idDecision, document: { nature: 'lien', url: 'https://documents.exemple.fr/entrepot-donnees/dossier-de-decision.pdf', libelle: 'Dossier de décision de l\'entrepôt de données (fictif)' } })
  }
  // Porte A d'INI-001 (DEC-014, tranchée « go » le 15 septembre) rouverte à la demande, puis la nouvelle décision rendue (UX-E35-P6) : « Rouvrir sur demande » et la ligne des réouvertures passées
  // se jouent sur les vraies commandes ; l'ancienne décision passe « remplacée ». Le décideur désigné (c.bernard) rend.
  const decideur = { utilisateur: () => ({ id: 'c.bernard', roles: ['decideur'] as const }) }
  const rouverte = await jouer('rouvrirPorte', { decision: 'DEC-014', motif: 'Le périmètre de l\'opportunité a été revu avec le métier : nouvelle demande au comité.' }) as { id?: string } | undefined
  if (rouverte?.id !== undefined) {
    await jouer('definirOptionsDecision', { decision: rouverte.id, options: [{ titre: 'Confirmer l\'opportunité', resume: 'Opportunité confirmée avec le périmètre revu.', recommandee: true }, { titre: 'Ajourner', resume: 'Reporter la décision à la prochaine séance.', demande: { perimetre: { portee: 'initiative' }, ecart: { montant: null, dureeTrimestres: null } } }] })
    await jouer('soumettreDecision', { id: rouverte.id })
    const rendue = await routeur.appeler('POST', '/commandes/rendreDecisionRevue', { decision: rouverte.id, optionRetenue: 'O1', choix: 'valide', motif: 'Périmètre confirmé' }, decideur)
    if (rendue === undefined || rendue.statut >= 400) throw new Error(`scenario_maquette_revue_engagement: rendreDecisionRevue -> ${JSON.stringify(rendue?.corps)}`)
  }
  // Deux autres portes reliées à une revue d'engagement (même chemin que ci-dessus), pour voir l'écran dossier dans d'autres états : porte B d'INI-001 proposée au décideur
  // (à trancher), porte A d'INI-006 en brouillon. Les portes rendues (DEC-014, DEC-015, DEC-016) sont déjà reliées à leur revue. Aucune règle serveur n'est touchée.
  const porteBProposee = await jouer('proposerDecisionRevue', { id: 'INI-001', revue: 'INI-001-E2', issue: null, decideur: { annuaire: 'a.durand' } }) as { id?: string } | undefined
  if (porteBProposee?.id !== undefined) {
    await jouer('soumettreDecision', { id: porteBProposee.id })
  }
  await jouer('preparerRevue', { id: 'INI-006', type: 'a' })
  await jouer('proposerDecisionRevue', { id: 'INI-006', revue: 'INI-006-E1', issue: null, decideur: { annuaire: 'c.bernard' } })
}

/** Joué tout à la fin (aucun identifiant de décision des autres scénarios ne bouge) : demandes budgétaires au comité d'investissement (UX-E39), sur les vraies commandes. */
export const jouerScenarioDemandesBudgetaires = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  horloge.regler('2026-12-02T09:00:00.000Z')
  const archi = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const jouer = async (nom: string, corps: unknown): Promise<{ id?: string } | undefined> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, archi)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_demandes_budgetaires: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps as { id?: string } | undefined
  }
  const premiere = await jouer('demanderBudget', { id: 'INI-004', sens: 'hausse', capex: 420000, opex: 80000, justification: 'Le build de la facturation électronique démarre plus tôt que prévu' })
  const seconde = await jouer('demanderBudget', { id: 'INI-006', sens: 'hausse', capex: 250000, opex: 0, justification: 'Reprise de données clients plus lourde que prévu' })
  await jouer('demanderBudget', { id: 'INI-001', sens: 'hausse', capex: 310000, opex: 60000, justification: 'Ouverture du portail à de nouveaux distributeurs' })
  if (premiere?.id !== undefined) await jouer('inscrireDecision', { revue: 'INS-04', decision: premiere.id, dureeMin: 20 })
  if (seconde?.id !== undefined) await jouer('inscrireDecision', { revue: 'INS-04', decision: seconde.id, dureeMin: 20 })
}
