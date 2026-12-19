import { ROLES, type Role } from '@cadre/domaine'

/**
 * Rôles qui lisent tout le référentiel (TECH-E02-F05, étape 1). Liste écrite à la main : un rôle ajouté à `ROLES` n'hérite d'aucune lecture
 * tant qu'il n'est pas classé ici ou dans `ROLES_SANS_LECTURE_GENERALE` (un test le vérifie).
 */
export const ROLES_LECTURE_GENERALE = ['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production'] as const satisfies readonly Role[]
/** Rôles volontairement exclus des lectures générales (aucun aujourd'hui). */
export const ROLES_SANS_LECTURE_GENERALE = [] as const satisfies readonly Role[]
const TOUS: readonly Role[] = ROLES_LECTURE_GENERALE
/**
 * Idéation (UX-E17, LLD § 3.1) : ouverte à toute personne authentifiée, **même sans rôle**. Une valeur à part (reconnue par identité, `ouverteAuxAuthentifies`) :
 * `TOUS` reste la liste des lecteurs généraux, aucune autre action ne s'ouvre. Pour qui a un rôle, le contenu est celui de `TOUS` (les lecteurs de `PERMISSIONS[a].includes(role)` n'ont rien à changer).
 */
export const AUTHENTIFIES: readonly Role[] = [...ROLES]
const ARCHITECTE: readonly Role[] = ['architecte']
const ARCHITECTE_PORTEUR: readonly Role[] = ['architecte', 'porteur']
const SAUF_LECTEUR: readonly Role[] = ['architecte', 'decideur', 'porteur']
const DECIDEUR: readonly Role[] = ['decideur']
const ARCHITECTE_DECIDEUR: readonly Role[] = ['architecte', 'decideur']
const ARCHITECTE_RESP_PROD: readonly Role[] = ['architecte', 'responsable_production']
const ARCHITECTE_PORTEUR_RESP_PROD: readonly Role[] = ['architecte', 'porteur', 'responsable_production']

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
  // Chargement d'un jeu de données (LLD chargement-jeu-donnees) : remplace tout le référentiel, architecte seul (aperçu compris)
  analyserJeuDonnees: ARCHITECTE,
  chargerJeuDonnees: ARCHITECTE,
  // Observabilité (L5-E02) : la page de santé est réservée à l'administrateur, c'est-à-dire l'architecte (même hypothèse que l'export)
  lireSante: ARCHITECTE,
  // Licence (L6-E01) : le comptage des contributeurs est réservé à l'administrateur (l'architecte), comme l'export et la santé
  lireLicence: ARCHITECTE,
  // Personnes du client (UX-E15-F07) : l'annuaire se lit et s'écrit en architecte seulement ; le contrôle est dans chaque use case
  listerPersonnes: ARCHITECTE,
  // Recherche d'une personne à désigner (porteur, responsable) : tout rôle, aucun accès sans rôle ; nom et direction seulement
  rechercherPersonnes: TOUS,
  inviterPersonne: ARCHITECTE,
  changerRolePersonne: ARCHITECTE,
  retirerAccesPersonne: ARCHITECTE,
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
  // Priorité et notes du WSJF : comme le rattachement (la page Priorisation, son brouillon et son classement sont retirés par UX-E12-L4)
  definirPriorite: ARCHITECTE_PORTEUR,
  noterWsjf: ARCHITECTE_PORTEUR,
  // Valeur (UX-E08-F01) : l'onglet Valeur s'écrit comme les notes du WSJF ; l'aperçu est une lecture
  noterValeur: ARCHITECTE_PORTEUR,
  apercuValeur: TOUS,
  lirePortefeuilles: TOUS,
  creerPortefeuille: ARCHITECTE,
  modifierPortefeuille: ARCHITECTE,
  alertesInitiative: TOUS,
  // TJM interne et externe du Paramétrage (UX-E34) : lecture et valorisation ouvertes, saisie réservée à l'architecte
  lireTjm: TOUS,
  valoriserCharge: TOUS,
  definirTjmGlobal: ARCHITECTE,
  definirTjmPortefeuille: ARCHITECTE,
  definirTjmEquipe: ARCHITECTE,
  // Référentiel des équipes : l'architecte déclare (comme les portefeuilles), l'architecte et le porteur (sur ses initiatives) affectent (comme les lots) ; lecture ouverte
  lireEquipes: TOUS,
  lireEcartEquipes: TOUS,
  // Export pptx de la slide « coût par équipe » : la lecture de l'écart rendue en fichier (mêmes droits que `lireEcartEquipes`), rien n'est écrit
  exporterSlideCoutEquipes: TOUS,
  // Export pptx de la slide Budget : la lecture des synthèses rendue en fichier (mêmes droits que `listerSynthesesCampagnes`), rien n'est écrit
  exporterSlideBudget: TOUS,
  // Export pptx de la slide Gaps : la matrice des gaps rendue en fichier (mêmes droits que `matriceGaps`), rien n'est écrit
  exporterSlideGaps: TOUS,
  // Export pptx de la slide Applications : la notation du parc rendue en fichier (mêmes droits que `lireNotationParc`), rien n'est écrit
  exporterSlideApplications: TOUS,
  // Export pptx de la slide « Règles en écart » : les non-conformités en cours rendues en fichier (mêmes droits que `listerObjets`), rien n'est écrit
  exporterSlideReglesEcart: TOUS,
  // Export pptx de la carte TIME : la lecture de la carte rendue en fichier (mêmes droits que `lireCarteTime`), rien n'est écrit
  exporterSlideTime: TOUS,
  // Export pptx de la slide d'une instance : l'ordre du jour de la revue rendu en fichier (lecture ouverte du registre des instances), rien n'est écrit
  exporterSlideInstance: TOUS,
  // Export pptx de la slide Enjeux et OKR : l'arbre des enjeux rendu en fichier (mêmes droits que `lireArbreEnjeux`), rien n'est écrit
  exporterSlideEnjeux: TOUS,
  // Export pptx de la slide Équipes : le référentiel des équipes rendu en fichier (mêmes droits que `lireEquipes`), rien n'est écrit
  exporterSlideEquipes: TOUS,
  // Export pptx de la slide Capacités métier : la carte des capacités rendue en fichier (mêmes droits que `carteCapacites`), rien n'est écrit
  exporterSlideCapacites: TOUS,
  // Export pptx de la slide Lots par vague : l'ordre de construction rendu en fichier (mêmes droits que `lireOrdreConstruction`), rien n'est écrit
  exporterSlideLots: TOUS,
  // Export pptx de la slide Décisions : les décisions en attente rendues en fichier (mêmes droits que `decisionsEnAttente`), rien n'est écrit
  exporterSlideDecisions: TOUS,
  // Export pptx de la slide Roadmap mensuelle : la lecture de la Roadmap rendue en fichier (mêmes droits que `exporterRoadmap`), rien n'est écrit
  exporterSlideGantt: TOUS,
  apercuEcartEquipes: TOUS,
  apercuCoutEquipe: TOUS,
  creerEquipe: ARCHITECTE,
  modifierEquipe: ARCHITECTE,
  rattacherEquipe: ARCHITECTE,
  affecterEquipeInitiative: ARCHITECTE_PORTEUR,
  // Registre des décisions et instances (L4-E07) : lecture ouverte
  lireAlertesDecision: TOUS,
  lireAgenda: TOUS,
  lireEcheancesInstances: TOUS,
  lireExtensions: TOUS,
  // Roadmap agrégée (L4-E09) : lecture calculée des vues simplifiée et dépendances, ouverte à tout rôle reconnu (rien n'est écrit)
  lireRoadmapVues: TOUS,
  // Export pptx de la roadmap (L4-E09-F04) : lecture rendue en fichier, rien n'est écrit ; ouvert à tout rôle reconnu comme la lecture
  exporterRoadmap: TOUS,
  // Extension Budget (UX-E04) : lecture ouverte à tout rôle reconnu ; l'architecte et le décideur posent le cadre de l'exercice et le statut budget ;
  // l'architecte et le porteur (sur ses initiatives) chiffrent, datent et surchargent les transverses (« tout le monde peut tout » pour l'instant : décision de l'epic, F01 V1-11)
  listerExercices: TOUS,
  lireExercice: TOUS,
  creerExercice: ARCHITECTE_DECIDEUR,
  definirParametresExercice: ARCHITECTE_DECIDEUR,
  // UX-E34 : libère un exercice figé par la conversion (il hérite des TJM du Paramétrage), architecte seul (LLD § 7, EPIC UX-E34), plus strict que les paramètres de l'exercice.
  heriterTjmExercice: ARCHITECTE,
  definirParametresPortefeuilleExercice: ARCHITECTE_DECIDEUR,
  definirFonctionTransverse: ARCHITECTE_DECIDEUR,
  lireMontantsInitiative: TOUS,
  // UX-E33-F01 : les totaux d'une initiative calculés par le serveur (mêmes droits que ses montants) ; F02 : la synthèse budgétaire d'un portefeuille (la partie budget exige l'extension).
  lireTotauxInitiative: TOUS,
  lireSynthesePortefeuilles: TOUS,
  listerMontantsExercice: TOUS,
  definirSousEnveloppes: ARCHITECTE_PORTEUR,
  declarerDepassement: ARCHITECTE_PORTEUR,
  definirRunInitiative: ARCHITECTE_PORTEUR,
  definirDemarrage: ARCHITECTE_PORTEUR,
  // Calendrier de l'initiative (UX-E20-F06) : mêmes droits que `definirDemarrage` ; l'aperçu est une lecture de la fiche
  definirCalendrier: ARCHITECTE_PORTEUR,
  apercuCalendrier: TOUS,
  definirTransversesInitiative: ARCHITECTE_PORTEUR,
  definirStatutBudget: ARCHITECTE_DECIDEUR,
  // Étaler, ajuster et prévisualiser (UX-E04-F06, L6) : des arbitrages, donc architecte et décideur ; l'aperçu est une lecture. Fiche d'arbitrage (F07) : lecture ouverte,
  // annotation pour tout rôle sauf lecteur (le porteur sur ses initiatives seulement, vérifié dans le use case)
  retenirInitiative: ARCHITECTE_DECIDEUR,
  definirEtalement: ARCHITECTE_DECIDEUR,
  acterAjustement: ARCHITECTE_DECIDEUR,
  previsualiserArbitrage: TOUS,
  previsualiserChargeEquipes: ARCHITECTE_PORTEUR,
  redigerNoteCadrage: ARCHITECTE_PORTEUR,
  definirChargeTransverse: ARCHITECTE_PORTEUR,
  previsualiserCreation: ARCHITECTE_PORTEUR,
  lireFicheArbitrage: TOUS,
  definirAnnotationArbitrage: SAUF_LECTEUR,
  // Reste à faire (UX-E04-F14, V14-10) : tout rôle sauf lecteur (le porteur sur ses initiatives seulement, vérifié dans le use case) ; l'aperçu est une lecture.
  // Synthèses de campagne et atterrissage (UX-E04-F13) : lectures ouvertes.
  reviserResteAFaire: SAUF_LECTEUR,
  lireAtterrissageInitiative: TOUS,
  lireSuiviConsomme: TOUS,
  releverConsomme: SAUF_LECTEUR,
  modulerTrimestres: SAUF_LECTEUR,
  demanderRallonge: SAUF_LECTEUR,
  // Demandes budgétaires du comité d'investissement (UX-E39) : le porteur demande pour SON initiative (contrôlé dans le use case), l'architecte et le décideur pour toute initiative.
  demanderBudget: SAUF_LECTEUR,
  retirerDemande: SAUF_LECTEUR,
  lireDemandesSeance: TOUS,
  lireDemandesAInscrire: TOUS,
  lireDemandesInitiative: TOUS,
  apercuDemande: TOUS,
  previsualiserResteAFaire: TOUS,
  listerSynthesesCampagnes: TOUS,
  lireSyntheseExercice: TOUS,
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
  modifierCampagne: ARCHITECTE_DECIDEUR,
  annulerOuvertureCampagne: ARCHITECTE_DECIDEUR,
  rouvrirCampagne: ARCHITECTE_DECIDEUR,
  cloturerCampagne: ARCHITECTE_DECIDEUR,
  cloturerExercice: ARCHITECTE_DECIDEUR,
  retenirDansCampagne: ARCHITECTE_DECIDEUR,
  retirerDeCampagne: ARCHITECTE_DECIDEUR,
  reprendreEngagees: ARCHITECTE_DECIDEUR,
  ajouterLot: ARCHITECTE_PORTEUR,
  modifierLot: ARCHITECTE_PORTEUR,
  enregistrerLots: ARCHITECTE_PORTEUR,
  chiffrerInitiative: ARCHITECTE_PORTEUR,
  completerOpportunite: ARCHITECTE_PORTEUR,
  changerStatutLot: ARCHITECTE_PORTEUR,
  supprimerLot: ARCHITECTE_PORTEUR,
  listerLots: TOUS,
  lireLotsInitiative: TOUS,
  // Dépendances (L4-E02) : lecture ouverte ; l'architecte et le porteur (sur ses initiatives) déclarent, retirent et requalifient une dépendance (criticité, justification)
  declarerDependance: ARCHITECTE_PORTEUR,
  retirerDependance: ARCHITECTE_PORTEUR,
  lireDependancesInitiative: TOUS,
  lireDependancesNonTenues: TOUS,
  // Adhérences (L4-E03) : lecture ouverte ; l'architecte et le porteur d'une des deux initiatives qualifient et demandent la proposition de l'assistant
  lireAdherences: TOUS,
  lireParametrageAdherences: TOUS,
  lireMatriceAdherences: TOUS,
  lireOrdreConstruction: TOUS,
  qualifierAdherence: ARCHITECTE_PORTEUR,
  // Abandon d'une initiative en doublon et réactivation (UX-E01-F06) : l'architecte seulement
  abandonnerInitiative: ARCHITECTE,
  reactiverInitiative: ARCHITECTE,
  proposerQualificationAdherence: ARCHITECTE_PORTEUR,
  // Note d'arbitrage pptx (faits calculés, sans IA) : l'architecte la prépare pour la revue
  genererNoteArbitrage: ARCHITECTE,
  // Validation (L4-E10) : lecture ouverte ; l'architecte et le porteur (sur ses initiatives) renseignent, demandent un avis et valident la complexité ; l'architecte propose une porte
  lireValidation: TOUS,
  // Revues d'engagement (UX-E21-R4). Le porteur n'agit que sur ses initiatives (contrôlé dans le use case).
  preparerRevue: ARCHITECTE_PORTEUR,
  modifierRevue: ARCHITECTE_PORTEUR,
  retirerRevue: ARCHITECTE_PORTEUR,
  renseignerAttenduRevue: ARCHITECTE_PORTEUR,
  forcerAttendu: ARCHITECTE,
  demanderAvisArchitectureRevue: ARCHITECTE_PORTEUR,
  proposerDecisionRevue: ARCHITECTE,
  definirOptionsDecision: ARCHITECTE_PORTEUR,
  definirCriteresDecision: ARCHITECTE,
  rattacherDecisionRevue: ARCHITECTE_PORTEUR,
  rouvrirDecision: ARCHITECTE_DECIDEUR,
  definirDocumentDecision: ARCHITECTE_PORTEUR,
  rendreDecisionRevue: ARCHITECTE_DECIDEUR,
  // UX-E35 § 4.7 : rouvrir une porte tranchée crée seulement une décision en brouillon ; la décision en vigueur ne change qu'au rendu de la nouvelle.
  rouvrirPorte: ARCHITECTE_DECIDEUR,
  lireRevues: TOUS,
  lirePreparationPorte: TOUS,
  lireProchaineEtape: TOUS,
  lireDecisionRevue: TOUS,
  proposerComplexite: ARCHITECTE_PORTEUR,
  validerComplexite: ARCHITECTE_PORTEUR,
  marquerInitiativeLivree: ARCHITECTE,
  // Dossier d'une revue d'engagement (UX-E21-R5) : pptx d'une porte A, deck de la porte B ou dossier d'une revue intermédiaire ; l'architecte et le porteur (sur ses initiatives)
  preparerDossierRevue: ARCHITECTE_PORTEUR,
  // ADR
  redigerBrouillonDecision: ARCHITECTE,
  soumettreDecision: ARCHITECTE_PORTEUR,
  inscrireAdrARevue: ARCHITECTE,
  desinscrireAdr: ARCHITECTE,
  desinscrireDecision: ARCHITECTE,
  reporterPoint: ARCHITECTE,
  deciderAdr: DECIDEUR,
  // UX-E29 : le décideur rend ; l'animateur de la séance (architecte) rend au nom du décideur, en séance seulement (contrôlé dans le use case).
  rendreDecision: ARCHITECTE_DECIDEUR,
  comprendreOptionDecision: ARCHITECTE_DECIDEUR,
  proposerOptionsDecision: ARCHITECTE_DECIDEUR,
  proposerSuitesDecision: ARCHITECTE_DECIDEUR,
  lireActionDecision: ARCHITECTE_DECIDEUR,
  demarrerSeance: ARCHITECTE,
  reglerPointSeance: ARCHITECTE,
  // UX-E35 : inscrire une décision à une séance et replanifier un point (comme `validerOrdreDuJour` : architecte).
  inscrireDecision: ARCHITECTE,
  replanifierPoint: ARCHITECTE,
  // UX-E35 : dossier présenté d'une décision, déposé par l'architecte ou le porteur (décision de revue de SON initiative, contrôlé dans le use case) ; téléchargé par qui lit la décision.
  deposerDossierPresente: ARCHITECTE_PORTEUR,
  telechargerDossierPresente: TOUS,
  // UX-E35 : l'assistant propose des scénarios (rien n'est écrit) ; porteur sur SON initiative, contrôlé dans le use case.
  proposerScenariosDossier: ARCHITECTE_PORTEUR,
  proposerNoteCadrage: ARCHITECTE_PORTEUR,
  // Gestes de l'écran de décision (UX-E08-F02, RG-VPB-06) : lecture ouverte, le geste dit le rôle
  lireGestesDecision: TOUS,
  lireGesteDecision: TOUS,
  lireSeanceGeste: TOUS,
  remplacerAdr: ARCHITECTE,
  proposerArbitrage: ARCHITECTE,
  // Sorties pptx (sans IA)
  genererSlideDecision: ARCHITECTE,
  exporterSlideDecision: TOUS,
  genererPackRevue: ARCHITECTE,
  // Schémas C1 et C2 (L2-E04) : l'assistant propose la structure, l'architecte génère et régénère ; la lecture est ouverte
  genererSchema: ARCHITECTE,
  regenererSchema: ARCHITECTE,
  // Éditeur de graphe C1/C2 (UX-E22) : enregistrer la face actuelle ou cible, retirer la cible
  enregistrerSchema: ARCHITECTE,
  retirerCibleSchema: ARCHITECTE,
  // Mise en page par l'IA : propose des positions, n'écrit rien
  proposerMiseEnPageSchema: ARCHITECTE,
  reconstruireSchemaDepuisFichier: ARCHITECTE,
  lireSchema: TOUS,
  // Dossier d'architecture complet (L2-E04-F02) : photographie versionnée, narration par l'assistant
  genererDossier: ARCHITECTE,
  // IA embarquée : propose, ne décide pas
  qualifierDepuisEdb: ARCHITECTE_PORTEUR,
  proposerQualification: ARCHITECTE_PORTEUR,
  genererBrouillonAdr: ARCHITECTE,
  // Référentiel
  creerRegle: ARCHITECTE,
  modifierRegle: ARCHITECTE,
  creerGap: ARCHITECTE,
  creerEnjeu: ARCHITECTE,
  // Enjeux en OKR : écriture réservée à l'architecte, lecture de l'arbre ouverte (LLD enjeux-okr § 2.9)
  ajouterResultatCle: ARCHITECTE,
  modifierResultatCle: ARCHITECTE,
  // UX-E42 : déprécier, rétablir, supprimer un enjeu isolé ; déprécier, rétablir un résultat clé (architecte = administrateur)
  deprecierEnjeu: ARCHITECTE,
  retablirEnjeu: ARCHITECTE,
  supprimerEnjeu: ARCHITECTE,
  deprecierResultatCle: ARCHITECTE,
  retablirResultatCle: ARCHITECTE,
  lireArbreEnjeux: TOUS,
  // UX-E42 : aperçu de la fenêtre « Déprécier » / « Supprimer » d'un enjeu (lecture ; le geste est revalidé par la commande)
  apercuDepreciationEnjeu: TOUS,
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
  // Onglets d'adéquation de la fiche (UX-E19-F02) : l'architecte écrit, un onglet à la fois
  noterAdequationFonctionnelle: ARCHITECTE,
  noterAdequationTechnique: ARCHITECTE,
  marquerAdequationRevue: ARCHITECTE,
  modifierGrapheApplication: ARCHITECTE,
  importerGrapheMarkdownApplication: ARCHITECTE,
  trancherContradictionApplication: ARCHITECTE,
  validerGrapheApplication: ARCHITECTE,
  // Schéma C1 / C2 propre à l'application (UX-E22-F08) : même droit que le graphe de l'application
  enregistrerSchemaApplication: ARCHITECTE,
  proposerMiseEnPageSchemaApplication: ARCHITECTE,
  reconstruireSchemaApplicationDepuisFichier: ARCHITECTE,
  ouvrirNcDepuisVerdict: ARCHITECTE,
  proposerVerdictsApplication: ARCHITECTE,
  retenirVerdictsProposesApplication: ARCHITECTE,
  ecarterVerdictProposeApplication: ARCHITECTE,
  exporterSchemaApplication: TOUS,
  lireSyntheseAdequation: TOUS,
  lireAdequationFonctionnelle: TOUS,
  lireAdequationTechnique: TOUS,
  apercuAdequationFonctionnelle: TOUS,
  apercuAdequationTechnique: TOUS,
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
  // UX-E43 : suivi automatique, versions de la source, gestes de « À traiter » (architecte)
  garderCorrection: ARCHITECTE,
  marquerRelue: ARCHITECTE,
  lireCyclesSource: ARCHITECTE,
  retirerVersion: ARCHITECTE,
  lireCatalogueTechnologies: TOUS,
  lireTechnologie: TOUS,
  lireCorrespondancesStack: TOUS,
  rechercherTechnologiesApplication: TOUS,
  synchroniserTechnologies: ARCHITECTE,
  lireSynchronisationTechnologies: TOUS,
  // Écrans du lot UX-E10-L5 (F10, F11, seuils) : lectures ; les gestes d'écriture sont annoncés par rôle.
  lireEcranTechnologies: TOUS,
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
  decrireTypeSaisie: TOUS,
  creerConversation: TOUS,
  listerConversations: TOUS,
  lireConversation: TOUS,
  supprimerConversation: TOUS,
  envoyerMessage: TOUS,
  consulterConnaissance: TOUS,
  // Fichiers déposés dans le chat (F02) : contribuer, pas seulement lire
  deposerFichierChat: SAUF_LECTEUR,
  /** UX-E13-L6 (§ 22) : retirer un fichier de sa conversation ; même droit que le dépôt, et seule la personne qui l'a déposé (sa propre conversation). */
  retirerFichierChat: SAUF_LECTEUR,
  // Création par conversation (F03) : le modèle propose, l'humain confirme ; les commandes de création appliquent leurs propres rôles
  confirmerProposition: ARCHITECTE_PORTEUR,
  // Annuler n'écrit que dans la conversation de l'utilisateur (UX-E13-L1)
  annulerProposition: TOUS,
  modifierProposition: ARCHITECTE_PORTEUR,
  // Modification d'un objet par consigne (UX-E13-L1) : l'union des rôles des commandes de `COMMANDES_SAISIE` (test d'égalité) ; chaque commande contrôle ensuite le sien
  proposerModification: SAUF_LECTEUR,
  /** UX-E18-F08 : propose une commande du catalogue ; la commande contrôle elle-même le rôle (vérifié avant la carte, puis à la confirmation). */
  proposerCommande: SAUF_LECTEUR,
  confirmerCommande: SAUF_LECTEUR,
  /** Offre de l'outil `remplir_depuis_source` (UX-E13-L3) ; chaque valeur est ensuite gardée par la commande qui l'écrit. */
  remplirDepuisSource: SAUF_LECTEUR,
  confirmerModification: SAUF_LECTEUR,
  // Mise à jour en masse par segment (UX-E13-L4) : l'union des rôles des commandes du catalogue (test d'égalité) ; chaque commande contrôle ensuite le sien, ligne par ligne.
  // `reprendreMasse` : le propriétaire de la conversation reprend une application interrompue. `lireLignesMasse` : sa propre conversation seulement.
  proposerMasse: SAUF_LECTEUR,
  confirmerMasse: SAUF_LECTEUR,
  reprendreMasse: SAUF_LECTEUR,
  /** `arreterMasse` : le propriétaire de la conversation demande l'arrêt de l'application en cours (comme `reprendreMasse`). */
  arreterMasse: SAUF_LECTEUR,
  lireLignesMasse: TOUS,
  /**
   * UX-E13-L5 : mise à jour en masse depuis un tableau (outil `preparer_masse_source`) : même droit que `proposerMasse` ; le droit de chaque champ est revérifié ligne par
   * ligne par les commandes. `telechargerArbitrage` : le fichier d'arbitrage de **sa propre** conversation seulement (`objet_introuvable` sinon, comme `lireLignesMasse`).
   */
  preparerMasseSource: SAUF_LECTEUR,
  telechargerArbitrage: TOUS,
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
  // Changement de statut d'un clic sur la fiche (statuts directs seulement ; décisions et séance ont leurs commandes)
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
  proposerDepuisTranscription: ARCHITECTE,
  validerPropositionsRevue: ARCHITECTE,
  retenirCompteRendu: ARCHITECTE,
  appliquerIssuesRetenues: DECIDEUR,
  lirePropositionsRevue: ARCHITECTE_DECIDEUR,
  // Passages de la transcription importés en commentaires des objets de la revue (L2-E05-F03)
  importerCommentaires: ARCHITECTE,
  // Non-conformités
  ouvrirNc: ARCHITECTE,
  accepterNcParAdr: DECIDEUR,
  rattacherNcAGap: ARCHITECTE,
  leverNc: ARCHITECTE,
  // Mises en production (UX-E16) : documents et releases par l'architecte ou le porteur (sur ses initiatives, contrôlé dans le use case) ; inscription au comité par
  // l'architecte ou le responsable de la production ; décision, requalification et levée des NC du comité par le responsable de la production seul ; lecture ouverte
  lireMisesEnProduction: TOUS,
  lireComiteMep: TOUS,
  definirDocumentGouvernance: ARCHITECTE_PORTEUR,
  deposerDocumentGouvernance: ARCHITECTE_PORTEUR,
  ajouterRelease: ARCHITECTE_PORTEUR,
  modifierRelease: ARCHITECTE_PORTEUR,
  retirerRelease: ARCHITECTE_PORTEUR,
  inscrireRelease: ARCHITECTE_RESP_PROD,
  retirerInscription: ARCHITECTE_RESP_PROD,
  deciderRelease: ARCHITECTE_RESP_PROD,
  requalifierNc: ARCHITECTE_RESP_PROD,
  ouvrirNcComite: ARCHITECTE_RESP_PROD,
  leverNcComite: ARCHITECTE_RESP_PROD,
  // Note d'architecture et évaluation datée (UX-E10-L3) : l'architecte écrit, tout rôle lit
  // Assistant et import xlsx de la notation (UX-E10-L6) : à la demande, architecte ; l'export suit les droits de lecture
  demanderPropositionsNotation: ARCHITECTE,
  retenirPropositionsNotation: ARCHITECTE,
  ecarterPropositionNotation: ARCHITECTE,
  exporterNotationParc: TOUS,
  previsualiserImportNotation: ARCHITECTE,
  appliquerImportNotation: ARCHITECTE,
  // Lien direct initiative → enjeu, tags « famille : valeur » et export de la liste (LLD initiative-enjeu-tags) : lectures pour tout rôle, la transformation groupée pour l'architecte
  enjeuxServis: TOUS,
  parcTags: TOUS,
  exporterListe: TOUS,
  transformerTags: ARCHITECTE,
  // Flash par profil (LLD flash-profil) : le profil ne donne aucun droit, chaque lecture interne garde les siens
  flashProfil: TOUS,
  // Périmètres déclarés du Flash (LLD flash-profil 2.3) : lus et écrits par l'architecte seulement (V1 sans écran)
  lirePerimetres: ARCHITECTE,
  lireDirections: TOUS,
  definirDirections: ARCHITECTE,
  lirePlanning: TOUS,
  lirePlanningBudgetInitiative: TOUS,
  definirPlanning: ARCHITECTE,
  definirPerimetre: ARCHITECTE,
  // Dernière visite du Flash (LLD flash-profil 2.5) : notée par la personne connectée, tout rôle reconnu
  noterVisite: TOUS,
  // Lots d'écriture (LLD mcp-ecriture, V1 : applications et initiatives) : chacun gère ses lots ; chaque opération est contrôlée par la commande qui l'écrit
  creerLot: ARCHITECTE_PORTEUR,
  lireLot: ARCHITECTE_PORTEUR,
  listerLotsEcriture: ARCHITECTE_PORTEUR,
  demanderValidationLot: ARCHITECTE_PORTEUR,
  refuserLot: ARCHITECTE_PORTEUR,
  validerLot: ARCHITECTE_PORTEUR,
  appliquerLot: ARCHITECTE_PORTEUR,
  // Idéation (UX-E17, LLD § 3.3) : le pot commun est ouvert à toute personne connectée, avec ou sans rôle. Le demandeur, le statut et le périmètre se contrôlent dans le use case.
  listerIdees: AUTHENTIFIES,
  lireIdee: AUTHENTIFIES,
  lireDocumentIdee: AUTHENTIFIES,
  enjeuxPourIdees: AUTHENTIFIES,
  piocherIdees: AUTHENTIFIES,
  mesMatchs: AUTHENTIFIES,
  deposerIdee: AUTHENTIFIES,
  modifierIdee: AUTHENTIFIES,
  joindreDocumentIdee: AUTHENTIFIES,
  soutenirIdee: AUTHENTIFIES,
  passerIdee: AUTHENTIFIES,
  commenterIdee: AUTHENTIFIES,
  // Incorporer, écarter, remettre à l'étude : l'architecte et la gouvernance partout, le porteur dans son périmètre (Q3, contrôlé dans le use case).
  incorporerIdee: SAUF_LECTEUR,
  ecarterIdee: SAUF_LECTEUR,
  // Rapprochement (UX-E24, LLD rapprochement-doublons § 4) : les lectures sont du pot commun ; les commandes laissent entrer tout rôle sauf lecteur, le rôle fin (architecte,
  // gouvernance, porteur dans son périmètre) est contrôlé dans le use case.
  ideesProchesDuTexte: AUTHENTIFIES,
  rapprochementIdee: AUTHENTIFIES,
  separerIdees: SAUF_LECTEUR,
  lierIdees: SAUF_LECTEUR,
  fusionnerIdees: SAUF_LECTEUR,
  annulerFusionIdee: SAUF_LECTEUR,
  // Rapprochement des initiatives (UX-E24, LLD § 4.3) : l'architecte et la gouvernance, lecture et commandes.
  doublonsInitiatives: ARCHITECTE_DECIDEUR,
  separerInitiatives: ARCHITECTE_DECIDEUR,
  lierInitiatives: ARCHITECTE_DECIDEUR,
  fusionnerInitiatives: ARCHITECTE_DECIDEUR,
  annulerFusionInitiative: ARCHITECTE_DECIDEUR,
  remettreALEtude: SAUF_LECTEUR,
  // Ménage et durée de vie (I5, LLD § 5 bis) : l'architecte seulement (c'est lui l'administration de Cadre). `expirerIdees` est le passage quotidien du planificateur (identité `systeme`).
  archiverIdees: ARCHITECTE,
  restaurerIdee: ARCHITECTE,
  supprimerIdee: ARCHITECTE,
  expirerIdees: ARCHITECTE,
  lireParametrageIdees: ARCHITECTE,
  modifierParametrageIdees: ARCHITECTE,
  // Données maîtres (UX-E23, LLD § 3.1) : lecture pour tout rôle reconnu, écriture par l'architecte ; l'extension Architecture est exigée dans chaque use case.
  listerDonneesMaitres: TOUS,
  lireDonneeMaitre: TOUS,
  creerDonneeMaitre: ARCHITECTE,
  modifierDonneeMaitre: ARCHITECTE,
  enregistrerCirculation: ARCHITECTE,
  // Structure (UX-E38) : écriture par l'architecte seulement ; la lecture passe par la fiche.
  enregistrerStructure: ARCHITECTE,
  retirerCibleCirculation: ARCHITECTE,
  proposerMiseEnPageCirculation: ARCHITECTE,
  // Refaire la circulation depuis une image ou une diapositive : propose un graphe, n'écrit rien
  reconstruireCirculationDepuisFichier: ARCHITECTE,
  retirerDonneeMaitre: ARCHITECTE,
  restaurerDonneeMaitre: ARCHITECTE,
  // Checklist du comité de mise en production (UX-E37, Q2) : lecture ouverte, modèle réglé par l'architecte ou le responsable de la production
  lireChecklistMep: TOUS,
  modifierChecklistMep: ARCHITECTE_RESP_PROD,
  reinitialiserChecklistMep: ARCHITECTE_RESP_PROD,
  // Fiche de passage du comité (UX-E37, Q2) : le rôle ouvre la porte, le droit fin (porteur avant la séance, animateur en séance) est celui de `peutMarquer`, contrôlé dans le use case
  marquerPointPassage: ARCHITECTE_PORTEUR_RESP_PROD,
  ajouterEntreePassage: ARCHITECTE_PORTEUR_RESP_PROD,
  retirerEntreePassage: ARCHITECTE_PORTEUR_RESP_PROD,
} as const satisfies Readonly<Record<string, readonly Role[]>>

export type Action = keyof typeof PERMISSIONS

/** L'action est-elle ouverte à toute personne authentifiée, rôle ou non ? (seules les actions de l'idéation le sont) */
export const ouverteAuxAuthentifies = (action: Action): boolean => PERMISSIONS[action] === AUTHENTIFIES

/** Actions ouvertes aux authentifiés : la liste que le hook de l'API doit reprendre (`ROUTES_SANS_ROLE`) et que le test de sécurité compare. */
export const ACTIONS_AUTHENTIFIES: readonly Action[] = (Object.keys(PERMISSIONS) as Action[]).filter(ouverteAuxAuthentifies)
