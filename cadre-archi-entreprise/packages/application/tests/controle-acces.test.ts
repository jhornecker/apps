import { MODELE_CADRE, Objet, ROLES, type ExerciceId, type Cliche, type InstanceId, type IniId, type ErreurMetier, type ObjetId, type Result, type Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { gap } from '../src/contrats/index.ts'
import { objets } from './outils.ts'
import * as application from '../src/index.ts'
import {
  autoriser,
  comparerVersions,
  DepotObjetsMemoire,
  HorlogeFixe,
  IdentiteMemoire,
  IndexMemoire,
  JournalAccesMemoire,
  listerVersions,
  PERMISSIONS,
  reindexer, lireSante, lireLicence,
  exporterReferentiel, ExportReferentielMemoire, analyserJeuDonnees, chargerJeuDonnees,
  restaurerVersion,
  type Action,
  type Identite,
  StockageDocumentsMemoire, RenduFactice,
  AleatoireFixe, ConnaissanceMemoire, DepotConversationsMemoire, consulterConnaissance, creerApplication, deposerFichierChat, retirerFichierChat, creerConversation, lireConversation, lireEtatChat, listerConversations, supprimerConversation,
  FabriqueGabaritsMemoire, LecteurClasseurMemoire, LecteurDocumentsMemoire, ZonePreparationMemoire, AssistantFactice, extraireDepuisDocuments, arbitrerObjetImporteParAdr,
  corrigerObjetImporte, fusionnerObjetImporte, importerDocuments, lireLotImport, listerLotsImport, obtenirGabarit, rejeterObjetImporte, validerObjetImporte, validerObjetsImportes,
  ajouterCommentaire, changerEtapeInitiative, classerInitiative, creerInitiative, evaluerRegle,
  joindreDocument, lierInitiative, renseignerValeur, repondreQualification, telechargerPieceJointe,
  rattacherInitiative, creerPortefeuille, modifierPortefeuille, ParametragePortefeuillesMemoire, preparerDossierRevue, lireValidation, proposerComplexite, validerComplexite, marquerInitiativeLivree, lireLotsInitiative, lireDependancesInitiative, lireDependancesNonTenues, lireAdherences, lireParametrageAdherences, lireMatriceAdherences, lireOrdreConstruction, qualifierAdherence, abandonnerInitiative, reactiverInitiative, proposerQualificationAdherence, genererNoteArbitrage, declarerDependance, retirerDependance, lirePortefeuilles, lireEquipes, lireEcartEquipes, apercuEcartEquipes, apercuCoutEquipe, creerEquipe, modifierEquipe, affecterEquipeInitiative, rattacherEquipe, alertesInitiative, lireAgenda, lireEcheancesInstances, lireAlertesDecision, lireExtensions, decrireTypeSaisie, proposerArbitrage, lireRoadmapVues, exporterRoadmap, exporterSlideCoutEquipes, exporterSlideBudget, exporterSlideGaps, exporterSlideApplications, exporterSlideReglesEcart, exporterSlideTime, exporterSlideInstance, exporterSlideEnjeux, exporterSlideEquipes, exporterSlideCapacites, exporterSlideLots, exporterSlideDecisions, exporterSlideGantt, DepotDocumentsFigesMemoire, ajouterLot, modifierLot, changerStatutLot, supprimerLot, listerLots,
  accepterNcParAdr, decisionsEnAttente, carteCapacites, matriceTime, creerCapacite, supprimerCapacite, rattacherCapacite, creerEnjeu, creerGap, creerRegle, flash, leverNc, lireFiche, listerObjets, matriceGaps, mettreAJourApplication,
  ajouterRelease, definirDocumentGouvernance, deciderRelease, inscrireRelease, leverNcComite, lireComiteMep, lireMisesEnProduction, modifierRelease, ouvrirNcComite, requalifierNc, retirerInscription, retirerRelease,
  modifierRegle, ouvrirNc, rattacherNcAGap, rechercher, chercherReferences, modifierObjet, gererLien,
  configurerNotifications, definirPreferencesNotifications, envoyerAlertes, lirePreferencesNotifications, lireReglagesNotifications,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
  genererBrouillonAdr, qualifierDepuisEdb, proposerQualification, proposerDepuisTranscription, genererSchema, regenererSchema, enregistrerSchema, proposerMiseEnPageSchema, reconstruireSchemaDepuisFichier, retirerCibleSchema, lireSchema, genererDossier,
  importerTranscription, importerCommentaires, lireJurisprudence, proposerDecisionsComparables, lireFournisseursTranscription, proposerIssuesDepuisTranscription, validerPropositionsRevue, retenirCompteRendu, appliquerIssuesRetenues, lirePropositionsRevue, SourceTranscriptionsMemoire, lireTranscriptionRevue, lireInvitationRevue,
  cloreRevue, gererActionRevue, redigerCompteRendu, gererTacheAdr, changerStatut, deciderAdr, desinscrireAdr, exporterSlideDecision, genererPackRevue, genererSlideDecision, inscrireAdrARevue, planifierRevue, soumettreDecision, proposerOrdreDuJour, redigerBrouillonDecision, remplacerAdr, validerOrdreDuJour,
} from '../src/index.ts'

import { jeuFictif, lecteurJson, ZIP } from './jeu-donnees-outils.ts'
import { demanderAvisArchitectureRevue, forcerAttendu, renseignerAttenduRevue } from '../src/commandes/revues-attendus.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from '../src/commandes/revues-decision.ts'
import { rouvrirPorte } from '../src/commandes/rouvrir-porte.ts'
import { rouvrirDecision } from '../src/commandes/rouvrir-decision.ts'
import { rattacherDecisionRevue } from '../src/commandes/rattacher-decision-revue.ts'
import { rendreDecision } from '../src/commandes/rendre-decision.ts'
import { comprendreOptionDecision, proposerOptionsDecision, proposerSuitesDecision, lireActionDecision } from '../src/commandes/assistant-geste.ts'
import { demarrerSeance, reglerPointSeance } from '../src/commandes/seances.ts'
import { modifierRevue, preparerRevue, retirerRevue } from '../src/commandes/revues-gestion.ts'
import { definirCriteresDecision, definirDocumentDecision, definirOptionsDecision } from '../src/commandes/revues-options.ts'
import { lireDecisionRevue } from '../src/requetes/decision-revue.ts'
import { lireRevues } from '../src/requetes/revues-vue.ts'
import { lireProchaineEtape } from '../src/requetes/prochaine-etape.ts'
import { lirePreparationPorte } from '../src/requetes/preparation-porte.ts'
import { LecteurArchiveMemoire, RemplacementReferentielMemoire } from '../src/index.ts'

/** Dépendances d'un chargement fictif : un jeu valide en mémoire, sans sauvegarde. */
const jeuAcces = async (identite: Identite, journal: JournalAccesMemoire) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const lecteurArchive = new LecteurArchiveMemoire()
  lecteurArchive.fichiers = await jeuFictif()
  return { depot, index: new IndexMemoire(), horloge, identite, journal, lecteurArchive, remplacementReferentiel: new RemplacementReferentielMemoire(depot, lecteurJson) }
}

import { definirDirections, lireDirections, definirPlanning, lirePlanning, ParametragePlanningMemoire, ParametrageDirectionsMemoire, definirPerimetre, lireFlashProfil, lirePerimetres, ParametragePerimetresMemoire, JournalVisitesMemoire, noterVisite } from '../src/index.ts'
import { declarerDepassement, apercuCalendrier, creerExercice, definirCalendrier, definirDemarrage, definirFonctionTransverse, definirParametresExercice, definirParametresPortefeuilleExercice, definirRunInitiative, definirSousEnveloppes, definirStatutBudget, definirTransversesInitiative, lireExercice, lireMontantsInitiative, lireSynthesePortefeuilles, lirePlanningBudgetInitiative, lireTotauxInitiative, listerExercices, listerMontantsExercice } from '../src/index.ts'
import { appliquerLissageCampagne, lireRoadmapBudget, lireRoadmapCampagne, lireRoadmapCapacitaire, ouvrirExerciceSuivant, previsualiserPassageExercice, proposerLissageCampagne } from '../src/index.ts'
import { ajouterPortefeuilleACampagne, annulerOuvertureCampagne, listerCampagnes, listerRepriseEngagees, modifierCampagne, ouvrirCampagne, reprendreEngagees, retenirDansCampagne, retirerDeCampagne, rouvrirCampagne } from '../src/index.ts'
import { lireSyntheseExercice } from '../src/index.ts'
import { lireCoutValeurCampagne, lireGrilleCampagne, lireSyntheseCampagne, listerSynthesesCampagnes, previsualiserResteAFaire, reviserResteAFaire, modulerTrimestres, releverConsomme, demanderRallonge, retirerDemande, lireAtterrissageInitiative, lireSuiviConsomme, demanderBudget, reporterPoint, lireDemandesSeance, lireDemandesAInscrire, lireDemandesInitiative, apercuDemande } from '../src/index.ts'
import { cloturerCampagne, cloturerExercice, previsualiserCloture, previsualiserOuvertureCampagne } from '../src/index.ts'
import { empreinteObjet } from '../src/commandes/empreinte.ts'
import { chiffrerInitiative, completerOpportunite, definirChargeTransverse, deposerDocumentGouvernance, enregistrerLots, proposerNoteCadrage, redigerNoteCadrage } from '../src/index.ts'
import { acterAjustement, arbitrerInitiatives, definirAnnotationArbitrage, definirEtalement, lireFicheArbitrage, previsualiserArbitrage, previsualiserChargeEquipes, previsualiserCreation, retenirInitiative } from '../src/index.ts'
import { lireHistoriqueObjet, listerHistoriqueExercice, prendreSnapshot, acterSnapshot, listerSnapshots, comparerSnapshot, previsualiserActe, listerArbitragesBudgetaires } from '../src/index.ts'
import { definirPriorite, noterWsjf } from '../src/index.ts'
import { avecAttenduManuel } from './revues-outils.ts'

const ID = gap().id as ObjetId

/** Chaque use case exporté, appelé avec les dépendances de test : le contrôle d'accès est la première chose qu'il fait. */
type Lanceur = (identite: Identite, journal: JournalAccesMemoire) => Promise<Result<unknown, unknown>>

/** Dépendances neuves avec une initiative, une règle, un gap et un ADR de test déjà présents. */
const base = async (identite: Identite, journal: JournalAccesMemoire) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  for (const o of [objets.initiative(), objets.regle(), gap()]) {
    await depot.ecrire(o, 'x')
    await index.indexer(o)
  }
  return { depot, index, horloge, identite, journal, documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), preparation: new ZonePreparationMemoire(), lecteur: new LecteurClasseurMemoire(), lecteurDocuments: new LecteurDocumentsMemoire(), gabarits: new FabriqueGabaritsMemoire() }
}
const INI = objets.initiative().id as IniId

/** Idéation (UX-E17) : une idée du portefeuille « commerce », des réactions en mémoire, et un périmètre qui donne ce portefeuille à la personne `u` (porteur de test). */
const IDEE_TEST = (statut: 'a_l_etude' | 'ecartee' = 'a_l_etude') => Objet.parse({
  id: 'IDE-001', type: 'idee', statut, titre: 'Prévenir les ruptures', corps: 'Une phrase.', portefeuille: 'commerce', creeLe: '2026-11-20', creePar: 'u', modifieLe: '2026-11-20', modifiePar: 'u', tags: [],
  ...(statut === 'ecartee' ? { ecart: { motif: 'autre', explication: null, rattacheeA: null, par: 'a.durand', le: '2026-11-21' } } : {}),
})
const avecIdee = async (i: Identite, j: JournalAccesMemoire, statut: 'a_l_etude' | 'ecartee' = 'a_l_etude') => ({
  ...(await avec(i, j, IDEE_TEST(statut), objets.enjeu())), reactions: new application.DepotReactionsIdeesMemoire(),
  perimetres: new ParametragePerimetresMemoire({ utilisateurs: [{ id: 'u', portefeuilles: ['commerce'], directions: [] }] }),
  portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'commerce', libelle: 'Commerce' }], origines: [] }),
})
const IDE = 'IDE-001' as never
/** Données maîtres (UX-E23) : une donnée active à la seule boîte centrale, et le graphe qu'un architecte enregistre. */
const DM_TEST = (statut: 'active' | 'retiree' = 'active') => Objet.parse({
  id: 'DM-01', type: 'donnee_maitre', statut, titre: 'Client', domaine: 'Distribution', creeLe: '2026-11-20', creePar: 'u', modifieLe: '2026-11-20', modifiePar: 'u', tags: [],
  circulation: { elements: [{ cle: 'donnee', nom: 'Client', type: 'systeme' }], relations: [] },
})
const GRAPHE_DM = { elements: [{ cle: 'donnee', nom: 'Client', type: 'systeme' as const, description: '', application: null, technologies: '', x: null, y: null }], relations: [] }
/** Rapprochement (UX-E24) : deux idées à l'étude et le dépôt des paires décidées. */
const avecPaires = async (i: Identite, j: JournalAccesMemoire) => {
  const d = await avecIdee(i, j)
  const seconde = { ...IDEE_TEST('a_l_etude'), id: 'IDE-002' }
  await d.depot.ecrire(seconde as never, 'x')
  await d.index.indexer(seconde as never)
  return { ...d, pairesRapprochement: new application.DepotPairesRapprochementMemoire() }
}
/** Rapprochement des initiatives : deux initiatives vivantes et le dépôt des paires décidées. */
const avecInitiativesPaires = async (i: Identite, j: JournalAccesMemoire) =>
  ({ ...(await avec(i, j, objets.initiative(), objets.initiative({ id: 'INI-002' }))), pairesRapprochement: new application.DepotPairesRapprochementMemoire() })
const deLots = async (i: Identite, j: JournalAccesMemoire, statut: 'simule' | 'valide' = 'simule') => {
  const lots = application.depotLotsMemoire()
  const t = '2026-11-29T09:00:00.000Z' as never
  await lots.ecrire({ id: 'LOT-1' as never, proprietaire: i.utilisateur()?.id ?? 'x', canal: 'mcp', client: null, statut, creeLe: t, modifieLe: t, valideLe: null, moyenValidation: null, appliqueLe: null,
    operations: [{ op: 'creer', cle: 'a1', type: 'application', champs: { titre: 'X', nature: 'saas', hebergement: 'saas', criticite: 'haute' } }],
    simulation: [{ rang: 0, effet: 'creation', type: 'application', cible: null, champs: ['titre'], valeurs: [], statut: 'ok', code: null, detail: null, empreinte: null }], resultats: [] })
  return { ...(await base(i, j)), lots, casTraces: () => ({ creerApplication: async () => ({ ok: true, valeur: { id: 'APP-900' } }) }) as never }
}
// Évaluation d'architecture (UX-E10-L3) : graphe, contradiction, graphe validé, écart.
const GRAPHE_EVA = { elements: [{ cle: 'u', type: 'acteur', nom: 'U' }, { cle: 'a', type: 'conteneur', nom: 'A' }], echanges: [{ cle: 'x', de: 'u', vers: 'a', mode: 'utilisation', libelle: 'Utilise' }] }
const GRAPHE_CONTRADICTION = { ...GRAPHE_EVA, contradictions: [{ cle: 'k', sujet: 'Mode', porteSur: 'x', versions: [{ source: 'S1' }, { source: 'S2' }] }] }
const DEMANDE_IA = { demandeeLe: '2026-11-20', demandeePar: 'a.durand', modele: 'm', versionPrompt: '1' }
const APP_PROPOSITIONS = { propositionsNotation: { ...DEMANDE_IA, propositions: [{ critere: 'dette', valeur: 'forte', motif: 'm', citations: [{ source: 'fiche', extrait: 'x' }] }] } }
const EXE = objets.exercice().id as ExerciceId
const CHIFFREE = { sousEnveloppes: [{ libelle: null, montant: 1_000, nature: 'capex', source: 'interne' }], statutBudget: 'qualifiee', demarrage: '2027-T1', dureeTrimestres: 4 } as const
const REV = objets.revue().id as InstanceId
/** Mises en production (UX-E16) : séance du comité, initiative avec une release, NC du comité. */
const MEP_SEANCE = objets.revue({ id: 'INS-01', typeInstance: 'comite_mep', organe: null })
const MEP_PASSAGE = { seance: 'INS-01', inscritPar: 'a.durand', inscritLe: '2026-11-25' }
const mepInitiative = (surcharge: object, passages: object[]) => objets.initiative({ releases: [{ id: 'INI-001-R1', version: 'v1', passages }], compteurReleases: 1, ...surcharge })
const MEP_NC = objets.nc({ id: 'NC-002', source: 'comite_mep', liens: [{ type: 'concerne', cible: 'INI-001' }] })

/** Base de test plus les objets donnés. */
const avec = async (i: Identite, j: JournalAccesMemoire, ...objetsDeTest: Objet[]) => {
  const d = await base(i, j)
  for (const o of objetsDeTest) {
    await d.depot.ecrire(o, 'x')
    await d.index.indexer(o)
  }
  return d
}

/** Base Budget avec un exercice dont l'annuelle est en cours, une campagne T1 « digital » et une T2 clôturée, et une initiative chiffrée (UX-E04-F11, F12). */
const CAMPAGNES = [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }, { periode: 't1', portefeuilles: ['digital'], etat: 'en_cours' }, { periode: 't2', portefeuilles: ['data'], etat: 'cloturee' }]
const avecCampagnes = async (i: Identite, j: JournalAccesMemoire, initiative: object = {}) => ({
  ...(await avec(i, j, objets.exercice({ campagnes: CAMPAGNES }), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', portefeuille: 'digital', ...CHIFFREE, ...initiative }))),
  extensions: ['budget'] as const,
})
const T1 = 'EXE-2027-T1' as never

/** Base Budget avec un exercice, un comité et un snapshot manuel déjà pris (par un architecte) : les use cases de snapshot ont quelque chose à lire. */
const avecSnapshot = async (i: Identite, j: JournalAccesMemoire) => {
  const d = { ...(await avec(i, j, objets.exercice(), objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null }))), extensions: ['budget'] as const, cliches: new DepotDocumentsFigesMemoire<Cliche>() }
  await prendreSnapshot({ ...d, identite: IdentiteMemoire.avecRoles('x', 'architecte'), journal: new JournalAccesMemoire() })({ exercice: EXE, nom: 'Avant le comité' })
  return d
}

const CLASSEUR_REGLE = LecteurClasseurMemoire.octetsDe({
  feuilles: [{ nom: 'regles', lignes: [['id', 'titre', 'famille', 'niveau', 'force', 'verification', 'critere'], [], ['REG-SAAS-09', 'Test', 'saas', 'principe', 'recommandee', 'code', 'Un critère']] }],
})

/** Un lot déposé par un architecte ; les dépendances retournées portent l'identité à éprouver. */
const CLASSEUR_REGLE_EXISTANTE = LecteurClasseurMemoire.octetsDe({
  feuilles: [{ nom: 'regles', lignes: [['id', 'titre', 'famille', 'niveau', 'force', 'verification', 'critere'], [], ['REG-SAAS-02', 'Réversibilité SaaS', 'saas', 'principe', 'recommandee', 'code', 'Autre critère']] }],
})

const avecLot = async (i: Identite, j: JournalAccesMemoire, contenu = CLASSEUR_REGLE) => {
  const d = await base(i, j)
  const depose = await importerDocuments({ ...d, identite: IdentiteMemoire.avecRoles('arch', 'architecte'), journal: new JournalAccesMemoire() })({ nom: 'x.xlsx', contenu })
  if (!depose.ok) throw new Error('lot de test')
  return { deps: d, lot: depose.valeur.id as string }
}

/** Instance séance tenue avec transcription et propositions déjà posées par un architecte ; les dépendances portent l'identité à éprouver. */
const avecPropositions = async (i: Identite, j: JournalAccesMemoire) => {
  const d = await avec(i, j, objets.revue({ statut: 'ordre_du_jour_valide' }), objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: null, issue: null }] }))
  const arch = { ...d, identite: IdentiteMemoire.avecRoles('arch', 'architecte'), journal: new JournalAccesMemoire() }
  const source = new SourceTranscriptionsMemoire('manuel', { reference: 'r', intervenants: [], segments: [{ locuteur: 'A', debut: null, texte: 'On accepte.' }] })
  const sortie = JSON.stringify({ issues: [{ adr: 'ADR-001', issue: 'accepte', segment: 1, extrait: 'On accepte', motif: 'm' }], actions: [], compteRendu: { synthese: 'Séance.', points: [{ adr: 'ADR-001', resume: 'Accepté.', segment: 1 }] } })
  const prets = { ...arch, assistant: new AssistantFactice([sortie]), transcriptions: { manuel: source } }
  await importerTranscription(prets)({ revue: REV, fournisseur: 'manuel', fichier: { nom: 'a.txt', contenu: new Uint8Array([65]) } })
  await proposerIssuesDepuisTranscription(prets)({ revue: REV })
  return { ...d, assistant: new AssistantFactice() }
}

const notifs = async (i: Identite, j: JournalAccesMemoire) => ({
  ...(await base(i, j)),
  notification: new NotificationMemoire(),
  parametrage: new ParametrageNotificationsMemoire(),
  envois: new JournalEnvoisMemoire(),
  courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
})

// Données des revues d'engagement : porte A ouverte (avis avec réserves) et porte B ouverte, décision de porte soumise liée à cette revue.
const REVUE = 'INI-001-E1' as never
const DEC_REVUE = 'DEC-050' as never
const iniRevue = (i: Identite) =>
  objets.initiative({
    porteur: i.utilisateur()?.id ?? 'x', statut: 'en_instruction', validation: 'idee', compteurRevues: 2,
    revues: [{ id: 'INI-001-E1', type: 'a', creeLe: '2026-11-20', creePar: 'a.durand', avisArchi: 'DEC-049', avis: 'avec_reserves' }, { id: 'INI-001-E2', type: 'b', creeLe: '2026-11-20', creePar: 'a.durand' }],
  })
const decisionRevue = () =>
  Objet.parse({
    ...objets.adr(), id: 'DEC-050', typeDecision: 'porte', statut: 'soumise', decideur: 'a_designer', corps: 'Décision de la porte A', options: [{ id: 'O1', titre: 'Demande du projet', recommandee: true }], compteurOptions: 1,
    liens: [{ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', issue: null }],
  })

/** Porte A tranchée « go » par une décision rendue (DEC-050) : de quoi rouvrir. */
const iniTranchee = (i: Identite) =>
  objets.initiative({
    porteur: i.utilisateur()?.id ?? 'x', statut: 'en_instruction', validation: 'avant_projet', compteurRevues: 1,
    revues: [{ id: 'INI-001-E1', type: 'a', creeLe: '2026-11-20', creePar: 'a.durand', issue: 'go', decision: 'DEC-050', trancheeLe: '2026-11-25' }],
  })
const decisionTranchee = () => Objet.parse({ ...decisionRevue(), statut: 'acceptee', optionRetenue: 'O1', dateDecision: '2026-11-25' })

const USECASES: Readonly<Record<string, Lanceur>> = {
  envoyerAlertes: async (i, j) => envoyerAlertes(await notifs(i, j))(),
  lireReglagesNotifications: async (i, j) => lireReglagesNotifications(await notifs(i, j))(),
  configurerNotifications: async (i, j) => configurerNotifications(await notifs(i, j))({}),
  lirePreferencesNotifications: async (i, j) => lirePreferencesNotifications(await notifs(i, j))(),
  definirPreferencesNotifications: async (i, j) => definirPreferencesNotifications(await notifs(i, j))({}),
  obtenirGabarit: async (i, j) => obtenirGabarit(await base(i, j))({ gabarit: 'regles' }),
  importerDocuments: async (i, j) => importerDocuments(await base(i, j))({ nom: 'x.xlsx', contenu: CLASSEUR_REGLE }),
  extraireDepuisDocuments: async (i, j) => extraireDepuisDocuments({ ...(await base(i, j)), assistant: new AssistantFactice() })({ documents: [{ nom: 'x.md', contenu: LecteurDocumentsMemoire.octetsDe({ format: 'md', passages: [{ repere: '§ A', texte: 'x' }] }) }] }),
  arbitrerObjetImporteParAdr: async (i, j) => { const d = await avecLot(i, j); return arbitrerObjetImporteParAdr(d.deps)({ lot: d.lot, cle: 'regles:3', decideur: 'DSI' }) },
  listerLotsImport: async (i, j) => listerLotsImport(await base(i, j))(),
  lireLotImport: async (i, j) => { const d = await avecLot(i, j); return lireLotImport(d.deps)({ lot: d.lot }) },
  corrigerObjetImporte: async (i, j) => { const d = await avecLot(i, j); return corrigerObjetImporte(d.deps)({ lot: d.lot, cle: 'regles:3', corrections: {} }) },
  validerObjetImporte: async (i, j) => { const d = await avecLot(i, j); return validerObjetImporte(d.deps)({ lot: d.lot, cle: 'regles:3' }) },
  validerObjetsImportes: async (i, j) => { const d = await avecLot(i, j); return validerObjetsImportes(d.deps)({ lot: d.lot, cles: ['regles:3'] }) },
  rejeterObjetImporte: async (i, j) => { const d = await avecLot(i, j); return rejeterObjetImporte(d.deps)({ lot: d.lot, cle: 'regles:3' }) },
  fusionnerObjetImporte: async (i, j) => {
    const d = await avecLot(i, j, CLASSEUR_REGLE_EXISTANTE)
    return fusionnerObjetImporte(d.deps)({ lot: d.lot, cle: 'regles:3', avec: 'REG-SAAS-02' })
  },
  ouvrirNc: async (i, j) => ouvrirNc(await base(i, j))({ titre: 'x', regle: 'REG-SAAS-02' as never, concerne: INI, gravite: 'mineure', source: 'audit' }),
  accepterNcParAdr: async (i, j) =>
    accepterNcParAdr(await avec(i, j, objets.nc(), objets.adr({ statut: 'acceptee', liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }] })))({ nc: 'NC-001' as never, adr: 'ADR-001' as never, dateRevue: '2027-01-01' }),
  rattacherNcAGap: async (i, j) => rattacherNcAGap(await avec(i, j, objets.nc()))({ nc: 'NC-001' as never, gap: 'G-03' as never }),
  leverNc: async (i, j) => leverNc(await avec(i, j, objets.nc()))({ nc: 'NC-001' as never }),
  // Mises en production (UX-E16) : une initiative portée par l'utilisateur, une release déjà inscrite (décidable), une NC du comité
  lireMisesEnProduction: async (i, j) => lireMisesEnProduction(await avec(i, j, objets.initiative()))({ initiative: INI }),
  lireComiteMep: async (i, j) => lireComiteMep(await avec(i, j, objets.initiative(), MEP_SEANCE))({ seance: 'INS-01' as never }),
  definirDocumentGouvernance: async (i, j) => definirDocumentGouvernance(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ initiative: INI, type: 'hld', url: 'https://e.fr/hld' }),
  ajouterRelease: async (i, j) => ajouterRelease(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ initiative: INI, version: 'v1' }),
  modifierRelease: async (i, j) => modifierRelease(await avec(i, j, mepInitiative({ porteur: i.utilisateur()?.id ?? 'x' }, [])))({ release: 'INI-001-R1' as never, commentaire: 'ok' }),
  retirerRelease: async (i, j) => retirerRelease(await avec(i, j, mepInitiative({ porteur: i.utilisateur()?.id ?? 'x' }, [])))({ release: 'INI-001-R1' as never }),
  inscrireRelease: async (i, j) => inscrireRelease(await avec(i, j, mepInitiative({}, []), MEP_SEANCE))({ release: 'INI-001-R1' as never, seance: 'INS-01' as never }),
  retirerInscription: async (i, j) => retirerInscription(await avec(i, j, mepInitiative({}, [MEP_PASSAGE])))({ release: 'INI-001-R1' as never }),
  deciderRelease: async (i, j) => deciderRelease(await avec(i, j, mepInitiative({}, [MEP_PASSAGE]), MEP_SEANCE))({ release: 'INI-001-R1' as never, seance: 'INS-01' as never, decision: 'validee' }),
  requalifierNc: async (i, j) => requalifierNc(await avec(i, j, MEP_NC))({ nc: 'NC-002' as never, bloquante: true }),
  ouvrirNcComite: async (i, j) => ouvrirNcComite(await avec(i, j, objets.initiative()))({ initiative: INI, intitule: 'x', bloquante: false }),
  leverNcComite: async (i, j) => leverNcComite(await avec(i, j, MEP_NC))({ nc: 'NC-002' as never }),
  lireChecklistMep: async (i, j) => application.lireChecklistMep({ ...(await avec(i, j, objets.initiative())), parametrageChecklistMep: new application.ParametrageChecklistMepMemoire() })(),
  modifierChecklistMep: async (i, j) => application.modifierChecklistMep({ ...(await avec(i, j, objets.initiative())), parametrageChecklistMep: new application.ParametrageChecklistMepMemoire() })({ points: MODELE_CADRE.points }),
  reinitialiserChecklistMep: async (i, j) => application.reinitialiserChecklistMep({ ...(await avec(i, j, objets.initiative())), parametrageChecklistMep: new application.ParametrageChecklistMepMemoire() })(),
  marquerPointPassage: async (i, j) => application.marquerPointPassage(await avec(i, j, mepInitiative({ porteur: i.utilisateur()?.id ?? 'x' }, [MEP_PASSAGE]), MEP_SEANCE))({ release: 'INI-001-R1', seance: 'INS-01', point: 'perimetre_version', etat: 'fait' }),
  ajouterEntreePassage: async (i, j) => application.ajouterEntreePassage(await avec(i, j, mepInitiative({ porteur: i.utilisateur()?.id ?? 'x' }, [MEP_PASSAGE]), MEP_SEANCE))({ release: 'INI-001-R1', seance: 'INS-01', rubrique: 'risques', libelle: 'x' }),
  retirerEntreePassage: async (i, j) => application.retirerEntreePassage(await avec(i, j, mepInitiative({ porteur: i.utilisateur()?.id ?? 'x' }, [{ ...MEP_PASSAGE, ajouts: [{ id: 'aj_1', rubrique: 'risques', libelle: 'x', etat: 'manque', par: 'a.durand', le: '2026-11-25' }] }]), MEP_SEANCE))({ release: 'INI-001-R1', seance: 'INS-01', entree: 'aj_1' }),
  creerRegle: async (i, j) => creerRegle(await base(i, j))({ famille: 'saas', titre: 'x', niveau: 'principe', force: 'recommandee', verification: 'code', critere: 'x' }),
  modifierRegle: async (i, j) => modifierRegle(await base(i, j))({ id: 'REG-SAAS-02' as never, critere: 'autre' }),
  creerGap: async (i, j) => creerGap(await base(i, j))({ titre: 'x', priorite: 'basse', etatActuel: 'a', etatCible: 'b' }),
  creerCapacite: async (i, j) => creerCapacite(await base(i, j))({ titre: 'x', niveau: 'zone' }),
  supprimerCapacite: async (i, j) => supprimerCapacite(await avec(i, j, objets.capacite()))({ id: 'CAP-01' as never }),
  rattacherCapacite: async (i, j) => rattacherCapacite(await avec(i, j, objets.capacite(), objets.capacite({ id: 'CAP-02', niveau: 'quartier' })))({ id: 'CAP-02' as never, parent: 'CAP-01' as never }),
  creerEnjeu: async (i, j) => creerEnjeu(await base(i, j))({ titre: 'x', origine: 'sdsi' }),
  ajouterResultatCle: async (i, j) => application.ajouterResultatCle(await avec(i, j, objets.enjeu()))({ enjeu: 'ENJ-02', libelle: 'x', mode: 'saisi', cible: 5 }),
  modifierResultatCle: async (i, j) => application.modifierResultatCle(await avec(i, j, objets.enjeu({ resultatsCles: [{ id: 'KR-1', libelle: 'x', mode: 'saisi', cible: 5 }] })))({ enjeu: 'ENJ-02', resultat: 'KR-1', actuel: 2 }),
  deprecierResultatCle: async (i, j) => application.deprecierResultatCle(await avec(i, j, objets.enjeu({ resultatsCles: [{ id: 'KR-1', libelle: 'x', mode: 'saisi', cible: 5 }] })))({ enjeu: 'ENJ-02' as never, resultat: 'KR-1', motif: 'x' }),
  retablirResultatCle: async (i, j) => application.retablirResultatCle(await avec(i, j, objets.enjeu({ resultatsCles: [{ id: 'KR-1', libelle: 'x', mode: 'saisi', cible: 5, statut: 'deprecie', depreciation: { le: '2026-12-01', par: 'a', motif: 'x' } }] })))({ enjeu: 'ENJ-02' as never, resultat: 'KR-1' }),
  deprecierEnjeu: async (i, j) => application.deprecierEnjeu(await avec(i, j, objets.enjeu()))({ id: 'ENJ-02' as never, motif: 'x' }),
  retablirEnjeu: async (i, j) => application.retablirEnjeu(await avec(i, j, objets.enjeu({ statut: 'deprecie', depreciation: { le: '2026-12-01', par: 'a', motif: 'x', avant: 'valide' } })))({ id: 'ENJ-02' as never }),
  supprimerEnjeu: async (i, j) => application.supprimerEnjeu(await avec(i, j, objets.enjeu({ id: 'ENJ-09' })))({ id: 'ENJ-09' as never, motif: 'x' }),
  apercuDepreciationEnjeu: async (i, j) => application.apercuDepreciationEnjeu(await avec(i, j, objets.enjeu()))({ id: 'ENJ-02' }),
  lireArbreEnjeux: async (i, j) => application.lireArbreEnjeux(await base(i, j))(),
  mettreAJourApplication: async (i, j) =>
    mettreAJourApplication(await base(i, j))({ id: 'APP-009' as never, titre: 'x', statut: 'actuelle', nature: 'saas', hebergement: 'saas', criticite: 'basse' }),
  // Notation des applications (UX-E10-L1)
  lireNotationApplication: async (i, j) => application.lireNotationApplication(await avec(i, j, objets.application()))({ id: 'APP-001' }),
  renseignerCriteres: async (i, j) => application.renseignerCriteres(await avec(i, j, objets.application()))({ id: 'APP-001', criteres: { dette: 'forte' } }),
  retenirNotes: async (i, j) => application.retenirNotes(await avec(i, j, objets.application()))({ id: 'APP-001', sante: { mode: 'manuelle', note: 3 } }),
  noterApplication: async (i, j) => application.noterApplication(await avec(i, j, objets.application()))({ id: 'APP-001', criticite: 'haute' }),
  noterAdequationFonctionnelle: async (i, j) => application.noterAdequationFonctionnelle(await avec(i, j, objets.application()))({ id: 'APP-001', avis: 'Bon', criticite: 'haute' }),
  modifierGrapheApplication: async (i, j) => application.modifierGrapheApplication(await avec(i, j, objets.application()))({ id: 'APP-001', graphe: GRAPHE_EVA }),
  importerGrapheMarkdownApplication: async (i, j) => application.importerGrapheMarkdownApplication(await avec(i, j, objets.application()))({ id: 'APP-001', markdown: '```json\n' + JSON.stringify(GRAPHE_EVA) + '\n```' }),
  trancherContradictionApplication: async (i, j) => application.trancherContradictionApplication(await avec(i, j, objets.application({ conformite: { graphe: GRAPHE_CONTRADICTION } })))({ id: 'APP-001', cle: 'k', issue: 'ignoree' }),
  validerGrapheApplication: async (i, j) => application.validerGrapheApplication(await avec(i, j, objets.application()))({ id: 'APP-001' }),
  enregistrerSchemaApplication: async (i, j) => application.enregistrerSchemaApplication(await avec(i, j, objets.application({ conformite: { graphe: GRAPHE_EVA } })))({ id: 'APP-001', niveau: 'c1', revision: 0, contenu: { elements: [{ cle: 's', nom: 'S', type: 'systeme', description: '', application: null, technologies: '', x: 40, y: 40 }], relations: [] } }),
  proposerMiseEnPageSchemaApplication: async (i, j) => application.proposerMiseEnPageSchemaApplication(await avec(i, j, objets.application()))({ id: 'APP-001', niveau: 'c1', contenu: { elements: [{ cle: 's', nom: 'S', type: 'systeme', description: '', application: null, technologies: '', x: null, y: null }], relations: [] } }),
  reconstruireSchemaApplicationDepuisFichier: async (i, j) => application.reconstruireSchemaApplicationDepuisFichier({ ...(await avec(i, j, objets.application())), assistant: new AssistantFactice([JSON.stringify({ boites: [{ cle: 's', nom: 'S', type: 'systeme', description: '', technologies: '', position: null }], flux: [], marques: [], explication: '' })]) })({ id: 'APP-001', niveau: 'c1', fichier: 'iVBORw0KGgo=' }),
  proposerVerdictsApplication: async (i, j) => application.proposerVerdictsApplication({ ...(await avec(i, j, objets.application())), assistant: new AssistantFactice([], false) })({ id: 'APP-001' }),
  retenirVerdictsProposesApplication: async (i, j) => application.retenirVerdictsProposesApplication(await avec(i, j, objets.application({ conformite: { propositionsVerdicts: { ...DEMANDE_IA, propositions: [{ regle: 'REG-SAAS-02', statut: 'conforme' }] } } }), objets.regle()))({ id: 'APP-001' }),
  ecarterVerdictProposeApplication: async (i, j) => application.ecarterVerdictProposeApplication(await avec(i, j, objets.application({ conformite: { propositionsVerdicts: { ...DEMANDE_IA, propositions: [{ regle: 'REG-SAAS-02', statut: 'conforme' }] } } })))({ id: 'APP-001', regle: 'REG-SAAS-02' }),
  ouvrirNcDepuisVerdict: async (i, j) => application.ouvrirNcDepuisVerdict(await avec(i, j, objets.application({ conformite: { verdicts: [{ regle: 'REG-SAAS-02', niveau: 'non_conforme', par: 'a.durand', le: '2026-11-20' }] } }), objets.regle()))({ id: 'APP-001', gravite: 'majeure' }),
  exporterSchemaApplication: async (i, j) => application.exporterSchemaApplication(await avec(i, j, objets.application({ conformite: { graphe: GRAPHE_EVA } })))({ id: 'APP-001', niveau: 'c1' }),
  noterAdequationTechnique: async (i, j) => application.noterAdequationTechnique(await avec(i, j, objets.application()))({ id: 'APP-001', avis: 'Bon' }),
  lireSyntheseAdequation: async (i, j) => application.lireSyntheseAdequation(await avec(i, j, objets.application()))({ id: 'APP-001' }),
  lireAdequationFonctionnelle: async (i, j) => application.lireAdequationFonctionnelle(await avec(i, j, objets.application()))({ id: 'APP-001' }),
  apercuAdequationFonctionnelle: async (i, j) => application.apercuAdequationFonctionnelle(await avec(i, j, objets.application()))({ id: 'APP-001', criticite: 'haute' }),
  apercuAdequationTechnique: async (i, j) => application.apercuAdequationTechnique(await avec(i, j, objets.application(), objets.regle()))({ id: 'APP-001', globale: { note: 3 } }),
  lireAdequationTechnique: async (i, j) => application.lireAdequationTechnique(await avec(i, j, objets.application()))({ id: 'APP-001' }),
  marquerNotationRevue: async (i, j) => application.marquerNotationRevue(await avec(i, j, objets.application({ santeTechnique: 3 })))({ id: 'APP-001' }),
  marquerAdequationRevue: async (i, j) => application.marquerAdequationRevue(await avec(i, j, objets.application({ santeTechnique: 3 })))({ id: 'APP-001', onglet: 'technique' }),
  lireSeuilsNotation: async (i, j) => application.lireSeuilsNotation(await base(i, j))(),
  modifierSeuilsNotation: async (i, j) => application.modifierSeuilsNotation({ ...(await base(i, j)), seuilsNotation: new application.ParametrageNotationMemoire() })({ seuils: { delaiRevueMois: 6 } }),
  // Écrans de la notation (UX-E10-L4)
  lireNotationParc: async (i, j) => application.lireNotationParc(await avec(i, j, objets.application()))(),
  lireCarteTime: async (i, j) => application.lireCarteTime(await avec(i, j, objets.application()))(),
  lireOngletNotation: async (i, j) => application.lireOngletNotation(await avec(i, j, objets.application()))({ id: 'APP-001' }),
  // Valeur (UX-E08-F01)
  noterValeur: async (i, j) => application.noterValeur(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, effetLevier: 4 }),
  apercuValeur: async (i, j) => application.apercuValeur(await avec(i, j, objets.initiative()))({ id: INI, urgence: 2 }),
  apercuNotation: async (i, j) => application.apercuNotation(await avec(i, j, objets.application()))({ id: 'APP-001', dette: 'forte' }),
  lireSyntheseNotation: async (i, j) => application.lireSyntheseNotation(await avec(i, j, objets.application()))({ id: 'APP-001' }),
  // Lots d'écriture (UX-E14)
  creerLot: async (i, j) => application.creerLot(await deLots(i, j))({ operations: [{ op: 'creer', cle: 'a1', type: 'application', champs: { titre: 'X', nature: 'saas', hebergement: 'saas', criticite: 'haute' } }] }),
  lireLot: async (i, j) => application.lireLot(await deLots(i, j))('LOT-1'),
  listerLotsEcriture: async (i, j) => application.listerLotsEcriture(await deLots(i, j))(),
  demanderValidationLot: async (i, j) => application.demanderValidation(await deLots(i, j))('LOT-1'),
  validerLot: async (i, j) => application.validerLot(await deLots(i, j))({ id: 'LOT-1', moyen: 'page_cadre' }),
  refuserLot: async (i, j) => application.refuserLot(await deLots(i, j))('LOT-1'),
  appliquerLot: async (i, j) => application.appliquerLot(await deLots(i, j, 'valide'))('LOT-1'),
  // Référentiel des technologies (UX-E10-L2)
  creerTechnologie: async (i, j) => application.creerTechnologie(await base(i, j))({ titre: 'X', categorie: 'autre' }),
  modifierTechnologie: async (i, j) => application.modifierTechnologie(await avec(i, j, objets.technologie()))({ id: 'TEC-001', titre: 'Autre' }),
  rattacherTechnologie: async (i, j) => application.rattacherTechnologie(await avec(i, j, objets.technologie({ produitEndoflife: null })))({ id: 'TEC-001', produitEndoflife: null, suiviEndoflife: 'manuel' }),
  rechercherProduitsEndoflife: async (i, j) => application.rechercherProduitsEndoflife(await base(i, j))({ nom: 'Node.js', q: 'nod' }),
  enregistrerVersion: async (i, j) => application.enregistrerVersion(await avec(i, j, objets.technologie()))({ id: 'TEC-001', cycle: '20', dates: { finSecurite: '2026-04-30' } }),
  positionnerVersion: async (i, j) => application.positionnerVersion(await avec(i, j, objets.technologie()))({ id: 'TEC-001', cycle: '22', position: 'invest' }),
  garderCorrection: async (i, j) => application.garderCorrection(await avec(i, j, objets.technologie({ versions: [{ cycle: '22', source: 'manuelle', motif: 'contrat', finSecurite: '2027-04-30', valeurSource: { finSecurite: '2027-01-31' }, sourceChangeeLe: '2026-11-28' }] })))({ id: 'TEC-001', cycle: '22' }),
  marquerRelue: async (i, j) => application.marquerRelue(await avec(i, j, objets.technologie({ produitEndoflife: null, suiviEndoflife: 'manuel' })))({ id: 'TEC-001' }),
  lireCyclesSource: async (i, j) => application.lireCyclesSource(await avec(i, j, objets.technologie()))({ id: 'TEC-001' }),
  retirerVersion: async (i, j) => application.retirerVersion(await avec(i, j, objets.technologie()))({ id: 'TEC-001', cycle: '22' }),
  synchroniserTechnologies: async (i, j) => application.synchroniserTechnologies({ ...(await avec(i, j, objets.technologie())), sourceCycleDeVie: new application.SourceCycleDeVieMemoire() })(),
  lireCatalogueTechnologies: async (i, j) => application.lireCatalogueTechnologies(await avec(i, j, objets.technologie()))(),
  lireTechnologie: async (i, j) => application.lireTechnologie(await avec(i, j, objets.technologie()))({ id: 'TEC-001' }),
  rechercherTechnologiesApplication: async (i, j) => application.rechercherTechnologiesApplication(await avec(i, j, objets.application(), objets.technologie()))({ id: 'APP-001', q: 'a' }),
  lireCorrespondancesStack: async (i, j) => application.lireCorrespondancesStack(await avec(i, j, objets.application(), objets.technologie()))({ id: 'APP-001' }),
  lireSynchronisationTechnologies: async (i, j) => application.lireSynchronisationTechnologies(await base(i, j))(),
  lireEcranTechnologies: async (i, j) => application.lireEcranTechnologies(await avec(i, j, objets.technologie()))(),
  lireEcranSeuils: async (i, j) => application.lireEcranSeuils(await base(i, j))(),
  apercuSeuilsNotation: async (i, j) => application.apercuSeuilsNotation(await base(i, j))({ delaiRevueMois: '18' }),
  // Données maîtres (UX-E23)
  listerDonneesMaitres: async (i, j) => application.listerDonneesMaitres(await avec(i, j, DM_TEST()))({}),
  lireDonneeMaitre: async (i, j) => application.lireDonneeMaitre(await avec(i, j, DM_TEST()))({ id: 'DM-01' }),
  creerDonneeMaitre: async (i, j) => application.creerDonneeMaitre(await base(i, j))({ titre: 'Client', domaine: 'Distribution' }),
  modifierDonneeMaitre: async (i, j) => application.modifierDonneeMaitre(await avec(i, j, DM_TEST()))({ id: 'DM-01', domaine: 'Vente' }),
  enregistrerCirculation: async (i, j) => application.enregistrerCirculation(await avec(i, j, DM_TEST()))({ id: 'DM-01', face: 'actuel', revision: 0, contenu: GRAPHE_DM, maitres: [] }),
  enregistrerStructure: async (i, j) => application.enregistrerStructure(await avec(i, j, DM_TEST()))({ id: 'DM-01', revision: 0, attributs: ['Statut'], valueObjects: [], references: [] }),
  retirerCibleCirculation: async (i, j) => application.retirerCibleCirculation(await avec(i, j, DM_TEST()))({ id: 'DM-01' }),
  proposerMiseEnPageCirculation: async (i, j) => application.proposerMiseEnPageCirculation(await avec(i, j, DM_TEST()))({ id: 'DM-01', contenu: GRAPHE_DM }),
  reconstruireCirculationDepuisFichier: async (i, j) =>
    application.reconstruireCirculationDepuisFichier({ ...(await avec(i, j, DM_TEST())), rendu: new RenduFactice(), assistant: new AssistantFactice([JSON.stringify({ boites: [{ cle: 'a', nom: 'A', type: 'application', description: '', technologies: '', position: null }], flux: [], marques: [], explication: '' })]) })({ id: 'DM-01', fichier: 'iVBORw0KGgo=' }),
  retirerDonneeMaitre: async (i, j) => application.retirerDonneeMaitre(await avec(i, j, DM_TEST()))({ id: 'DM-01' }),
  restaurerDonneeMaitre: async (i, j) => application.restaurerDonneeMaitre(await avec(i, j, DM_TEST('retiree')))({ id: 'DM-01' }),
  // Note d'architecture et évaluation datée (UX-E10-L3)
  // Assistant de la notation, verdicts proposés, échange xlsx du parc (UX-E10-L6)
  demanderPropositionsNotation: async (i, j) => application.demanderPropositionsNotation({ ...(await avec(i, j, objets.application())), assistant: new AssistantFactice([], false) })({ applications: ['APP-001'] }),
  retenirPropositionsNotation: async (i, j) => application.retenirPropositionsNotation(await avec(i, j, objets.application(APP_PROPOSITIONS)))({ id: 'APP-001' }),
  ecarterPropositionNotation: async (i, j) => application.ecarterPropositionNotation(await avec(i, j, objets.application(APP_PROPOSITIONS)))({ id: 'APP-001', critere: 'dette' }),
  exporterNotationParc: async (i, j) => application.exporterNotationParc({ ...(await avec(i, j, objets.application())), gabarits: new FabriqueGabaritsMemoire() })(),
  previsualiserImportNotation: async (i, j) => application.previsualiserImportNotation({ ...(await base(i, j)), lecteur: new LecteurClasseurMemoire() })({ nom: 'x.xlsx', contenu: LecteurClasseurMemoire.octetsDe({ feuilles: [{ nom: 'notation', lignes: [['id']] }] }) }),
  appliquerImportNotation: async (i, j) => application.appliquerImportNotation({ ...(await base(i, j)), lecteur: new LecteurClasseurMemoire() })({ nom: 'x.xlsx', contenu: LecteurClasseurMemoire.octetsDe({ feuilles: [{ nom: 'notation', lignes: [['id']] }] }) }),
  // Lien direct initiative → enjeu, tags et export de la liste (LLD initiative-enjeu-tags)
  enjeuxServis: async (i, j) => application.enjeuxServis(await avec(i, j, objets.initiative()))({ initiative: 'INI-001' }),
  parcTags: async (i, j) => application.parcTags(await avec(i, j, objets.initiative({ tags: ['Impact : a'] })))({ type: 'initiative' }),
  exporterListe: async (i, j) => application.exporterListe({ ...(await avec(i, j, objets.initiative())), ecrivain: new application.EcrivainClasseurMemoire() })({ type: 'initiative', format: 'xlsx', colonnes: ['id'] }),
  transformerTags: async (i, j) => application.transformerTags(await avec(i, j, objets.initiative({ tags: ['Impact : a'] })))({ type: 'initiative', transformation: { type: 'renommer_famille', de: 'Impact', vers: 'Impacts' } }),
  lireFiche: async (i, j) => lireFiche(await base(i, j))({ id: INI }),
  listerObjets: async (i, j) => listerObjets(await base(i, j))({ type: 'initiative' }),
  rechercher: async (i, j) => rechercher(await base(i, j))({ texte: 'portail' }),
  // Un porteur ne modifie que ses initiatives : l'objet de test est celui de l'utilisateur éprouvé.
  modifierObjet: async (i, j) => modifierObjet(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, champs: { titre: 'Autre titre' } }),
  gererTacheAdr: async (i, j) => gererTacheAdr(await avec(i, j, objets.adr({ statut: 'soumise' })))({ adr: 'ADR-001' as never, operation: 'ajouter', tache: { libelle: 'Étudier', responsable: 'm.martin', echeance: '2027-01-15' } }),
  changerStatut: async (i, j) => changerStatut(await avec(i, j, objets.initiative()))({ id: INI, vers: 'en_qualification' }),
  gererLien: async (i, j) => gererLien(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, action: 'ajouter', lien: { type: 'vise', cible: 'G-03' as never, niveau: 'reduit' } }),
  chercherReferences: async (i, j) => chercherReferences(await base(i, j))({ texte: 'port', types: ['initiative'] }),
  flash: async (i, j) => flash(await base(i, j))(),
  flashProfil: async (i, j) => lireFlashProfil(await base(i, j))(),
  lireDirections: async (i, j) => lireDirections({ ...(await base(i, j)), directions: new ParametrageDirectionsMemoire() })(),
  lirePlanning: async (i, j) => lirePlanning({ ...(await base(i, j)), planning: new ParametragePlanningMemoire() })(),
  definirPlanning: async (i, j) => definirPlanning({ ...(await base(i, j)), planning: new ParametragePlanningMemoire() })({ dureeMaxTrimestres: 10 }),
  definirDirections: async (i, j) => definirDirections({ ...(await base(i, j)), directions: new ParametrageDirectionsMemoire() })({ directions: [{ code: 'dg', libelle: 'Direction générale', active: true }] }),
  lirePerimetres: async (i, j) => lirePerimetres({ ...(await base(i, j)), perimetres: new ParametragePerimetresMemoire() })(),
  definirPerimetre: async (i, j) => definirPerimetre({ ...(await base(i, j)), perimetres: new ParametragePerimetresMemoire() })({ utilisateur: 'm.martin', portefeuilles: ['digital'], directions: [] }),
  noterVisite: async (i, j) => noterVisite({ ...(await base(i, j)), visites: new JournalVisitesMemoire() })(),
  // Idéation (UX-E17) : ouvert à toute personne authentifiée (lecture, dépôt, soutien, commentaire) ; incorporer, écarter, remettre à l'étude : gouvernance.
  listerIdees: async (i, j) => application.listerIdees(await avecIdee(i, j))(),
  lireIdee: async (i, j) => application.lireIdee(await avecIdee(i, j))({ id: IDE }),
  lireDocumentIdee: async (i, j) => application.lireDocumentIdee(await avecIdee(i, j))({ id: IDE, chemin: 'documents/IDE-001/x.png' }).then((r) => (r.ok || r.erreur.code === 'non_autorise' || r.erreur.code === 'non_authentifie' ? r : ({ ok: true, valeur: null } as const))),
  enjeuxPourIdees: async (i, j) => application.enjeuxPourIdees(await avecIdee(i, j))(),
  piocherIdees: async (i, j) => application.piocherIdees(await avecIdee(i, j))(),
  mesMatchs: async (i, j) => application.mesMatchs(await avecIdee(i, j))(),
  deposerIdee: async (i, j) => application.deposerIdee(await avecIdee(i, j))({ titre: 'Une nouvelle idée' }),
  modifierIdee: async (i, j) => application.modifierIdee(await avecIdee(i, j))({ id: IDE, titre: 'Titre corrigé' }),
  joindreDocumentIdee: async (i, j) => application.joindreDocumentIdee(await avecIdee(i, j))({ id: IDE, nom: 'note.pdf', contenu: new Uint8Array([1]) }),
  soutenirIdee: async (i, j) => application.soutenirIdee(await avecIdee(i, j))({ id: IDE }),
  passerIdee: async (i, j) => application.passerIdee(await avecIdee(i, j))({ id: IDE, passee: true }),
  commenterIdee: async (i, j) => application.commenterIdee(await avecIdee(i, j))({ id: IDE, texte: 'Une bonne idée' }),
  incorporerIdee: async (i, j) => application.incorporerIdee(await avecIdee(i, j))({ id: IDE, portefeuille: 'commerce', categorie: 'evolution' }),
  ecarterIdee: async (i, j) => application.ecarterIdee(await avecIdee(i, j))({ id: IDE, motif: 'autre' }),
  remettreALEtude: async (i, j) => application.remettreALEtude(await avecIdee(i, j, 'ecartee'))({ id: IDE }),
  // Rapprochement des doublons (UX-E24) : les lectures d'idées sont du pot commun ; les commandes d'idées laissent entrer tout rôle sauf lecteur ; les initiatives : architecte et gouvernance.
  ideesProchesDuTexte: async (i, j) => application.ideesProchesDuTexte(await avecPaires(i, j))({ titre: 'Un titre' }),
  rapprochementIdee: async (i, j) => application.rapprochementIdee(await avecPaires(i, j))({ id: 'IDE-001' }),
  separerIdees: async (i, j) => application.separerIdees(await avecPaires(i, j))({ a: 'IDE-001', b: 'IDE-002' }),
  lierIdees: async (i, j) => application.lierIdees(await avecPaires(i, j))({ a: 'IDE-001', b: 'IDE-002' }),
  fusionnerIdees: async (i, j) => application.fusionnerIdees(await avecPaires(i, j))({ gardee: 'IDE-001', absorbee: 'IDE-002' }),
  annulerFusionIdee: async (i, j) => {
    const d = await avecPaires(i, j)
    const absorbee = { ...IDEE_TEST('a_l_etude'), id: 'IDE-002', statut: 'archivee', archive: { motif: 'fusion', statutAvant: 'a_l_etude', par: 'x', le: '2026-11-28' },
      fusion: { dans: 'IDE-001', par: 'x', le: '2026-11-28', soutiensAjoutes: [], enjeuxAjoutes: [] } }
    await d.depot.ecrire(absorbee as never, 'x')
    await d.index.indexer(absorbee as never)
    return application.annulerFusionIdee(d)({ id: 'IDE-002' })
  },
  doublonsInitiatives: async (i, j) => application.doublonsInitiatives(await avecInitiativesPaires(i, j))(),
  separerInitiatives: async (i, j) => application.separerInitiatives(await avecInitiativesPaires(i, j))({ a: 'INI-001', b: 'INI-002' }),
  lierInitiatives: async (i, j) => application.lierInitiatives(await avecInitiativesPaires(i, j))({ a: 'INI-001', b: 'INI-002' }),
  fusionnerInitiatives: async (i, j) => application.fusionnerInitiatives(await avecInitiativesPaires(i, j))({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' }),
  annulerFusionInitiative: async (i, j) =>
    application.annulerFusionInitiative({ ...(await avec(i, j, objets.initiative(), objets.initiative({
      id: 'INI-002', statut: 'abandonnee', motifAbandon: 'Fusionnée dans INI-001', dateAbandon: '2026-11-28', statutAvantAbandon: 'en_instruction',
      fusion: { dans: 'INI-001', par: 'x', le: '2026-11-28', decision: 'DEC-001', reprise: { liens: [], tags: [], piecesJointes: [], decisions: [], budgetAvant: null, datesAvant: null } },
    }))), pairesRapprochement: new application.DepotPairesRapprochementMemoire() })({ id: 'INI-002' }),
  // Ménage et durée de vie (I5) : architecte seulement.
  archiverIdees: async (i, j) => application.archiverIdees(await avecIdee(i, j))({ ids: [IDE] }),
  // L'idée de test est à l'étude : un rôle accepté reçoit `statut_invalide`, ce qui prouve que le contrôle de rôle est passé.
  restaurerIdee: async (i, j) => application.restaurerIdee(await avecIdee(i, j))({ id: IDE }).then((r) => (r.ok || r.erreur.code === 'non_autorise' || r.erreur.code === 'non_authentifie' ? r : ({ ok: true, valeur: null } as const))),
  supprimerIdee: async (i, j) => application.supprimerIdee({ ...(await avecIdee(i, j)) })({ id: IDE, motif: 'Propos déplacé' }),
  expirerIdees: async (i, j) => application.expirerIdees(await avecIdee(i, j))(),
  lireParametrageIdees: async (i, j) => application.lireParametrageIdees({ ...(await avecIdee(i, j)), parametrageIdees: new application.ParametrageIdeesMemoire() })(),
  modifierParametrageIdees: async (i, j) => application.modifierParametrageIdees({ ...(await avecIdee(i, j)), parametrageIdees: new application.ParametrageIdeesMemoire() })({ dureeVieJours: 90, rappelJours: 7 }),
  carteCapacites: async (i, j) => carteCapacites(await base(i, j))(),
  matriceTime: async (i, j) => matriceTime(await base(i, j))(),
  matriceGaps: async (i, j) => matriceGaps(await base(i, j))({ colonnes: 'toutes', portee: 'non_traites', priorites: ['p1'] }),
  decisionsEnAttente: async (i, j) => decisionsEnAttente(await base(i, j))({ groupe: 'instance' }),
  proposerQualification: async (i, j) => proposerQualification(await base(i, j))({ id: INI, documents: [{ nom: 'e.md', nature: 'edb', texte: 'x' }] }),
  qualifierDepuisEdb: async (i, j) => qualifierDepuisEdb(await base(i, j))({ id: INI, documents: [{ nom: 'e.md', nature: 'edb', texte: 'x' }] }),
  genererBrouillonAdr: async (i, j) => genererBrouillonAdr(await base(i, j))({ initiative: INI, decideur: 'DSI', bloquant: false }),
  redigerBrouillonDecision: async (i, j) => redigerBrouillonDecision(await base(i, j))({ titre: 'x', decideur: 'DSI' }),
  // Porte de l'initiative dont l'utilisateur est porteur (UX-E35) : l'architecte comme le porteur la proposent.
  soumettreDecision: async (i, j) => soumettreDecision(await avec(i, j, iniRevue(i), Objet.parse({ ...decisionRevue(), statut: 'brouillon' })))({ id: DEC_REVUE }),
  desinscrireAdr: async (i, j) => desinscrireAdr(await avec(i, j, objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: null, dureeMin: null, issue: null }] }), objets.revue()))({ id: 'ADR-001' as never, revue: REV }),
  inscrireAdrARevue: async (i, j) => inscrireAdrARevue(await avec(i, j, objets.adr({ statut: 'soumise' }), objets.revue()))({ id: 'ADR-001' as never, revue: REV }),
  deciderAdr: async (i, j) =>
    deciderAdr(await avec(i, j, objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: REV, issue: null }] }), objets.revue({ statut: 'ordre_du_jour_valide' })))({ id: 'ADR-001' as never, revue: REV, issue: 'accepte', motif: 'Validé' }),
  rendreDecision: async (i, j) => {
    const deps = await avec(i, j, objets.adr({ statut: 'soumise', options: [{ id: 'O1', titre: 'Option 1', recommandee: false, effet: null }, { id: 'O2', titre: 'Option 2', recommandee: false, effet: null }], compteurOptions: 2, liens: [{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: null, issue: null }] }), objets.revue({ statut: 'ordre_du_jour_valide', animateur: 'u' }))
    const lue = await deps.depot.lire('ADR-001' as never)
    return rendreDecision(deps)({ id: 'ADR-001' as never, revue: REV, optionRetenue: 'aucune', motif: 'Sans suite', empreintes: lue.ok ? { 'ADR-001': empreinteObjet(lue.valeur) } : {} })
  },
  comprendreOptionDecision: async (i, j) => comprendreOptionDecision(await avec(i, j, objets.adr({ statut: 'soumise' })))({ id: 'ADR-001', phrase: 'Décaler' }),
  proposerOptionsDecision: async (i, j) => proposerOptionsDecision(await avec(i, j, objets.adr({ statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }, { type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: null }], options: [{ id: 'O1', titre: 'x', recommandee: false, effet: null }], compteurOptions: 1, arbitrage: { nature: 'dependance_non_tenue', ecartJours: 45, options: [] } }), objets.initiative(), objets.initiative({ id: 'INI-002' })))({ id: 'ADR-001' }),
  lireActionDecision: async (i, j) => lireActionDecision(await avec(i, j, objets.adr({ statut: 'soumise' })))({ id: 'ADR-001', phrase: 'Prévenir avant le 15/01' }),
  proposerSuitesDecision: async (i, j) => proposerSuitesDecision(await avec(i, j, objets.adr({ statut: 'soumise', options: [{ id: 'O1', titre: 'x', recommandee: false, effet: null }], compteurOptions: 1 })))({ id: 'ADR-001', option: 'O1' }),
  demarrerSeance: async (i, j) => demarrerSeance(await avec(i, j, objets.revue({ statut: 'ordre_du_jour_valide', date: '2026-11-29' })))({ revue: REV }),
  reglerPointSeance: async (i, j) =>
    reglerPointSeance(await avec(i, j, objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 10, issue: null }] }), objets.revue({ statut: 'ordre_du_jour_valide' })))({ revue: REV, decision: 'ADR-001' as never, dureeMin: 20 }),
  inscrireDecision: async (i, j) => application.inscrireDecision(await avec(i, j, objets.adr({ statut: 'soumise' }), objets.revue({ statut: 'planifiee' })))({ revue: REV, decision: 'ADR-001' as never }),
  replanifierPoint: async (i, j) =>
    application.replanifierPoint(await avec(i, j, objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 10, issue: null }] }), objets.revue({ statut: 'planifiee' }), objets.revue({ id: 'REV-2027-01', statut: 'planifiee', date: '2027-01-20' })))({ decision: 'ADR-001' as never, de: REV, vers: 'REV-2027-01' as never }),
  deposerDossierPresente: async (i, j) =>
    application.deposerDossierPresente({ ...(await avec(i, j, iniRevue(i), decisionRevue())), lecteurDocuments: { lire: () => ({ ok: true, valeur: { format: 'pptx', passages: [] } }) } })({ decision: DEC_REVUE, nom: 'a.pptx', contenu: Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 1]) }),
  proposerScenariosDossier: async (i, j) =>
    application.proposerScenariosDossier({ ...(await avec(i, j, iniRevue(i), decisionRevue())), lecteurDocuments: { lire: () => ({ ok: true, valeur: { format: 'pptx', passages: [] } }) } })({ decision: DEC_REVUE, source: 'echange', message: 'Deux scénarios' }),
  telechargerDossierPresente: async (i, j) =>
    application.telechargerDossierPresente(await avec(i, j, objets.adr({ statut: 'soumise', document: { nature: 'lien', url: 'https://documents.exemple.fr/revue/note.pdf', libelle: 'Note', par: 'a.durand', le: '2026-11-29' } })))({ decision: 'ADR-001' as never }),
  remplacerAdr: async (i, j) =>
    remplacerAdr(await avec(i, j, objets.adr({ statut: 'acceptee' }), objets.adr({ id: 'ADR-002', statut: 'acceptee' })))({ id: 'ADR-001' as never, remplacePar: 'ADR-002' as never }),
  genererSchema: async (i, j) => genererSchema(await base(i, j))({ initiative: INI, niveau: 'c1' }),
  regenererSchema: async (i, j) => regenererSchema(await base(i, j))({ initiative: INI, niveau: 'c1', contenu: { elements: [{ cle: 's', nom: 'S', type: 'systeme', description: '', application: null, technologies: '', x: null, y: null }], relations: [] } }),
  enregistrerSchema: async (i, j) => enregistrerSchema(await base(i, j))({ initiative: INI, niveau: 'c1', face: 'actuel', revision: 0, contenu: { elements: [{ cle: 's', nom: 'S', type: 'systeme', description: '', application: null, technologies: '', x: null, y: null }], relations: [] } }),
  proposerMiseEnPageSchema: async (i, j) => proposerMiseEnPageSchema(await base(i, j))({ initiative: INI, niveau: 'c1', contenu: { elements: [{ cle: 's', nom: 'S', type: 'systeme', description: '', application: null, technologies: '', x: null, y: null }], relations: [] } }),
  reconstruireSchemaDepuisFichier: async (i, j) => reconstruireSchemaDepuisFichier({ ...(await base(i, j)), assistant: new AssistantFactice([JSON.stringify({ boites: [{ cle: 's', nom: 'S', type: 'systeme', description: '', technologies: '', position: null }], flux: [], marques: [], explication: '' })]) })({ initiative: INI, niveau: 'c1', fichier: 'iVBORw0KGgo=' }),
  retirerCibleSchema: async (i, j) => retirerCibleSchema(await base(i, j))({ initiative: INI, niveau: 'c1' }),
  lireSchema: async (i, j) => lireSchema(await base(i, j))({ initiative: INI, niveau: 'c1' }),
  genererDossier: async (i, j) => genererDossier(await base(i, j))({ initiative: INI, format: 'pptx' }),
  importerTranscription: async (i, j) => importerTranscription({ ...(await avec(i, j, objets.revue({ statut: 'ordre_du_jour_valide' }))), transcriptions: { manuel: new SourceTranscriptionsMemoire('manuel', { reference: 'r', intervenants: [], segments: [{ locuteur: 'A', debut: null, texte: 'x' }] }) } })({ revue: REV, fournisseur: 'manuel', fichier: { nom: 'x.txt', contenu: new Uint8Array([65]) } }),
  lireTranscriptionRevue: async (i, j) => lireTranscriptionRevue(await avec(i, j, objets.revue()))({ revue: REV }),
  proposerIssuesDepuisTranscription: async (i, j) => {
    const d = await avecPropositions(i, j)
    const sortie = JSON.stringify({ issues: [], actions: [] })
    return proposerIssuesDepuisTranscription({ ...d, assistant: new AssistantFactice([sortie]) })({ revue: REV })
  },
  proposerDepuisTranscription: async (i, j) => {
    const d = await avecPropositions(i, j)
    return proposerDepuisTranscription({ ...d, assistant: new AssistantFactice([JSON.stringify({ issues: [], actions: [] })]) })({ revue: REV })
  },
  validerPropositionsRevue: async (i, j) => validerPropositionsRevue(await avecPropositions(i, j))({ revue: REV, issues: [], actions: [] }),
  retenirCompteRendu: async (i, j) => retenirCompteRendu(await avecPropositions(i, j))({ revue: REV }),
  appliquerIssuesRetenues: async (i, j) => appliquerIssuesRetenues(await avecPropositions(i, j))({ revue: REV }),
  lirePropositionsRevue: async (i, j) => lirePropositionsRevue(await avecPropositions(i, j))({ revue: REV }),
  lireJurisprudence: async (i, j) => lireJurisprudence(await base(i, j))({ id: 'REG-SAAS-02' as never }),
  proposerDecisionsComparables: async (i, j) => proposerDecisionsComparables({ ...(await base(i, j)), assistant: new AssistantFactice([]) })({ initiative: INI }),
  importerCommentaires: async (i, j) => {
    const d = await avecPropositions(i, j)
    return importerCommentaires(d)({ revue: REV, commentaires: [{ objet: 'ADR-001' as never, segments: [1] }] })
  },
  lireFournisseursTranscription: async (i, j) => lireFournisseursTranscription(await base(i, j))(),
  lireInvitationRevue: async (i, j) => lireInvitationRevue({ ...(await avec(i, j, objets.revue())), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' } })({ revue: REV }),
  genererSlideDecision: async (i, j) => genererSlideDecision(await avec(i, j, objets.adr()))({ adr: 'ADR-001' as never }),
  exporterSlideDecision: async (i, j) => exporterSlideDecision(await avec(i, j, objets.adr()))({ adr: 'ADR-001' as never }),
  genererPackRevue: async (i, j) => genererPackRevue(await avec(i, j, objets.revue()))({ revue: REV }),
  planifierRevue: async (i, j) => planifierRevue(await base(i, j))({ organe: 'design_authority', date: '2026-12-03', dureeMin: 60 }),
  proposerOrdreDuJour: async (i, j) => proposerOrdreDuJour(await avec(i, j, objets.revue()))({ revue: REV }),
  validerOrdreDuJour: async (i, j) => validerOrdreDuJour(await avec(i, j, objets.revue()))({ revue: REV, sujets: [] }),
  gererActionRevue: async (i, j) => gererActionRevue(await avec(i, j, objets.revue()))({ revue: REV, operation: 'ajouter', action: { libelle: 'Suivre', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire', release: null } }),
  redigerCompteRendu: async (i, j) => redigerCompteRendu(await avec(i, j, objets.revue()))({ revue: REV, compteRendu: '## Décisions' }),
  cloreRevue: async (i, j) => cloreRevue(await avec(i, j, objets.revue({ statut: 'ordre_du_jour_valide' })))({ revue: REV, actions: [] }),
  ajouterCommentaire: async (i, j) => ajouterCommentaire(await base(i, j))({ id: INI, texte: 'ok' }),
  telechargerPieceJointe: async (i, j) => {
    const d = await base(i, j)
    const jointe = await joindreDocument({ ...d, identite: IdentiteMemoire.avecRoles('x', 'architecte'), journal: new JournalAccesMemoire() })({ id: INI, nom: 'a.pdf', contenu: new Uint8Array([1]) })
    return telechargerPieceJointe(d)({ id: INI, chemin: jointe.ok ? jointe.valeur.chemin : '' })
  },
  joindreDocument: async (i, j) => joindreDocument(await base(i, j))({ id: INI, nom: 'a.pdf', contenu: new Uint8Array([1]) }),
  creerInitiative: async (i, j) => creerInitiative(await base(i, j))({ titre: 'x', categorie: 'evolution' }),
  repondreQualification: async (i, j) => repondreQualification(await base(i, j))({ id: INI, question: 'enjeu', reponse: 'x', valide: false }),
  lierInitiative: async (i, j) => lierInitiative(await base(i, j))({ id: INI, action: 'ajouter', lien: { type: 'vise', cible: 'G-03' as never, niveau: 'reduit' } }),
  evaluerRegle: async (i, j) => evaluerRegle(await base(i, j))({ id: INI, regle: 'REG-SAAS-02' as never, evaluation: 'conforme' }),
  classerInitiative: async (i, j) => classerInitiative(await base(i, j))({ id: INI, classement: 'cible' }),
  changerEtapeInitiative: async (i, j) => changerEtapeInitiative(await base(i, j))({ id: INI, vers: 'en_qualification' }),
  renseignerValeur: async (i, j) => renseignerValeur(await base(i, j))({ id: INI, valeur: { horizonMois: 6 } }),
  rattacherInitiative: async (i, j) => rattacherInitiative(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, portefeuille: 'digital' }),
  creerPortefeuille: async (i, j) => creerPortefeuille({ ...(await base(i, j)), ecrivainPortefeuilles: new ParametragePortefeuillesMemoire() })({ code: 'finance', libelle: 'Finance' }),
  modifierPortefeuille: async (i, j) => {
    const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'finance', libelle: 'Finance' }], origines: [] })
    return modifierPortefeuille({ ...(await base(i, j)), portefeuilles: pf, ecrivainPortefeuilles: pf })({ code: 'finance', libelle: 'Finance et achats' })
  },
  lirePortefeuilles: async (i, j) => lirePortefeuilles(await base(i, j))(),
  lireEquipes: async (i, j) => lireEquipes({ ...(await base(i, j)), portefeuilles: new ParametragePortefeuillesMemoire() })(),
  lireEcartEquipes: async (i, j) => lireEcartEquipes({ ...(await base(i, j)), portefeuilles: new ParametragePortefeuillesMemoire() })({ trimestre: '2027-T1' }),
  apercuEcartEquipes: async (i, j) => apercuEcartEquipes({ ...(await base(i, j)), portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }] }) })({ trimestre: '2027-T1', portefeuille: 'digital', enveloppe: 400_000 }),
  apercuCoutEquipe: async (i, j) => apercuCoutEquipe({ ...(await base(i, j)), portefeuilles: new ParametragePortefeuillesMemoire() })({ coutInternes: 300_000 }),
  creerEquipe: async (i, j) => {
    const pf = new ParametragePortefeuillesMemoire()
    return creerEquipe({ ...(await base(i, j)), portefeuilles: pf, ecrivainEquipes: pf })({ libelle: 'Équipe X', portefeuille: null })
  },
  modifierEquipe: async (i, j) => {
    const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [], equipes: [{ code: 'eq_x', libelle: 'Équipe X', portefeuille: null, personnes: 2, active: true }] })
    return modifierEquipe({ ...(await base(i, j)), portefeuilles: pf, ecrivainEquipes: pf })({ code: 'eq_x', personnes: 3 })
  },
  affecterEquipeInitiative: async (i, j) => {
    const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [], equipes: [{ code: 'eq_x', libelle: 'Équipe X', portefeuille: null, personnes: 2, active: true }] })
    return affecterEquipeInitiative({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }))), portefeuilles: pf })({ initiative: INI, equipe: 'eq_x' })
  },
  rattacherEquipe: async (i, j) => {
    const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [], equipes: [{ code: 'eq_x', libelle: 'Équipe X', portefeuille: null, personnes: 2, active: true }] })
    return rattacherEquipe({ ...(await avec(i, j, objets.initiative({ lots: [{ id: 'INI-001-L1', titre: 'Lot', statut: 'a_planifier', equipe: 'Autre' }], compteurLots: 1 }))), portefeuilles: pf })({ texte: 'Autre', equipe: 'eq_x' })
  },
  alertesInitiative: async (i, j) => alertesInitiative(await base(i, j))({ id: INI }),
  lireAgenda: async (i, j) => lireAgenda(await base(i, j))(),
  lireEcheancesInstances: async (i, j) => lireEcheancesInstances(await base(i, j))(),
  definirPriorite: async (i, j) => definirPriorite(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, priorite: 'p2' }),
  noterWsjf: async (i, j) => noterWsjf(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, wsjf: { valeurMetier: 5, urgence: 3, reductionRisque: 2, taille: 3 } }),
  proposerArbitrage: async (i, j) => proposerArbitrage(await avec(i, j, objets.initiative({ id: 'INI-001' }), objets.initiative({ id: 'INI-002' })))({ nature: 'adherence_conflit', initiatives: ['INI-001' as never, 'INI-002' as never] }),
  lireExtensions: async (i, j) => lireExtensions(await base(i, j))(),
  decrireTypeSaisie: async (i, j) => decrireTypeSaisie(await base(i, j))({ type: 'initiative' }),
  lireAlertesDecision: async (i, j) => lireAlertesDecision(await avec(i, j, objets.adr()))({ id: 'ADR-001' as never }),
  ajouterLot: async (i, j) => ajouterLot(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ initiative: INI, titre: 'Lot' }),
  modifierLot: async (i, j) => modifierLot(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', lots: [{ id: 'INI-001-L1', titre: 'Lot', statut: 'a_planifier' }], compteurLots: 1 })))({ lot: 'INI-001-L1' as never, titre: 'x' }),
  changerStatutLot: async (i, j) => changerStatutLot(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', lots: [{ id: 'INI-001-L1', titre: 'Lot', statut: 'a_planifier' }], compteurLots: 1 })))({ lot: 'INI-001-L1' as never, vers: 'planifie' }),
  supprimerLot: async (i, j) => supprimerLot(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', lots: [{ id: 'INI-001-L1', titre: 'Lot', statut: 'a_planifier' }], compteurLots: 1 })))({ lot: 'INI-001-L1' as never }),
  listerLots: async (i, j) => listerLots(await base(i, j))(),
  lireLotsInitiative: async (i, j) => lireLotsInitiative(await base(i, j))({ id: INI }),
  lireDependancesInitiative: async (i, j) => lireDependancesInitiative(await base(i, j))({ id: INI }),
  lireDependancesNonTenues: async (i, j) => lireDependancesNonTenues(await base(i, j))(),
  lireAdherences: async (i, j) => lireAdherences(await base(i, j))(),
  lireMatriceAdherences: async (i, j) => lireMatriceAdherences(await base(i, j))(),
  lireOrdreConstruction: async (i, j) => lireOrdreConstruction(await base(i, j))(),
  lireParametrageAdherences: async (i, j) => lireParametrageAdherences(await base(i, j))(),
  qualifierAdherence: async (i, j) =>
    qualifierAdherence(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }), objets.initiative({ id: 'INI-002' })))({ a: INI, b: 'INI-002', qualification: 'voisinage' }),
  abandonnerInitiative: async (i, j) =>
    abandonnerInitiative(await avec(i, j, objets.initiative(), objets.initiative({ id: 'INI-002' })))({ initiative: INI, autre: 'INI-002' as never, motif: 'Doublon' }),
  reactiverInitiative: async (i, j) => reactiverInitiative(await avec(i, j, objets.initiative({ statut: 'abandonnee', motifAbandon: 'Doublon', dateAbandon: '2026-12-01', statutAvantAbandon: 'en_instruction' })))({ initiative: INI }),
  genererNoteArbitrage: async (i, j) => genererNoteArbitrage(await avec(i, j, objets.initiative(), objets.initiative({ id: 'INI-002' })))({ a: INI, b: 'INI-002' }),
  proposerQualificationAdherence: async (i, j) =>
    proposerQualificationAdherence(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }), objets.initiative({ id: 'INI-002' })))({ a: INI, b: 'INI-002' }),
  declarerDependance: async (i, j) => declarerDependance(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }), objets.initiative({ id: 'INI-002' })))({ source: INI, cible: 'INI-002' }),
  retirerDependance: async (i, j) => retirerDependance(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', liens: [{ type: 'depend_de', cible: 'INI-002' }] }), objets.initiative({ id: 'INI-002' })))({ source: INI, cible: 'INI-002' }),
  lireValidation: async (i, j) => lireValidation(await base(i, j))({ id: INI }),
  // Revues d'engagement (UX-E21-R4) : l'initiative a une porte A ouverte, avec un avis « avec réserves » ; la décision liée est soumise.
  preparerRevue: async (i, j) => preparerRevue(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, type: 'a' }),
  modifierRevue: async (i, j) => modifierRevue(await avec(i, j, iniRevue(i)))({ id: INI, revue: REVUE, precision: 'Phase 1' }),
  retirerRevue: async (i, j) => retirerRevue(await avec(i, j, iniRevue(i)))({ id: INI, revue: REVUE, motif: 'Demandée par erreur' }),
  renseignerAttenduRevue: async (i, j) => renseignerAttenduRevue(avecAttenduManuel(await avec(i, j, iniRevue(i))))({ id: INI, revue: 'INI-001-E2' as never, code: 'note_comite', statut: 'fourni' }),
  forcerAttendu: async (i, j) => forcerAttendu(await avec(i, j, iniRevue(i)))({ id: INI, revue: REVUE, code: 'archi_simple', motif: 'Réserves levées' }),
  demanderAvisArchitectureRevue: async (i, j) => demanderAvisArchitectureRevue(await avec(i, j, iniRevue(i)))({ id: INI, revue: REVUE }),
  proposerDecisionRevue: async (i, j) => proposerDecisionRevue(await avec(i, j, iniRevue(i)))({ revue: REVUE }),
  definirOptionsDecision: async (i, j) => definirOptionsDecision(await avec(i, j, iniRevue(i), decisionRevue()))({ decision: DEC_REVUE, options: [{ id: 'O1' as never, titre: 'Demande du projet' }] }),
  definirDocumentDecision: async (i, j) => definirDocumentDecision(await avec(i, j, iniRevue(i), decisionRevue()))({ decision: DEC_REVUE, document: { nature: 'lien', url: 'https://documents.exemple.fr/revue/note.pdf', libelle: 'Note' } }),
  // L'architecte rend au nom du décideur comme animateur de la séance où la décision est inscrite.
  rendreDecisionRevue: async (i, j) => rendreDecisionRevue(await avec(i, j, iniRevue(i), Objet.parse({ ...decisionRevue(), liens: [...decisionRevue().liens, { type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: 10, issue: null }] }), objets.revue({ statut: 'ordre_du_jour_valide', animateur: 'u' })))({ decision: DEC_REVUE, optionRetenue: 'O1' as never, choix: 'valide', seance: REV }),
  definirCriteresDecision: async (i, j) => definirCriteresDecision(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }), Objet.parse({ ...objets.adr(), id: 'DEC-052', typeDecision: 'arbitrage', statut: 'brouillon' })))({ decision: 'DEC-052' as never, criteres: [{ libelle: 'Coût' }] }),
  rattacherDecisionRevue: async (i, j) => rattacherDecisionRevue(await avec(i, j, iniRevue(i), Objet.parse({ ...decisionRevue(), liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }] })))({ decision: DEC_REVUE, revue: 'INI-001-E2' as never }),
  rouvrirDecision: async (i, j) => rouvrirDecision(await avec(i, j, Objet.parse({ ...objets.adr(), id: 'DEC-053', typeDecision: 'adr', statut: 'acceptee', optionRetenue: 'O1', dateDecision: '2026-11-25' })))({ decision: 'DEC-053' as never, motif: 'Fait nouveau' }),
  lireSuiviConsomme: async (i, j) => lireSuiviConsomme({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE }))), extensions: ['budget'] })({}),
  demanderBudget: async (i, j) => demanderBudget({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE }))), extensions: ['budget'] })({ id: INI, sens: 'hausse', capex: 100, opex: 0, justification: 'x' }),
  desinscrireDecision: async (i, j) => application.desinscrireDecision(await avec(i, j, objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: REV, ordre: null, dureeMin: null, issue: null }] }), objets.revue()))({ id: 'ADR-001' as never, revue: REV }),
  reporterPoint: async (i, j) => reporterPoint(await avec(i, j, objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: null, issue: null }] }), objets.revue({ statut: 'tenue' })))({ revue: REV, decision: 'ADR-001' as never, motif: 'Manque de temps' }),
  lireDemandesSeance: async (i, j) => lireDemandesSeance({ ...(await avec(i, j, objets.revue({ id: 'INS-01', typeInstance: 'comite_investissement', organe: null }))), extensions: ['budget'] })({ id: 'INS-01' as never }),
  lireDemandesAInscrire: async (i, j) => lireDemandesAInscrire({ ...(await avec(i, j, objets.revue({ id: 'INS-01', typeInstance: 'comite_investissement', organe: null }))), extensions: ['budget'] })({ id: 'INS-01' as never }),
  lireDemandesInitiative: async (i, j) => lireDemandesInitiative({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE }))), extensions: ['budget'] })({ id: INI }),
  apercuDemande: async (i, j) => apercuDemande({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE }))), extensions: ['budget'] })({ id: INI }),
  lireAtterrissageInitiative: async (i, j) => lireAtterrissageInitiative({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE }))), extensions: ['budget'] })({ id: INI }),
  rouvrirPorte: async (i, j) => rouvrirPorte(await avec(i, j, iniTranchee(i), decisionTranchee()))({ decision: DEC_REVUE, motif: 'Fait nouveau' }),
  lirePreparationPorte: async (i, j) => lirePreparationPorte(await avec(i, j, iniRevue(i)))({ id: INI, porte: 'b' }),
  lireProchaineEtape: async (i, j) => lireProchaineEtape(await avec(i, j, iniRevue(i)))({ id: INI }),
  lireRevues: async (i, j) => lireRevues(await avec(i, j, iniRevue(i)))({ id: INI }),
  lireDecisionRevue: async (i, j) => lireDecisionRevue(await avec(i, j, iniRevue(i), decisionRevue()))({ decision: DEC_REVUE }),
  lireGestesDecision: async (i, j) => application.lireGestesDecision(await avec(i, j, objets.adr()))({ id: 'ADR-001' as ObjetId }),
  lireGesteDecision: async (i, j) => application.lireGesteDecision(await avec(i, j, objets.adr()))({ id: 'ADR-001' as never }),
  lireSeanceGeste: async (i, j) => application.lireSeanceGeste(await avec(i, j, objets.revue()))({ id: REV }),
  proposerComplexite: async (i, j) => proposerComplexite(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI }),
  validerComplexite: async (i, j) => validerComplexite(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, complexite: 'complexe' }),
  preparerDossierRevue: async (i, j) => preparerDossierRevue(await avec(i, j, iniRevue(i)))({ revue: 'INI-001-E2' as never }),
  marquerInitiativeLivree: async (i, j) => marquerInitiativeLivree(await avec(i, j, objets.initiative({ validation: 'en_realisation' })))({ id: INI }),
  // Capacité (L5-E01) : l'extension est active dans ces essais, le rôle est la première chose contrôlée
  // Extension Budget (UX-E04)
  listerExercices: async (i, j) => listerExercices({ ...(await base(i, j)), extensions: ['budget'] })(),
  lireExercice: async (i, j) => lireExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: EXE }),
  creerExercice: async (i, j) => creerExercice({ ...(await base(i, j)), extensions: ['budget'] })({ annee: 2028, titre: 'Budget 2028' }),
  definirParametresExercice: async (i, j) => definirParametresExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: EXE, enveloppe: 1_000 }),
  definirParametresPortefeuilleExercice: async (i, j) => definirParametresPortefeuilleExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: EXE, portefeuille: 'digital', enveloppe: 1_000 }),
  heriterTjmExercice: async (i, j) => application.heriterTjmExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: EXE }),
  lireTjm: async (i, j) => application.lireTjm({ ...(await base(i, j)), portefeuilles: new ParametragePortefeuillesMemoire() })(),
  valoriserCharge: async (i, j) => application.valoriserCharge({ ...(await base(i, j)), portefeuilles: new ParametragePortefeuillesMemoire() })({ jours: 10, nature: 'interne' }),
  definirTjmGlobal: async (i, j) => application.definirTjmGlobal({ ...(await base(i, j)), ecrivainTjm: new ParametragePortefeuillesMemoire() })({ interne: 650 }),
  definirTjmPortefeuille: async (i, j) => {
    const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'finance', libelle: 'Finance' }], origines: [] })
    return application.definirTjmPortefeuille({ ...(await base(i, j)), portefeuilles: pf, ecrivainTjm: pf })({ code: 'finance', interne: 650 })
  },
  definirTjmEquipe: async (i, j) => {
    const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [], equipes: [{ code: 'eq_x', libelle: 'Équipe X', portefeuille: null, personnes: 2, active: true }] })
    return application.definirTjmEquipe({ ...(await base(i, j)), portefeuilles: pf, ecrivainTjm: pf })({ code: 'eq_x', externe: 520 })
  },
  definirFonctionTransverse: async (i, j) => definirFonctionTransverse({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: EXE, code: 'pmo', pourcentage: 3 }),
  lireMontantsInitiative: async (i, j) => lireMontantsInitiative({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: INI, exercice: EXE }),
  lirePlanningBudgetInitiative: async (i, j) => lirePlanningBudgetInitiative({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: INI }),
  lireTotauxInitiative: async (i, j) => lireTotauxInitiative({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ id: INI, exercice: EXE }),
  lireSynthesePortefeuilles: async (i, j) => lireSynthesePortefeuilles({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({}),
  listerMontantsExercice: async (i, j) => listerMontantsExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ exercice: EXE }),
  definirSousEnveloppes: async (i, j) => definirSousEnveloppes({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }))), extensions: ['budget'] })({ id: INI, sousEnveloppes: [{ libelle: null, montant: 100, nature: 'capex', source: 'interne' }] }),
  declarerDepassement: async (i, j) => declarerDepassement({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE, lots: [{ id: `${INI}-L1`, titre: 'Réalisation', statut: 'a_planifier', dureeTrimestres: 4, parDefaut: true }], compteurLots: 1, campagneRetenue: 'EXE-2027-A', coutTotalAlloue: 1_000_000 }))), extensions: ['budget'] })({ id: INI, motif: 'x', ajustements: [{ lot: `${INI}-L1`, delta: 1 }], simuler: true }),
  definirRunInitiative: async (i, j) => definirRunInitiative({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }))), extensions: ['budget'] })({ id: INI, run: { annuel: 10, debut: 'livraison', nature: 'tma' } }),
  definirDemarrage: async (i, j) => definirDemarrage({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }))), extensions: ['budget'] })({ id: INI, demarrage: '2027-T1' }),
  definirCalendrier: async (i, j) => definirCalendrier(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, saisie: { mode: 'debut', debut: '2027-T1', duree: 2 } }),
  apercuCalendrier: async (i, j) => apercuCalendrier(await avec(i, j, objets.initiative()))({ id: INI, saisie: { mode: 'debut', debut: '2027-T1', duree: 2 } }),
  definirTransversesInitiative: async (i, j) => definirTransversesInitiative({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }))), extensions: ['budget'] })({ id: INI, transversesPct: { architecture: 10 } }),
  lireRoadmapCampagne: async (i, j) => lireRoadmapCampagne({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ exercice: EXE }),
  lireRoadmapBudget: async (i, j) => lireRoadmapBudget({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ exercice: EXE }),
  lireRoadmapCapacitaire: async (i, j) => lireRoadmapCapacitaire({ ...(await avec(i, j, objets.exercice())), extensions: ['budget', 'capacite'] })({ exercice: EXE }),
  proposerLissageCampagne: async (i, j) => proposerLissageCampagne({ ...(await avec(i, j, objets.exercice())), extensions: ['budget', 'capacite'] })({ exercice: EXE }),
  appliquerLissageCampagne: async (i, j) => appliquerLissageCampagne({ ...(await avec(i, j, objets.exercice())), extensions: ['budget', 'capacite'] })({ exercice: EXE, decalages: [{ initiative: INI, empreinte: 'x', de: '2027-T1', a: '2027-T2' }] }),
  previsualiserPassageExercice: async (i, j) => previsualiserPassageExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'], cliches: new DepotDocumentsFigesMemoire<Cliche>() })({ exercice: EXE }),
  ouvrirExerciceSuivant: async (i, j) => ouvrirExerciceSuivant({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'], cliches: new DepotDocumentsFigesMemoire<Cliche>() })({ exercice: EXE, titre: 'Budget suivant' }),
  arbitrerInitiatives: async (i, j) => arbitrerInitiatives({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }))), extensions: ['budget'] })({ exercice: EXE, initiatives: [INI], priorite: 'p2' }),
  retenirInitiative: async (i, j) => retenirInitiative({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE, statutBudget: 'non_retenue' }))), extensions: ['budget'] })({ id: INI, exercice: EXE }),
  definirEtalement: async (i, j) => definirEtalement({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE }))), extensions: ['budget'] })({ id: INI, exercice: EXE, build: 100 }),
  listerCampagnes: async (i, j) => listerCampagnes(await avecCampagnes(i, j))({ exercice: EXE }),
  listerRepriseEngagees: async (i, j) => listerRepriseEngagees(await avecCampagnes(i, j))({ exercice: EXE }),
  ouvrirCampagne: async (i, j) => ouvrirCampagne(await avecCampagnes(i, j))({ exercice: EXE, nature: 'periode', debut: 3, portefeuilles: ['digital'] }),
  ajouterPortefeuilleACampagne: async (i, j) => ajouterPortefeuilleACampagne(await avecCampagnes(i, j))({ campagne: T1, portefeuilles: ['data'] }),
  modifierCampagne: async (i, j) => modifierCampagne(await avecCampagnes(i, j))({ campagne: T1, nature: 'periode', debut: 1, portefeuilles: ['digital', 'data'] }),
  annulerOuvertureCampagne: async (i, j) => annulerOuvertureCampagne(await avecCampagnes(i, j))({ campagne: T1 }),
  rouvrirCampagne: async (i, j) => rouvrirCampagne(await avecCampagnes(i, j))({ campagne: 'EXE-2027-T2' as never, motif: 'Oubli' }),
  cloturerCampagne: async (i, j) => cloturerCampagne({ ...(await avecCampagnes(i, j)), cliches: new DepotDocumentsFigesMemoire<Cliche>() })({ campagne: T1, titre: 'Clôture T1' }),
  cloturerExercice: async (i, j) => cloturerExercice({ ...(await avec(i, j, objets.exercice({ campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }] }))), extensions: ['budget'], cliches: new DepotDocumentsFigesMemoire<Cliche>() })({ exercice: EXE, titre: 'Clôture 2027' }),
  previsualiserCloture: async (i, j) => previsualiserCloture(await avecCampagnes(i, j))({ campagne: T1 }),
  previsualiserOuvertureCampagne: async (i, j) => previsualiserOuvertureCampagne(await avecCampagnes(i, j))({ exercice: EXE, nature: 'periode', debut: 3, portefeuilles: ['digital'] }),
  retenirDansCampagne: async (i, j) => retenirDansCampagne(await avecCampagnes(i, j))({ id: INI, campagne: T1 }),
  retirerDeCampagne: async (i, j) => retirerDeCampagne(await avecCampagnes(i, j, { campagneRetenue: 'EXE-2027-T1' }))({ id: INI }),
  reprendreEngagees: async (i, j) => reprendreEngagees(await avecCampagnes(i, j, { statutBudget: 'engagee' }))({ exercice: EXE, initiatives: [INI] }),
  acterAjustement: async (i, j) => acterAjustement({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE }))), extensions: ['budget'] })({ id: INI, exercice: EXE, coutTotal: 100 }),
  deposerDocumentGouvernance: async (i, j) => deposerDocumentGouvernance(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ initiative: INI, type: 'hld', nom: 'hld.pdf', contenu: new Uint8Array([1]) }),
  proposerNoteCadrage: async (i, j) => {
    const documents = new StockageDocumentsMemoire()
    const chemin = await documents.deposer(INI, '.md', LecteurDocumentsMemoire.octetsDe({ format: 'md', passages: [{ repere: '§ A', texte: 'Périmètre : deux sites.' }] }))
    const piece = { nom: 'cadrage.md', chemin, type: 'text/markdown', ajoutePar: 'x', date: '2026-12-01' }
    const d = await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', piecesJointes: [piece] }))
    return proposerNoteCadrage({ ...d, documents, assistant: new AssistantFactice([JSON.stringify({ perimetre: 'Deux sites.', horsPerimetre: '', enjeux: [] })]) })({ id: INI })
  },
  redigerNoteCadrage: async (i, j) => { const o = objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }); return redigerNoteCadrage(await avec(i, j, o))({ id: INI, empreinte: empreinteObjet(o), perimetre: 'p' }) },
  definirChargeTransverse: async (i, j) => { const o = objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }); return definirChargeTransverse({ ...(await avec(i, j, o, objets.exercice())), extensions: ['budget'] })({ id: INI, empreinte: empreinteObjet(o), pourcentage: 10 }) },
  chiffrerInitiative: async (i, j) => {
    const o = objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })
    return chiffrerInitiative({ ...(await avec(i, j, o)), extensions: ['budget'] })({ id: INI, empreinte: empreinteObjet(o), porte: 'a' })
  },
  completerOpportunite: async (i, j) => {
    const o = objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })
    return completerOpportunite(await avec(i, j, o))({ id: INI, empreinte: empreinteObjet(o), titre: 'Autre titre' })
  },
  enregistrerLots: async (i, j) => enregistrerLots(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' })))({ id: INI, avecLots: false, lots: [] }),
  previsualiserCreation: async (i, j) => previsualiserCreation(await avec(i, j, objets.initiative()))({}),
  previsualiserChargeEquipes: async (i, j) => previsualiserChargeEquipes(await avec(i, j, objets.initiative()))({ id: INI, avecLots: false }),
  previsualiserArbitrage: async (i, j) => previsualiserArbitrage({ ...(await avec(i, j, objets.exercice(), objets.initiative())), extensions: ['budget'] })({ id: INI, exercice: EXE, coutTotal: 1 }),
  lireFicheArbitrage: async (i, j) => lireFicheArbitrage({ ...(await avec(i, j, objets.exercice(), objets.initiative())), extensions: ['budget'] })({ id: INI, exercice: EXE }),
  reviserResteAFaire: async (i, j) => reviserResteAFaire({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE, campagneRetenue: 'EXE-2027-A' }))), extensions: ['budget'] })({ id: INI, exercice: EXE, resteAFaire: 100, dureeRestante: 1 }),
  releverConsomme: async (i, j) => releverConsomme({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE, demarrage: '2026-T1' }))), extensions: ['budget'] })({ id: INI, trimestre: '2026-T1', euros: 100 }),
  modulerTrimestres: async (i, j) => modulerTrimestres({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE, demarrage: '2026-T4' }))), extensions: ['budget'] })({ id: INI, trimestres: [{ trimestre: '2026-T4', montant: 100 }] }),
  demanderRallonge: async (i, j) => demanderRallonge({ ...(await avec(i, j, objets.exercice(), objets.initiative({ porteur: i.utilisateur()?.id ?? 'x', ...CHIFFREE, demarrage: '2026-T1', consomme: [{ trimestre: '2026-T1', euros: 900_000, jours: null, source: 'saisie', le: '2026-01-01', par: 'x' }] }))), extensions: ['budget'] })({ id: INI, montant: 100, capex: 100, justification: 'x' }),
  retirerDemande: async (i, j) => retirerDemande({ ...(await avec(i, j, objets.exercice(), objets.initiative({ id: 'INI-001', porteur: i.utilisateur()?.id ?? 'x' }), Objet.parse({ ...objets.adr(), id: 'DEC-051', typeDecision: 'arbitrage', statut: 'soumise', decideur: 'a_designer', corps: 'Rallonge', typeInstance: 'comite_investissement', demandeBudgetaire: { motif: 'rallonge', sens: 'hausse', initiative: 'INI-001', exercice: null, montant: 100, capex: 100, opex: 0, justification: 'x', situation: { budget: 1, atterrissage: 2, ecart: 1 }, demandeLe: '2026-11-29', demandePar: 'x' } }))), extensions: ['budget'] })({ decision: 'DEC-051' as never }),
  lireSyntheseExercice: async (i, j) => lireSyntheseExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ exercice: EXE }),
  listerSynthesesCampagnes: async (i, j) => listerSynthesesCampagnes({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ exercice: EXE }),
  lireGrilleCampagne: async (i, j) => lireGrilleCampagne({ ...(await avec(i, j, objets.exercice({ campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }] }))), extensions: ['budget'] })({ campagne: 'EXE-2027-A' }),
  lireCoutValeurCampagne: async (i, j) => lireCoutValeurCampagne({ ...(await avec(i, j, objets.exercice({ campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }] }))), extensions: ['budget'] })({ campagne: 'EXE-2027-A' }),
  lireSyntheseCampagne: async (i, j) => lireSyntheseCampagne({ ...(await avec(i, j, objets.exercice({ campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }] }))), extensions: ['budget'] })({ campagne: 'EXE-2027-A' }),
  previsualiserResteAFaire: async (i, j) => previsualiserResteAFaire({ ...(await avec(i, j, objets.exercice(), objets.initiative({ ...CHIFFREE, campagneRetenue: 'EXE-2027-A' }))), extensions: ['budget'] })({ id: INI, exercice: EXE }),
  definirAnnotationArbitrage: async (i, j) => definirAnnotationArbitrage({ ...(await avec(i, j, objets.initiative({ porteur: i.utilisateur()?.id ?? 'x' }))), extensions: ['budget'] })({ id: INI, annotation: 'Note' }),
  definirStatutBudget: async (i, j) => definirStatutBudget({ ...(await avec(i, j, objets.initiative())), extensions: ['budget'] })({ id: INI, statut: 'qualifiee' }),
  lireRoadmapVues: async (i, j) => lireRoadmapVues({ ...(await base(i, j)) })(),
  exporterRoadmap: async (i, j) => exporterRoadmap({ ...(await base(i, j)) })(),
  exporterSlideGantt: async (i, j) => exporterSlideGantt({ ...(await base(i, j)) })(),
  exporterSlideGaps: async (i, j) => exporterSlideGaps({ ...(await base(i, j)) })(),
  exporterSlideApplications: async (i, j) => exporterSlideApplications({ ...(await base(i, j)) })(),
  exporterSlideReglesEcart: async (i, j) => exporterSlideReglesEcart({ ...(await base(i, j)) })(),
  exporterSlideTime: async (i, j) => exporterSlideTime({ ...(await base(i, j)) })(),
  exporterSlideDecisions: async (i, j) => exporterSlideDecisions({ ...(await base(i, j)) })(),
  exporterSlideLots: async (i, j) => exporterSlideLots({ ...(await base(i, j)) })(),
  exporterSlideCapacites: async (i, j) => exporterSlideCapacites({ ...(await base(i, j)) })(),
  exporterSlideEquipes: async (i, j) => exporterSlideEquipes({ ...(await base(i, j)) })(),
  exporterSlideEnjeux: async (i, j) => exporterSlideEnjeux({ ...(await base(i, j)) })(),
  exporterSlideInstance: async (i, j) => exporterSlideInstance({ ...(await avec(i, j, objets.revue())) })({ revue: REV }),
  exporterSlideBudget: async (i, j) => exporterSlideBudget({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ exercice: EXE }),
  exporterSlideCoutEquipes: async (i, j) => exporterSlideCoutEquipes({ ...(await base(i, j)), portefeuilles: new ParametragePortefeuillesMemoire() })({ trimestre: '2027-T1' }),

  // Chat assistant (L3-E01) : une conversation du propriétaire existe déjà quand le use case la vise
  lireEtatChat: async (i, j) => lireEtatChat({ ...(await base(i, j)), conversations: new DepotConversationsMemoire() })(),
  creerConversation: async (i, j) => creerConversation({ ...(await base(i, j)), conversations: new DepotConversationsMemoire() })(),
  listerConversations: async (i, j) => listerConversations({ ...(await base(i, j)), conversations: new DepotConversationsMemoire() })(),
  lireConversation: async (i, j) => {
    const conversations = new DepotConversationsMemoire()
    const c = await conversations.creer(i.utilisateur()?.id ?? 'u', '2026-11-30T10:00:00.000Z')
    return lireConversation({ ...(await base(i, j)), conversations })({ id: c.id })
  },
  supprimerConversation: async (i, j) => {
    const conversations = new DepotConversationsMemoire()
    const c = await conversations.creer(i.utilisateur()?.id ?? 'u', '2026-11-30T10:00:00.000Z')
    return supprimerConversation({ ...(await base(i, j)), conversations })({ id: c.id })
  },
  envoyerMessage: async (i, j) => {
    const conversations = new DepotConversationsMemoire()
    const c = await conversations.creer(i.utilisateur()?.id ?? 'u', '2026-11-30T10:00:00.000Z')
    const deps = { ...(await base(i, j)), conversations, conversationnel: new AssistantFactice() }
    const cas = application.composerUseCases({ ...deps, notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'x', langue: 'fr' } })
    return cas.envoyerMessage({ conversation: c.id, texte: 'Bonjour' })
  },
  creerApplication: async (i, j) => creerApplication(await base(i, j))({ titre: 'CRM', nature: 'saas', hebergement: 'saas', criticite: 'haute' }),
  deposerFichierChat: async (i, j) => {
    const conversations = new DepotConversationsMemoire()
    const c = await conversations.creer(i.utilisateur()?.id ?? 'u', '2026-11-30T10:00:00.000Z')
    return deposerFichierChat({ ...(await base(i, j)), conversations })({ conversation: c.id, nom: 'a.md', contenu: LecteurDocumentsMemoire.octetsDe({ format: 'md', passages: [{ repere: 'p', texte: 'texte' }] }) })
  },
  confirmerProposition: async (i, j) => (await avecProposition(i, j)).cas.confirmerProposition({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1', jeton: JETON }),
  confirmerModification: async (i, j) => (await avecProposition(i, j, true)).cas.confirmerModification({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1', jeton: JETON }),
  confirmerMasse: async (i, j) => (await avecProposition(i, j, 'masse')).cas.confirmerMasse({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1', jeton: JETON }),
  confirmerCommande: async (i, j) => (await avecProposition(i, j, 'commande')).cas.confirmerCommande({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1', jeton: JETON }),
  reprendreMasse: async (i, j) => (await avecProposition(i, j, 'interrompue')).cas.reprendreMasse({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1' }),
  retirerFichierChat: async (i, j) => {
    const conversations = new DepotConversationsMemoire()
    const c = await conversations.creer(i.utilisateur()?.id ?? 'u', '2026-11-30T10:00:00.000Z')
    // Un fichier F1 déjà déposé (écrit directement : le dépôt a son propre contrôle, qui ne doit pas se mêler à celui du retrait).
    await conversations.ecrire({ ...c, fichiers: [{ id: 'F1', nom: 'a.md', format: 'md', taille: 5, caracteres: 5, passages: [{ repere: 'p', texte: 'texte' }], deposeLe: c.creeLe, retireLe: null }] })
    return retirerFichierChat({ ...(await base(i, j)), conversations })({ conversation: c.id, fichier: 'F1' })
  },
  arreterMasse: async (i, j) => (await avecProposition(i, j, 'en_cours')).cas.arreterMasse({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1' }),
  lireLignesMasse: async (i, j) => (await avecProposition(i, j, 'masse')).cas.lireLignesMasse({ id: (await avecProposition.derniere()).conv, proposition: 'PRO-1' }),
  telechargerArbitrage: async (i, j) => (await avecProposition(i, j, 'source')).cas.telechargerArbitrage({ id: (await avecProposition.derniere()).conv, proposition: 'PRO-1' }),
  annulerProposition: async (i, j) => (await avecProposition(i, j)).cas.annulerProposition({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1' }),
  modifierProposition: async (i, j) => (await avecProposition(i, j)).cas.modifierProposition({ conversation: (await avecProposition.derniere()).conv, proposition: 'PRO-1', jeton: JETON, modifications: [] }),
  consulterConnaissance: async (i, j) => consulterConnaissance({ ...(await base(i, j)), connaissance: new ConnaissanceMemoire() })({ question: 'initiative' }),

  exporterReferentiel: async (identite, journal) => exporterReferentiel({ horloge: new HorlogeFixe(), identite, journal, exportReferentiel: new ExportReferentielMemoire() })(),
  analyserJeuDonnees: async (identite, journal) => analyserJeuDonnees({ ...(await jeuAcces(identite, journal)) })({ nom: 'jeu-demo.zip', octets: ZIP }),
  chargerJeuDonnees: async (identite, journal) => chargerJeuDonnees({ ...(await jeuAcces(identite, journal)) })({ nom: 'jeu-demo.zip', octets: ZIP, sauvegarde: false }),
  lireSante: async (i, j) => lireSante({ ...(await base(i, j)) })({}),
  lireLicence: async (i, j) => lireLicence({ ...(await base(i, j)) })(),
  reindexer: async (identite, journal) => {
    const horloge = new HorlogeFixe()
    return reindexer({ depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), identite, journal })()
  },
  prendreSnapshot: async (i, j) => prendreSnapshot({ ...(await avecSnapshot(i, j)) })({ exercice: EXE, nom: 'Photo' }),
  acterSnapshot: async (i, j) => acterSnapshot(await avecSnapshot(i, j))({ id: 'CLI-2026-01', seance: 'INS-01', titre: 'Arbitrage' }),
  listerSnapshots: async (i, j) => listerSnapshots(await avecSnapshot(i, j))({ exercice: EXE }),
  comparerSnapshot: async (i, j) => comparerSnapshot(await avecSnapshot(i, j))({ id: 'CLI-2026-01' }),
  previsualiserActe: async (i, j) => previsualiserActe(await avecSnapshot(i, j))({ id: 'CLI-2026-01' }),
  listerArbitragesBudgetaires: async (i, j) => listerArbitragesBudgetaires(await avecSnapshot(i, j))({ exercice: EXE }),
  lireHistoriqueObjet: async (i, j) => lireHistoriqueObjet(await avec(i, j))({ id: ID }),
  listerHistoriqueExercice: async (i, j) => listerHistoriqueExercice({ ...(await avec(i, j, objets.exercice())), extensions: ['budget'] })({ exercice: EXE }),
  listerVersions: async (identite, journal) => {
    const depot = new DepotObjetsMemoire(new HorlogeFixe())
    await depot.ecrire(gap(), 'x')
    return listerVersions({ depot, identite, journal })({ id: ID })
  },
  comparerVersions: async (identite, journal) => {
    const depot = new DepotObjetsMemoire(new HorlogeFixe())
    await depot.ecrire(gap(), 'x')
    return comparerVersions({ depot, identite, journal })({ id: ID, refA: 'courante', refB: 'courante' })
  },
  restaurerVersion: async (identite, journal) => {
    const horloge = new HorlogeFixe()
    const depot = new DepotObjetsMemoire(horloge)
    await depot.ecrire(gap(), 'x')
    horloge.avancer()
    await depot.ecrire(gap('Autre'), 'x')
    const ref = (await depot.versions(ID))[0]?.ref ?? ''
    return restaurerVersion({ depot, index: new IndexMemoire(), horloge, identite, journal })({ id: ID, ref })
  },
}

import { proposition as proposeSource } from './chat-source-l5-donnees.ts'

const JETON = 'a'.repeat(48)
/** Une conversation du propriétaire avec une proposition d'initiative en attente. */
const avecProposition = Object.assign(
  async (i: Identite, j: JournalAccesMemoire, mode: boolean | 'masse' | 'source' | 'interrompue' | 'en_cours' | 'commande' = false) => {
    const modification = mode === true
    const masse = mode === 'masse' || mode === 'source' || mode === 'interrompue' || mode === 'en_cours'
    const conversations = new DepotConversationsMemoire()
    const c = await conversations.creer(i.utilisateur()?.id ?? 'u', '2026-11-29T10:00:00.000Z')
    const edition = { cible: 'INI-011' as never, type: 'initiative' as const, titre: 'Portail', empreinte: 'e1', changements: [{ champ: 'priorite', valeur: 'p1' }], lignes: [], alertes: [], infos: [], bilan: [], source: null }
    const objet = { cle: 'o1', type: 'initiative' as const, champs: { titre: 'Portail', categorie: 'evolution' }, liens: [], fichiers: [] }
    // Une masse d'une ligne sur un objet absent : la confirmation l'essaie et la dit en échec ; la reprise repart de la ligne non tentée.
    const ligne = (bilan: unknown) => ({ cible: 'INI-011', rang: null, titre: 'Portail', empreinte: 'e1', issue: 'modifiee', raison: null, motif: null, champ: null, valeurs: [], cibles: [{ champ: 'priorite', valeur: 'p1' }], bilan })
    const exemple = {
      origine: { genre: 'segment', segment: { origine: 'liste', type: 'initiative', statut: null, filtres: {} }, consigne: [{ champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p1' }] },
      lignes: [ligne(mode === 'interrompue' ? { statut: 'non_tentee', etapes: [], erreur: null } : null)], comptes: { lignes: 1, modifiees: 1, inchangees: 0, refusees: 0 }, alertes: [], infos: [], traitees: 0, bilan: null,
    }
    const masseUtilisee = mode === 'source' ? proposeSource('fichier').masse : exemple
    await conversations.ecrire({
      ...c, propositions: [{ id: 'PRO-1', jeton: JETON, creeLe: '2026-11-29T10:00:00.000Z', expireLe: '2027-01-01T00:00:00.000Z', statut: mode === 'interrompue' ? 'echec' : mode === 'en_cours' ? 'en_cours' : 'en_attente', fondeeSurDonnees: false, objets: modification || masse || mode === 'commande' ? [] : [objet], synthese: [], resultat: [], erreur: mode === 'interrompue' ? { code: 'masse_interrompue' } : null, collecte: null, modification: modification ? edition : null, creation: null, masse: masse ? (masseUtilisee as never) : null, commande: mode === 'commande' ? { commande: 'definirPriorite', entree: { id: 'INI-011', priorite: 'p1' }, resume: 'Priorité', sansApercu: false, effets: [], differences: [], empreintes: {}, bilan: null } : null, prealables: [], raisonAnnulation: null }],
    })
    ultime = c.id
    const d = await base(i, j)
    const cas = application.composerUseCases({ ...d, ecrivain: { ecrire: () => new Uint8Array([1]) }, conversations, aleatoire: new AleatoireFixe(), notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'x', langue: 'fr' } })
    return { cas }
  },
  { derniere: async () => ({ conv: ultime }) },
)
let ultime = ''

/** Les use cases sont ceux de la composition (ce que l'API et le chat exposent), pas les exports de l'index. */
const COMPOSES = Object.keys(application.composerUseCases({} as application.DepsApplication))

describe('contrôle d\'accès dans chaque use case', () => {
  it('garde : chaque use case de la composition est déclaré dans la matrice et dans ce test', () => {
    expect(COMPOSES.length).toBeGreaterThan(100)
    for (const nom of COMPOSES) {
      expect(Object.keys(PERMISSIONS), `${nom} absent de PERMISSIONS`).toContain(nom)
      expect(Object.keys(USECASES), `${nom} sans test de refus`).toContain(nom)
    }
  })

  it('chaque action de la matrice a au moins un rôle reconnu', () => {
    for (const [action, roles] of Object.entries(PERMISSIONS)) {
      expect(roles.length, action).toBeGreaterThan(0)
      for (const r of roles) expect(ROLES, action).toContain(r)
    }
  })

  for (const [nom, lancer] of Object.entries(USECASES)) {
    const permis: readonly Role[] = PERMISSIONS[nom as Action]

    it(`${nom} : refuse et journalise un utilisateur non authentifié`, async () => {
      const journal = new JournalAccesMemoire()
      const r = await lancer(new IdentiteMemoire(), journal)
      expect(r).toEqual({ ok: false, erreur: { code: 'non_authentifie' } satisfies ErreurMetier })
      expect(journal.refus_).toHaveLength(1)
      expect(journal.refus_[0]).toMatchObject({ usecase: nom, raison: 'non_authentifie' })
      expect(journal.refus_[0]).not.toHaveProperty('utilisateur')
    })

    // Idéation (LLD § 3.1) : une action ouverte aux authentifiés laisse entrer une identité sans rôle ; rien d'autre.
    if (application.ouverteAuxAuthentifies(nom as Action)) {
      it(`${nom} : accepte un utilisateur authentifié sans aucun rôle (AUTHENTIFIES)`, async () => {
        const journal = new JournalAccesMemoire()
        const r = await lancer(IdentiteMemoire.avecRoles('u'), journal)
        expect(r.ok).toBe(true)
        expect(journal.refus_).toHaveLength(0)
      })
    } else it(`${nom} : refuse un utilisateur sans aucun rôle`, async () => {
      const journal = new JournalAccesMemoire()
      const r = await lancer(IdentiteMemoire.avecRoles('sans.groupe'), journal)
      expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: nom } })
      expect(journal.refus_[0]).toEqual({ utilisateur: 'sans.groupe', usecase: nom, raison: 'role_insuffisant', ...(journal.refus_[0]?.objet === undefined ? {} : { objet: journal.refus_[0]?.objet }) })
    })

    for (const role of ROLES) {
      if (permis.includes(role)) {
        it(`${nom} : accepte le rôle ${role}`, async () => {
          const journal = new JournalAccesMemoire()
          const r = await lancer(IdentiteMemoire.avecRoles('u', role), journal)
          expect(r.ok, JSON.stringify(r)).toBe(true)
          expect(journal.refus_).toHaveLength(0)
        })
      } else {
        it(`${nom} : refuse le rôle ${role}`, async () => {
          const journal = new JournalAccesMemoire()
          const r = await lancer(IdentiteMemoire.avecRoles('u', role), journal)
          expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: nom } })
          expect(journal.refus_).toHaveLength(1)
        })
      }
    }
  }
})

describe('autoriser', () => {
  it('cumule les rôles d\'un utilisateur dans plusieurs groupes', () => {
    const r = autoriser({ identite: IdentiteMemoire.avecRoles('u', 'lecteur', 'decideur'), journal: new JournalAccesMemoire() }, 'deciderAdr')
    expect(r.ok).toBe(true)
  })

  it('un architecte ne décide pas un ADR (la décision appartient au décideur)', () => {
    const r = autoriser({ identite: IdentiteMemoire.avecRoles('u', 'architecte'), journal: new JournalAccesMemoire() }, 'deciderAdr')
    expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'deciderAdr' } })
  })

  it('le journal ne reçoit que l\'utilisateur, le use case, l\'objet et la raison', () => {
    const journal = new JournalAccesMemoire()
    autoriser({ identite: IdentiteMemoire.avecRoles('u', 'lecteur'), journal }, 'restaurerVersion', 'G-03')
    expect(journal.refus_).toEqual([{ utilisateur: 'u', usecase: 'restaurerVersion', objet: 'G-03', raison: 'role_insuffisant' }])
  })

  it('l\'auteur d\'une restauration est l\'utilisateur courant', async () => {
    const horloge = new HorlogeFixe()
    const depot = new DepotObjetsMemoire(horloge)
    await depot.ecrire(gap('Avant'), 'x')
    horloge.avancer()
    await depot.ecrire(gap('Après'), 'x')
    const ref = (await depot.versions(ID))[0]?.ref ?? ''
    const r = await restaurerVersion({
      depot, index: new IndexMemoire(), horloge, identite: IdentiteMemoire.avecRoles('z.martin', 'architecte'), journal: new JournalAccesMemoire(),
    })({ id: ID, ref })
    expect(r.ok && r.valeur.modifiePar).toBe('z.martin')
  })
})

describe('soumettreDecision : le porteur ne propose que la porte de son initiative (UX-E35)', () => {
  const porteur = (): Identite => IdentiteMemoire.avecRoles('u', 'porteur')
  it("refuse un ADR au porteur", async () => {
    const j = new JournalAccesMemoire()
    const r = await soumettreDecision(await avec(porteur(), j, objets.adr({ corps: 'x' })))({ id: 'ADR-001' as never })
    expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'soumettreDecision' } })
    expect(j.refus_[0]).toMatchObject({ usecase: 'soumettreDecision', raison: 'role_insuffisant' })
  })
  it("refuse la porte d'une initiative portée par un autre", async () => {
    const j = new JournalAccesMemoire()
    const autre = IdentiteMemoire.avecRoles('quelqu.un', 'porteur')
    const r = await soumettreDecision(await avec(porteur(), j, iniRevue(autre), Objet.parse({ ...decisionRevue(), statut: 'brouillon' })))({ id: DEC_REVUE })
    expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'soumettreDecision' } })
  })
})
