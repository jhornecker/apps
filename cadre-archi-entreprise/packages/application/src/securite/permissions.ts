import { ROLES, type Role } from '@cadre/domaine'

const TOUS: readonly Role[] = ROLES
const ARCHITECTE: readonly Role[] = ['architecte']
const ARCHITECTE_PORTEUR: readonly Role[] = ['architecte', 'porteur']
const SAUF_LECTEUR: readonly Role[] = ['architecte', 'decideur', 'porteur']
const DECIDEUR: readonly Role[] = ['decideur']
const ARCHITECTE_DECIDEUR: readonly Role[] = ['architecte', 'decideur']

/**
 * Matrice action → rôles (spec, Navigation générale › Rôles). Une action = un use case.
 * Les commandes de la spec non encore implémentées y figurent déjà : leur use case n'aura qu'à appeler `autoriser`.
 * Hypothèses : `Reindexer` et `restaurerVersion` sont réservés à l'architecte ; un décideur décide, il ne rédige pas.
 */
export const PERMISSIONS = {
  // Lecture : tout rôle reconnu
  listerVersions: TOUS,
  // Historique par objet et de la campagne (UX-E04-F03) : lecture ouverte à tout rôle reconnu
  lireHistoriqueObjet: TOUS,
  listerHistoriqueExercice: TOUS,
  comparerVersions: TOUS,
  // Requêtes et vues de pilotage
  lireFiche: TOUS,
  listerObjets: TOUS,
  rechercher: TOUS,
  chercherReferences: TOUS,
  flash: TOUS,
  matriceGaps: TOUS,
  carteCapacites: TOUS,
  matriceTime: TOUS,
  decisionsEnAttente: TOUS,
  // Jurisprudence (L2-E06) : lecture ouverte ; la proposition de l'assistant (appel LLM) est réservée à l'architecte
  lireJurisprudence: TOUS,
  proposerDecisionsComparables: ARCHITECTE,
  // Administration
  reindexer: ARCHITECTE,
  restaurerVersion: ARCHITECTE,
  // Réversibilité (L4-E06, RG-TRV-02) : l'export complet est réservé aux administrateurs ; le projet n'a pas ce rôle, l'administration est celle de l'architecte
  exporterReferentiel: ARCHITECTE,
  // Observabilité (L5-E02) : la page de santé est réservée à l'administrateur, c'est-à-dire l'architecte (même hypothèse que l'export)
  lireSante: ARCHITECTE,
  // Licence (L6-E01) : le comptage des contributeurs est réservé à l'administrateur (l'architecte), comme l'export et la santé
  lireLicence: ARCHITECTE,
  // Commentaires et pièces jointes : lire un document est une lecture ; commenter est ouvert à tout rôle sauf lecteur
  ajouterCommentaire: SAUF_LECTEUR,
  telechargerPieceJointe: TOUS,
  // Initiatives
  renseignerValeur: ARCHITECTE_PORTEUR,
  creerInitiative: ARCHITECTE_PORTEUR,
  joindreDocument: ARCHITECTE_PORTEUR,
  repondreQualification: ARCHITECTE_PORTEUR,
  lierInitiative: ARCHITECTE,
  evaluerRegle: ARCHITECTE,
  classerInitiative: ARCHITECTE,
  changerEtapeInitiative: ARCHITECTE,
  // Portefeuilles et lots (L4-E01) : l'architecte partout, le porteur sur ses initiatives (contrôlé dans le use case) ; lecture ouverte
  rattacherInitiative: ARCHITECTE_PORTEUR,
  // Priorisation (L4-E05) : priorité et notes du WSJF comme le rattachement ; lecture ouverte ; le brouillon et sa validation sont ceux du propriétaire de portefeuille (architecte)
  definirPriorite: ARCHITECTE_PORTEUR,
  noterWsjf: ARCHITECTE_PORTEUR,
  // Valeur (UX-E08-F01) : l'onglet Valeur s'écrit comme les notes du WSJF ; l'aperçu est une lecture
  noterValeur: ARCHITECTE_PORTEUR,
  apercuValeur: TOUS,
  lirePriorisation: TOUS,
  enregistrerBrouillonPriorisation: ARCHITECTE,
  validerBrouillonPriorisation: ARCHITECTE,
  proposerClassement: ARCHITECTE,
  redigerPriorisation: ARCHITECTE,
  lirePortefeuilles: TOUS,
  creerPortefeuille: ARCHITECTE,
  alertesInitiative: TOUS,
  // Registre des décisions et instances (L4-E07) : lecture ouverte
  lireAlertesDecision: TOUS,
  lireAgenda: TOUS,
  lireExtensions: TOUS,
  // Scénarios (L4-E08) : lecture ouverte à tout rôle reconnu (brouillons compris) ; l'architecte et le porteur construisent ; l'architecte propose l'élection
  creerScenario: ARCHITECTE_PORTEUR,
  placerLot: ARCHITECTE_PORTEUR,
  retirerPlacement: ARCHITECTE_PORTEUR,
  changerStatutScenario: ARCHITECTE_PORTEUR,
  proposerElection: ARCHITECTE,
  // Compositions (L4-E08-F02) : la roadmap se lit partout ; enregistrer une composition simulée est ouvert à qui construit les scénarios
  lireRoadmap: TOUS,
  listerCompositions: TOUS,
  enregistrerComposition: ARCHITECTE_PORTEUR,
  // Clichés (L4-E08-F03) : création manuelle réservée à l'architecte ; lecture et comparaison ouvertes
  creerCliche: ARCHITECTE,
  listerCliches: TOUS,
  lireCliche: TOUS,
  comparerAvecCliche: TOUS,
  listerScenarios: TOUS,
  lireScenario: TOUS,
  // Planification (L4-E04) : lecture calculée de l'écran, ouverte à tout rôle reconnu ; les écritures passent par les commandes de scénario
  lirePlanification: TOUS,
  // Roadmap agrégée (L4-E09) : lecture calculée des vues simplifiée et dépendances, ouverte à tout rôle reconnu (rien n'est écrit)
  lireRoadmapVues: TOUS,
  // Export pptx de la roadmap (L4-E09-F04) : lecture rendue en fichier, rien n'est écrit ; ouvert à tout rôle reconnu comme la lecture
  exporterRoadmap: TOUS,
  // Capacité (L5-E01) : lecture ouverte à tout rôle reconnu ; l'architecte et le porteur (sur ses initiatives) saisissent tailles, charges et squads d'un scénario
  lireParametresCapacite: TOUS,
  lireCapacite: TOUS,
  comparerCapacite: TOUS,
  definirChargeInitiative: ARCHITECTE_PORTEUR,
  definirChargeLot: ARCHITECTE_PORTEUR,
  ajouterSquadScenario: ARCHITECTE_PORTEUR,
  retirerSquadScenario: ARCHITECTE_PORTEUR,
  // Équipes transverses (L5-E01-F06) : lecture ouverte ; l'architecte et le porteur (sur ses initiatives) surchargent les valeurs d'une initiative
  lireTransverse: TOUS,
  // Vues capacitaires (L5-E01b) : lectures calculées de la planification (une ligne par squad) et de la roadmap (courbe par portefeuille), ouvertes à tout rôle reconnu
  lireCapacitaireSquads: TOUS,
  lireCapacitaireRoadmap: TOUS,
  definirSurchargeTransverse: ARCHITECTE_PORTEUR,
  retirerSurchargeTransverse: ARCHITECTE_PORTEUR,
  // Extension Budget (UX-E04) : lecture ouverte à tout rôle reconnu ; l'architecte et le décideur posent le cadre de l'exercice et le statut budget ;
  // l'architecte et le porteur (sur ses initiatives) chiffrent, datent et surchargent les transverses (« tout le monde peut tout » pour l'instant : décision de l'epic, F01 V1-11)
  listerExercices: TOUS,
  lireExercice: TOUS,
  creerExercice: ARCHITECTE_DECIDEUR,
  definirParametresExercice: ARCHITECTE_DECIDEUR,
  definirParametresPortefeuilleExercice: ARCHITECTE_DECIDEUR,
  definirFonctionTransverse: ARCHITECTE_DECIDEUR,
  lireMontantsInitiative: TOUS,
  listerMontantsExercice: TOUS,
  definirSousEnveloppes: ARCHITECTE_PORTEUR,
  definirRunInitiative: ARCHITECTE_PORTEUR,
  definirDemarrage: ARCHITECTE_PORTEUR,
  definirTransversesInitiative: ARCHITECTE_PORTEUR,
  definirStatutBudget: ARCHITECTE_DECIDEUR,
  // Étaler, ajuster et prévisualiser (UX-E04-F06, L6) : des arbitrages, donc architecte et décideur ; l'aperçu est une lecture. Fiche d'arbitrage (F07) : lecture ouverte,
  // annotation pour tout rôle sauf lecteur (le porteur sur ses initiatives seulement, vérifié dans le use case)
  retenirInitiative: ARCHITECTE_DECIDEUR,
  definirEtalement: ARCHITECTE_DECIDEUR,
  acterAjustement: ARCHITECTE_DECIDEUR,
  previsualiserArbitrage: TOUS,
  lireFicheArbitrage: TOUS,
  definirAnnotationArbitrage: SAUF_LECTEUR,
  // Reste à faire (UX-E04-F14, V14-10) : tout rôle sauf lecteur (le porteur sur ses initiatives seulement, vérifié dans le use case) ; l'aperçu est une lecture.
  // Synthèses de campagne et atterrissage (UX-E04-F13) : lectures ouvertes.
  reviserResteAFaire: SAUF_LECTEUR,
  previsualiserResteAFaire: TOUS,
  listerSynthesesCampagnes: TOUS,
  lireSyntheseCampagne: TOUS,
  previsualiserCloture: TOUS,
  previsualiserOuvertureCampagne: TOUS,
  // Cadre commun et grille d'arbitrage de la campagne (UX-E04-F05, F08) : lectures ouvertes ; l'architecte et le porteur (sur ses initiatives) arbitrent en lot
  lireGrilleCampagne: TOUS,
  // Vue Coût × valeur de l'étape Arbitrer (UX-E08-F04, CV-9) : lecture ouverte, comme la grille
  lireCoutValeurCampagne: TOUS,
  arbitrerInitiatives: ARCHITECTE_PORTEUR,
  // Roadmap de campagne (UX-E04-F09) : trois lectures ouvertes ; le lissage touche plusieurs portefeuilles, donc l'architecte seul le propose et l'applique (A9-6).
  // Passage d'exercice (UX-E04-F10) : l'aperçu est ouvert ; ouvrir l'exercice suivant (clôture de l'exercice courant) est réservé à l'architecte (A10-3)
  lireRoadmapCampagne: TOUS,
  lireRoadmapBudget: TOUS,
  lireRoadmapCapacitaire: TOUS,
  proposerLissageCampagne: ARCHITECTE,
  appliquerLissageCampagne: ARCHITECTE,
  previsualiserPassageExercice: TOUS,
  ouvrirExerciceSuivant: ARCHITECTE,
  // Snapshots de la campagne (UX-E04-F04) : lecture ouverte ; prendre et acter pour tout rôle sauf lecteur (décision du porteur : pas de droits fins). Restauration retirée (RV33)
  prendreSnapshot: SAUF_LECTEUR,
  acterSnapshot: SAUF_LECTEUR,
  listerSnapshots: TOUS,
  comparerSnapshot: TOUS,
  previsualiserActe: TOUS,
  listerArbitragesBudgetaires: TOUS,
  // Campagnes de l'exercice (UX-E04-F11) et retenue par campagne (UX-E04-F12) : lecture ouverte ; les gestes sont à l'architecte et au décideur
  listerCampagnes: TOUS,
  listerRepriseEngagees: TOUS,
  ouvrirCampagne: ARCHITECTE_DECIDEUR,
  ajouterPortefeuilleACampagne: ARCHITECTE_DECIDEUR,
  annulerOuvertureCampagne: ARCHITECTE_DECIDEUR,
  rouvrirCampagne: ARCHITECTE_DECIDEUR,
  cloturerCampagne: ARCHITECTE_DECIDEUR,
  cloturerExercice: ARCHITECTE_DECIDEUR,
  retenirDansCampagne: ARCHITECTE_DECIDEUR,
  retirerDeCampagne: ARCHITECTE_DECIDEUR,
  reprendreEngagees: ARCHITECTE_DECIDEUR,
  // Export et import xlsx de la campagne budgétaire (L5-E01-F05) : l'export est une lecture ; l'import (aperçu des écarts puis application) est réservé à l'architecte
  exporterCapacite: TOUS,
  previsualiserImportCapacite: ARCHITECTE,
  appliquerImportCapacite: ARCHITECTE,
  // Lissage (L5-E01-F04) : lecture ouverte ; produire un scénario « Lissé » et préparer sa décision de planification est réservé à l'architecte
  lireLissage: TOUS,
  proposerPlacementLisse: ARCHITECTE,
  proposerDecisionLissage: ARCHITECTE,
  ajouterLot: ARCHITECTE_PORTEUR,
  modifierLot: ARCHITECTE_PORTEUR,
  changerStatutLot: ARCHITECTE_PORTEUR,
  supprimerLot: ARCHITECTE_PORTEUR,
  listerLots: TOUS,
  lireLotsInitiative: TOUS,
  // Dépendances (L4-E02) : lecture ouverte ; l'architecte et le porteur (sur ses initiatives) déclarent, retirent et proposent une dérogation ; le décideur l'accepte (`deciderAdr`)
  declarerDependance: ARCHITECTE_PORTEUR,
  retirerDependance: ARCHITECTE_PORTEUR,
  proposerDerogationDependance: ARCHITECTE_PORTEUR,
  lireDependancesInitiative: TOUS,
  lireDependancesNonTenues: TOUS,
  // Adhérences (L4-E03) : lecture ouverte ; l'architecte et le porteur d'une des deux initiatives qualifient et demandent la proposition de l'assistant
  lireAdherences: TOUS,
  lireParametrageAdherences: TOUS,
  lireMatriceAdherences: TOUS,
  qualifierAdherence: ARCHITECTE_PORTEUR,
  // Abandon d'une initiative en doublon et réactivation (UX-E01-F06) : l'architecte seulement
  abandonnerInitiative: ARCHITECTE,
  reactiverInitiative: ARCHITECTE,
  proposerQualificationAdherence: ARCHITECTE_PORTEUR,
  // Note d'arbitrage pptx (faits calculés, sans IA) : l'architecte la prépare pour la revue
  genererNoteArbitrage: ARCHITECTE,
  // Validation (L4-E10) : lecture ouverte ; l'architecte et le porteur (sur ses initiatives) renseignent, demandent un avis et valident la complexité ; l'architecte propose une porte
  lireValidation: TOUS,
  planifierPorte: ARCHITECTE_PORTEUR,
  renseignerAttendu: ARCHITECTE_PORTEUR,
  proposerComplexite: ARCHITECTE_PORTEUR,
  validerComplexite: ARCHITECTE_PORTEUR,
  demanderAvisArchitecture: ARCHITECTE_PORTEUR,
  proposerPorte: ARCHITECTE,
  marquerInitiativeLivree: ARCHITECTE,
  // Dossier de porte (L4-E10-F03) : pptx rédigé par l'assistant en brouillon ; l'architecte et le porteur (sur ses initiatives)
  preparerDossierPorte: ARCHITECTE_PORTEUR,
  // ADR
  redigerBrouillonDecision: ARCHITECTE,
  soumettreDecision: ARCHITECTE,
  inscrireAdrARevue: ARCHITECTE,
  desinscrireAdr: ARCHITECTE,
  deciderAdr: DECIDEUR,
  // Gestes de l'écran de décision (UX-E08-F02, RG-VPB-06) : lecture ouverte, le geste dit le rôle
  lireGestesDecision: TOUS,
  remplacerAdr: ARCHITECTE,
  proposerArbitrage: ARCHITECTE,
  // Sorties pptx (sans IA)
  genererSlideDecision: ARCHITECTE,
  genererPackRevue: ARCHITECTE,
  // Schémas C1 et C2 (L2-E04) : l'assistant propose la structure, l'architecte génère et régénère ; la lecture est ouverte
  genererSchema: ARCHITECTE,
  regenererSchema: ARCHITECTE,
  lireSchema: TOUS,
  // Dossier d'architecture complet (L2-E04-F02) : photographie versionnée, narration par l'assistant
  genererDossier: ARCHITECTE,
  // IA embarquée : propose, ne décide pas
  qualifierDepuisEdb: ARCHITECTE_PORTEUR,
  genererBrouillonAdr: ARCHITECTE,
  // Référentiel
  creerRegle: ARCHITECTE,
  modifierRegle: ARCHITECTE,
  creerGap: ARCHITECTE,
  creerEnjeu: ARCHITECTE,
  creerCapacite: ARCHITECTE,
  // Capacités orphelines (ADR projet) : suppression sans cascade, rattachement d'une orpheline
  supprimerCapacite: ARCHITECTE,
  rattacherCapacite: ARCHITECTE,
  mettreAJourApplication: ARCHITECTE,
  creerApplication: ARCHITECTE,
  // Notation des applications (UX-E10-L1) : lecture ouverte, saisie et seuils réservés à l'architecte
  lireNotationApplication: TOUS,
  renseignerCriteres: ARCHITECTE,
  retenirNotes: ARCHITECTE,
  // Onglet Notation (UX-E10-L4, audit M2) : toute la saisie de l'onglet en une écriture
  noterApplication: ARCHITECTE,
  marquerNotationRevue: ARCHITECTE,
  lireSeuilsNotation: TOUS,
  modifierSeuilsNotation: ARCHITECTE,
  // Écrans de la notation (UX-E10-L4) : lecture ouverte ; l'écriture passe par les commandes ci-dessus
  lireNotationParc: TOUS,
  lireCarteTime: TOUS,
  lireOngletNotation: TOUS,
  apercuNotation: TOUS,
  lireSyntheseNotation: TOUS,
  // Référentiel des technologies et endoflife.date (UX-E10-L2) : lecture ouverte, écriture et synchronisation réservées à l'architecte
  creerTechnologie: ARCHITECTE,
  modifierTechnologie: ARCHITECTE,
  // UX-E10-F15 : rattachement à endoflife.date (architecte) ; recherche des produits ouverte à tout rôle reconnu
  rattacherTechnologie: ARCHITECTE,
  rechercherProduitsEndoflife: TOUS,
  enregistrerVersion: ARCHITECTE,
  positionnerVersion: ARCHITECTE,
  retirerVersion: ARCHITECTE,
  lireCatalogueTechnologies: TOUS,
  lireTechnologie: TOUS,
  lireCorrespondancesStack: TOUS,
  synchroniserTechnologies: ARCHITECTE,
  lireSynchronisationTechnologies: TOUS,
  // Écrans du lot UX-E10-L5 (F10, F11, seuils) : lectures ; les gestes d'écriture sont annoncés par rôle.
  lireEcranTechnologies: TOUS,
  lireOngletEvaluations: TOUS,
  lireEcranSeuils: TOUS,
  apercuSeuilsNotation: TOUS,
  // Import par gabarits : réservé à l'architecte (spec : « valider l'import »)
  obtenirGabarit: ARCHITECTE,
  importerDocuments: ARCHITECTE,
  // Import par documents (IA) : l'assistant propose, l'architecte valide ; l'arbitrage crée un ADR brouillon
  extraireDepuisDocuments: ARCHITECTE,
  arbitrerObjetImporteParAdr: ARCHITECTE,
  listerLotsImport: ARCHITECTE,
  lireLotImport: ARCHITECTE,
  corrigerObjetImporte: ARCHITECTE,
  validerObjetImporte: ARCHITECTE,
  validerObjetsImportes: ARCHITECTE,
  rejeterObjetImporte: ARCHITECTE,
  fusionnerObjetImporte: ARCHITECTE,
  // Chat assistant (L3-E01) : tout rôle reconnu converse ; les outils et les commandes de création appliquent leurs propres rôles
  lireEtatChat: TOUS,
  creerConversation: TOUS,
  listerConversations: TOUS,
  lireConversation: TOUS,
  supprimerConversation: TOUS,
  envoyerMessage: TOUS,
  consulterConnaissance: TOUS,
  // Fichiers déposés dans le chat (F02) : contribuer, pas seulement lire
  deposerFichierChat: SAUF_LECTEUR,
  // Création par conversation (F03) : le modèle propose, l'humain confirme ; les commandes de création appliquent leurs propres rôles
  confirmerProposition: ARCHITECTE_PORTEUR,
  annulerProposition: ARCHITECTE_PORTEUR,
  modifierProposition: ARCHITECTE_PORTEUR,
  // Collecte en masse par l'assistant (UX-E11-F01) : aperçu et application d'un classeur, architecte seulement
  importerCollecte: ARCHITECTE,
  // Notifications : réglages et envoi à l'architecte ; le choix personnel est ouvert à tout rôle reconnu
  envoyerAlertes: ARCHITECTE,
  lireReglagesNotifications: ARCHITECTE,
  configurerNotifications: ARCHITECTE,
  lirePreferencesNotifications: TOUS,
  definirPreferencesNotifications: TOUS,
  // Modification à la main : l'architecte partout, le porteur sur ses initiatives (contrôlé dans le use case)
  modifierObjet: ARCHITECTE_PORTEUR,
  // Listes de liens d'une fiche : mêmes rôles que la modification (le porteur, sur ses initiatives seulement)
  gererLien: ARCHITECTE_PORTEUR,
  // Changement de statut d'un clic sur la fiche (statuts directs seulement ; décisions, dérogations et séance ont leurs commandes)
  changerStatut: ARCHITECTE,
  // Tâches d'instruction complémentaire d'un ADR (hors séance comme après un report)
  gererTacheAdr: ARCHITECTE_DECIDEUR,
  // Revues
  planifierRevue: ARCHITECTE,
  proposerOrdreDuJour: ARCHITECTE,
  validerOrdreDuJour: ARCHITECTE,
  cloreRevue: ARCHITECTE,
  gererActionRevue: ARCHITECTE,
  redigerCompteRendu: ARCHITECTE,
  // Transcription des revues (L2-E05) : l'architecte importe ; l'architecte et le décideur lisent
  importerTranscription: ARCHITECTE,
  lireTranscriptionRevue: ARCHITECTE_DECIDEUR,
  lireInvitationRevue: ARCHITECTE,
  lireFournisseursTranscription: ARCHITECTE,
  // Issues et actions proposées par l'assistant : l'architecte propose et valide, le décideur applique les issues (deciderAdr)
  proposerIssuesDepuisTranscription: ARCHITECTE,
  validerPropositionsRevue: ARCHITECTE,
  appliquerIssuesRetenues: DECIDEUR,
  lirePropositionsRevue: ARCHITECTE_DECIDEUR,
  // Passages de la transcription importés en commentaires des objets de la revue (L2-E05-F03)
  importerCommentaires: ARCHITECTE,
  // Non-conformités
  ouvrirNc: ARCHITECTE,
  accepterNcParDerogation: DECIDEUR,
  rattacherNcAGap: ARCHITECTE,
  leverNc: ARCHITECTE,
  // Note d'architecture et évaluation datée (UX-E10-L3) : l'architecte écrit, tout rôle lit
  noterArchitecture: ARCHITECTE,
  evaluerFamilles: ARCHITECTE,
  lireNoteArchitecture: TOUS,
  lancerEvaluation: ARCHITECTE,
  modifierGraphe: ARCHITECTE,
  importerGrapheMarkdown: ARCHITECTE,
  trancherContradiction: ARCHITECTE,
  validerGraphe: ARCHITECTE,
  enregistrerVerdict: ARCHITECTE,
  creerNcDepuisEvaluation: ARCHITECTE,
  redigerAdrEvaluation: ARCHITECTE,
  validerEvaluation: ARCHITECTE,
  lireEvaluation: TOUS,
  listerEvaluations: TOUS,
  telechargerSchemaEvaluation: TOUS,
  // Assistant et import xlsx de la notation (UX-E10-L6) : à la demande, architecte ; l'export suit les droits de lecture
  demanderPropositionsNotation: ARCHITECTE,
  retenirPropositionsNotation: ARCHITECTE,
  ecarterPropositionNotation: ARCHITECTE,
  proposerVerdicts: ARCHITECTE,
  retenirVerdictsProposes: ARCHITECTE,
  ecarterVerdictPropose: ARCHITECTE,
  exporterNotationParc: TOUS,
  previsualiserImportNotation: ARCHITECTE,
  appliquerImportNotation: ARCHITECTE,
} as const satisfies Readonly<Record<string, readonly Role[]>>

export type Action = keyof typeof PERMISSIONS
