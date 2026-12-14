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
  /** Ajoute un lot et rend son identifiant (le compteur de l'initiative peut garder l'ID d'un lot supprimé). */
  const ajouterLot = async (corps: Record<string, unknown>): Promise<string> => {
    const r = await routeur.appeler('POST', '/commandes/ajouterLot', corps, architecte)
    const lots = (r?.corps as { lots?: { id: string }[] } | undefined)?.lots
    const id = lots?.at(-1)?.id
    if (r === undefined || r.statut >= 400 || id === undefined) throw new Error(`scenario_maquette_initiatives: ajouterLot ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return id
  }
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
  await commande('joindreDocument', { id: 'INI-001', nom: 'schema-c1-INI-001.source.md', contenuBase64: base64(`# ${sourceC1.titre}\n\nSource du schéma C1 (régénérable) :\n\n\`\`\`json\n${JSON.stringify(sourceC1, null, 2)}\n\`\`\`\n`) })
  // Schéma C2 de la même initiative (même principe), pour l'éditeur de schéma : boîtes de chaque type, flux étiquetés.
  const sourceC2 = {
    niveau: 'c2', titre: 'C2 · Portail self-service distributeurs', origine: 'manuel', genereLe: '2026-11-09',
    elements: [
      { cle: 'distributeur', nom: 'Distributeur', type: 'personne', description: 'Passe ses commandes', application: null },
      { cle: 'portail_web', nom: 'Portail web', type: 'application', description: 'Interface distributeurs', application: 'APP-002' },
      { cle: 'api_commandes', nom: 'API Commandes', type: 'composant', description: 'Règles de commande', application: null },
      { cle: 'base_portail', nom: 'Base portail', type: 'base', description: 'PostgreSQL', application: null },
      { cle: 'erp', nom: 'ERP commandes', type: 'externe', description: 'Facturation, stocks', application: 'APP-001' },
      { cle: 'referentiel_client', nom: 'Référentiel client', type: 'externe', description: 'Fiches distributeurs', application: 'APP-003' },
    ],
    relations: [
      { de: 'distributeur', vers: 'portail_web', libelle: 'Commande', technologie: 'HTTPS' },
      { de: 'portail_web', vers: 'api_commandes', libelle: 'Appelle', technologie: 'REST / JSON' },
      { de: 'api_commandes', vers: 'base_portail', libelle: 'Lit et écrit', technologie: 'JDBC' },
      { de: 'api_commandes', vers: 'erp', libelle: 'Transmet les commandes', technologie: 'Kafka' },
      { de: 'api_commandes', vers: 'referentiel_client', libelle: 'Lit les fiches client', technologie: 'REST / JSON' },
    ],
  }
  await commande('joindreDocument', { id: 'INI-001', nom: 'schema-c2-INI-001.source.md', contenuBase64: base64(`# ${sourceC2.titre}\n\nSource du schéma C2 (régénérable) :\n\n\`\`\`json\n${JSON.stringify(sourceC2, null, 2)}\n\`\`\`\n`) })
  jour('2026-11-18')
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
  const archivage = await ajouterLot({ initiative: 'INI-004', titre: 'Archivage légal des factures', livrables: 'Coffre-fort numérique, restitution à 10 ans', dureeTrimestres: 1, demarrage: '2027-T1' })
  await dep(archivage, 'INI-004-L1', 'fin_debut', 'bloquante', 'On archive ce qui a été émis')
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
  await commande('planifierPorte', { id: 'INI-007', porte: 'a', prevue: '2026-12-17', instance: 'comite_portefeuille' })
  await commande('renseignerAttendu', { id: 'INI-007', porte: 'a', code: 'macro_chiffrage', statut: 'partiel', note: 'Fourchette en cours de rédaction' })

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
  // Entrepôt de données cloud : trois lots, porte B proposée au comité (décideur = une personne)
  await jouer('ajouterLot', { initiative: 'INI-007', titre: 'Socle et ingestion', livrables: 'Socle cloud, ingestion des sources', dureeTrimestres: 1, demarrage: null })
  await jouer('ajouterLot', { initiative: 'INI-007', titre: 'Modèle et restitution', livrables: 'Modèle de données, premiers tableaux de bord', dureeTrimestres: 2, demarrage: null })
  await jouer('ajouterLot', { initiative: 'INI-007', titre: 'Bascule des usages', livrables: 'Migration des usages, arrêt de l\'ancien entrepôt', dureeTrimestres: 2, demarrage: null })
  await jouer('planifierPorte', { id: 'INI-007', porte: 'b', prevue: '2027-01-21', instance: 'comite_dsi' })
  const proposee = await jouer('proposerPorte', { id: 'INI-007', porte: 'b', issue: null, decideur: { annuaire: 'c.bernard' } }) as { id?: string; decision?: string } | undefined
  const idDecision = proposee?.decision ?? proposee?.id
  if (idDecision?.startsWith('DEC-')) await jouer('modifierObjet', { id: idDecision, champs: { titre: 'Porte B · Lancement · Entrepôt de données cloud' } })
}
