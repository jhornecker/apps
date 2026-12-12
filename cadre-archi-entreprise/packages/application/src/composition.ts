import type { DepsEcriture } from './commandes/commun.ts'
import { ajouterCommentaire } from './commandes/ajouter-commentaire.ts'
import {
  changerEtapeInitiative, classerInitiative, creerInitiative, evaluerRegle, lierInitiative, renseignerValeur, repondreQualification,
} from './commandes/initiatives.ts'
import { deciderAdr, desinscrireAdr, inscrireAdrARevue, soumettreDecision, redigerBrouillonDecision, remplacerAdr } from './commandes/decisions.ts'
import { cloreRevue, gererActionRevue, planifierRevue, redigerCompteRendu, proposerOrdreDuJour, validerOrdreDuJour } from './commandes/seances.ts'
import { accepterNcParAdr, leverNc, ouvrirNc, rattacherNcAGap } from './commandes/non-conformites.ts'
import { rattacherCapacite } from './commandes/rattacher-capacite.ts'
import { supprimerCapacite } from './commandes/supprimer-capacite.ts'
import { creerApplication, creerCapacite, creerEnjeu, creerGap, creerRegle, mettreAJourApplication, modifierRegle } from './commandes/referentiel.ts'
import { modifierObjet } from './commandes/modifier-objet.ts'
import { rattacherInitiative } from './commandes/rattacher-initiative.ts'
import { creerPortefeuille } from './commandes/creer-portefeuille.ts'
import { affecterEquipeInitiative, creerEquipe, modifierEquipe, rattacherEquipe } from './commandes/equipes.ts'
import { apercuCoutEquipe, lireEquipes } from './requetes/equipes.ts'
import { apercuEcartEquipes, lireEcartEquipes } from './requetes/ecart-equipes.ts'
import { exporterSlideBudget } from './requetes/exporter-slide-budget.ts'
import { exporterSlideGaps } from './requetes/exporter-slide-gaps.ts'
import { exporterSlideApplications } from './requetes/exporter-slide-applications.ts'
import { exporterSlideReglesEcart } from './requetes/exporter-slide-regles-ecart.ts'
import { exporterSlideTime } from './requetes/exporter-slide-time.ts'
import { exporterSlideInstance } from './requetes/exporter-slide-instance.ts'
import { exporterSlideEnjeux } from './requetes/exporter-slide-enjeux.ts'
import { exporterSlideEquipes } from './requetes/exporter-slide-equipes.ts'
import { exporterSlideCapacites } from './requetes/exporter-slide-capacites.ts'
import { exporterSlideLots } from './requetes/exporter-slide-lots.ts'
import { exporterSlideDecisions } from './requetes/exporter-slide-decisions.ts'
import { exporterSlideGantt } from './requetes/exporter-slide-gantt.ts'
import { exporterSlideCoutEquipes } from './requetes/exporter-slide-cout-equipes.ts'
import { modifierPortefeuille } from './commandes/modifier-portefeuille.ts'
import { ajouterLot, changerStatutLot, modifierLot, supprimerLot } from './commandes/lots.ts'
import { ajouterRelease, definirDocumentGouvernance, deciderRelease, inscrireRelease, leverNcComite, modifierRelease, ouvrirNcComite, requalifierNc, retirerInscription, retirerRelease } from './commandes/mises-en-production.ts'
import { lireComiteMep, lireMisesEnProduction } from './requetes/mises-en-production.ts'
import { lireRoadmapVues } from './requetes/roadmap-vues.ts'
import { exporterReferentiel } from './commandes/exporter-referentiel.ts'
import type { ExportReferentiel } from './ports/export-referentiel.ts'
import type { JournalExport } from './ports/journal-export.ts'
import { exporterRoadmap } from './requetes/exporter-roadmap.ts'
import type { DepotDocumentsFiges } from './ports/depot-documents-figes.ts'
import { ok, type Cliche, type FournisseurTranscription } from '@cadre/domaine'
import { alertesInitiative, lirePortefeuilles } from './requetes/portefeuilles.ts'
import { listerLots } from './requetes/lots.ts'
import { creerExercice, definirFonctionTransverse, definirParametresExercice, definirParametresPortefeuilleExercice } from './commandes/exercice.ts'
import { definirAnnotationArbitrage, definirDemarrage, definirRunInitiative, definirSousEnveloppes, definirStatutBudget, definirTransversesInitiative } from './commandes/budget-initiative.ts'
import { listerExercices, lireExercice } from './requetes/exercice.ts'
import { arbitrerInitiatives } from './commandes/arbitrage-campagne.ts'
import { definirEtalement } from './commandes/etalement.ts'
import { retenirInitiative } from './commandes/retention.ts'
import { acterAjustement } from './commandes/ajustement.ts'
import { previsualiserArbitrage } from './requetes/apercu-arbitrage.ts'
import { reviserResteAFaire } from './commandes/reste-a-faire.ts'
import { previsualiserResteAFaire } from './requetes/reste-a-faire.ts'
import { listerSynthesesCampagnes, lireSyntheseCampagne } from './requetes/synthese-campagnes.ts'
import { lireFicheArbitrage } from './requetes/fiche-arbitrage.ts'
import { lireGrilleCampagne } from './requetes/grille-campagne.ts'
import { lireCoutValeurCampagne } from './requetes/cout-valeur-campagne.ts'
import { lireRoadmapBudget, lireRoadmapCampagne, lireRoadmapCapacitaire } from './requetes/roadmap-campagne.ts'
import { appliquerLissageCampagne, proposerLissageCampagne } from './commandes/lissage-campagne.ts'
import { previsualiserPassageExercice } from './requetes/passage-exercice.ts'
import { ouvrirExerciceSuivant } from './commandes/passage-exercice.ts'
import { cloturerCampagne, cloturerExercice } from './commandes/cloture-campagne.ts'
import { previsualiserCloture, previsualiserOuvertureCampagne } from './requetes/cloture-campagne.ts'
import { acterSnapshot, prendreSnapshot } from './commandes/snapshots.ts'
import { ajouterPortefeuilleACampagne, annulerOuvertureCampagne, modifierCampagne, ouvrirCampagne, reprendreEngagees, retenirDansCampagne, retirerDeCampagne, rouvrirCampagne } from './commandes/campagnes.ts'
import { listerCampagnes, listerRepriseEngagees } from './requetes/campagnes.ts'
import { comparerSnapshot, listerArbitragesBudgetaires, listerSnapshots, previsualiserActe } from './requetes/snapshots.ts'
import { lireMontantsInitiative, listerMontantsExercice } from './requetes/budget-initiative.ts'
import { lireAgenda, lireAlertesDecision, lireEcheancesInstances } from './requetes/registre-decisions.ts'
import { lireExtensions } from './requetes/extensions.ts'
import { lireLotsInitiative } from './requetes/lire-lots.ts'
import { demanderAvisArchitecture, marquerInitiativeLivree, planifierPorte, proposerComplexite, proposerPorte, renseignerAttendu, validerComplexite } from './commandes/validation.ts'
import { lireValidation } from './requetes/validation.ts'
import { lireGestesDecision } from './requetes/gestes-decision.ts'
import { preparerDossierPorte } from './commandes/dossier-porte.ts'
import type { EcrivainEquipes, EcrivainParametragePortefeuilles, LecteurParametragePortefeuilles } from './ports/parametrage-portefeuilles.ts'
import { proposerArbitrage } from './commandes/arbitrage.ts'
import { declarerDependance, retirerDependance } from './commandes/dependances.ts'
import { lireDependancesInitiative, lireDependancesNonTenues } from './requetes/dependances.ts'
import { lireAdherences, lireParametrageAdherences } from './requetes/adherences.ts'
import { abandonnerInitiative, reactiverInitiative } from './commandes/abandon-initiative.ts'
import { proposerQualificationAdherence, qualifierAdherence } from './commandes/qualifier-adherence.ts'
import { lireMatriceAdherences } from './requetes/matrice-adherences.ts'
import { lireOrdreConstruction } from './requetes/lire-ordre-construction.ts'
import { genererNoteArbitrage } from './commandes/note-arbitrage.ts'
import { definirPriorite, noterWsjf } from './commandes/priorite.ts'
import { noterValeur } from './commandes/valeur.ts'
import { apercuValeur } from './requetes/valeur.ts'
import { gererLien } from './commandes/gerer-lien.ts'
import { changerStatut } from './commandes/changer-statut.ts'
import { gererTacheAdr } from './commandes/taches-decision.ts'
import { decisionsEnAttente } from './requetes/decisions-en-attente.ts'
import { flash } from './requetes/flash.ts'
import { lireFlashProfil } from './requetes/flash-profil.ts'
import { lirePerimetres } from './requetes/perimetres.ts'
import { definirPerimetre } from './commandes/perimetres.ts'
import { noterVisite } from './commandes/noter-visite.ts'
import { archiverIdees, expirerIdees, lireParametrageIdees, modifierParametrageIdees, restaurerIdee, supprimerIdee } from './commandes/ideation-menage.ts'
import { commenterIdee, deposerIdee, ecarterIdee, incorporerIdee, joindreDocumentIdee, modifierIdee, passerIdee, remettreALEtude, soutenirIdee } from './commandes/ideation.ts'
import { enjeuxPourIdees, lireDocumentIdee, lireIdee, listerIdees, mesMatchs, piocherIdees } from './requetes/ideation.ts'
import type { DepotReactionsIdees } from './ports/reactions-idees.ts'
import type { ParametrageIdees } from './ports/parametrage-idees.ts'
import type { NomsPersonnes } from './ports/noms-personnes.ts'
import type { CorrespondancePersonnes } from './ports/correspondance-personnes.ts'
import type { DepsIdeation } from './ideation/commun.ts'
import type { JournalVisites } from './ports/journal-visites.ts'
import type { ParametragePerimetres } from './ports/parametrage-perimetres.ts'
import { lireFiche } from './requetes/fiche.ts'
import { listerObjets } from './requetes/lister.ts'
import { enjeuxServis } from './requetes/enjeux-servis.ts'
import { parcTags } from './requetes/parc-tags.ts'
import { exporterListe } from './requetes/exporter-liste.ts'
import { transformerTags } from './commandes/transformer-tags.ts'
import { carteCapacites } from './requetes/carte-capacites.ts'
import { matriceTime } from './requetes/matrice-time.ts'
import { matriceGaps } from './requetes/matrice-gaps.ts'
import { ajouterResultatCle, modifierResultatCle, retirerResultatCle } from './commandes/resultats-cles.ts'
import { lireArbreEnjeux } from './requetes/arbre-enjeux.ts'
import { rechercher } from './requetes/rechercher.ts'
import { chercherReferences } from './requetes/references.ts'
import { reindexer } from './commandes/reindexer.ts'
import { lireLicence, type DepsLicence } from './requetes/licence.ts'
import { lireSante, type DepsSante } from './requetes/sante.ts'
import { joindreDocument, telechargerPieceJointe } from './documents/pieces-jointes.ts'
import { comparerVersions, lireHistoriqueObjet, listerVersions, restaurerVersion } from './historique/usecases.ts'
import { listerHistoriqueExercice } from './requetes/historique-exercice.ts'
import {
  arbitrerObjetImporteParAdr, corrigerObjetImporte, extraireDepuisDocuments, fusionnerObjetImporte, importerDocuments, rejeterObjetImporte, validerObjetImporte, validerObjetsImportes, type DepsImport,
} from './commandes/import.ts'
import { listerLotsImport, lireLotImport, obtenirGabarit } from './requetes/import.ts'
import {
  configurerNotifications, definirPreferencesNotifications, envoyerAlertes, lirePreferencesNotifications, lireReglagesNotifications, type DepsNotifications,
} from './commandes/notifications.ts'
import { genererPackRevue, genererSlideDecision } from './commandes/rendu.ts'
import { genererBrouillonAdr, qualifierDepuisEdb, type DepsAssistant } from './commandes/assistant.ts'
import { genererSchema, regenererSchema } from './commandes/schemas.ts'
import { genererDossier } from './commandes/dossier.ts'
import { importerTranscription, type DepsTranscriptions } from './commandes/transcription.ts'
import { appliquerIssuesRetenues, proposerIssuesDepuisTranscription, validerPropositionsRevue } from './commandes/transcription-propositions.ts'
import { importerCommentaires } from './commandes/commentaires-importes.ts'
import { lirePropositionsRevue } from './requetes/propositions.ts'
import { lireFournisseursTranscription, lireTranscriptionRevue } from './requetes/transcription.ts'
import { lireInvitationRevue } from './requetes/invitation.ts'
import { lireJurisprudence } from './requetes/jurisprudence.ts'
import { proposerDecisionsComparables } from './commandes/jurisprudence-assistant.ts'
import { lireSchema } from './requetes/schema.ts'
import { creerRegistre } from './chat/registre.ts'
import { extensionsActives } from './extensions.ts'
import type { DepsChat } from './chat/deps.ts'
import { creerConversation, envoyerMessage, supprimerConversation, type ConfirmerEnAttente } from './commandes/chat.ts'
import { deposerFichierChat } from './commandes/chat-fichier.ts'
import { retirerFichierChat } from './commandes/chat-fichier-retrait.ts'
import { OUTILS_TABLEAU_LECTURE } from './chat/outils-tableau-lecture.ts'
import { arreterMasse, confirmerMasse, reprendreMasse } from './commandes/chat-masse.ts'
import { lireLignesMasse } from './requetes/chat.ts'
import { telechargerArbitrage } from './requetes/chat-arbitrage.ts'
import { annulerProposition, confirmerModification, confirmerProposition, modifierProposition } from './commandes/chat-proposition.ts'
import { tracerSaisie, type TraceSaisie } from './chat/modification/trace.ts'
import type { CasPrealables } from './chat/modification/cas-saisie.ts'
import { OUTILS_CREATION } from './chat/outils-creation.ts'
import { OUTILS_SOURCE } from './chat/source/outil-remplir.ts'
import { OUTILS_MASSE } from './chat/outils-masse.ts'
import { OUTILS_MASSE_SOURCE } from './chat/outils-masse-source.ts'
import { OUTILS_MODIFICATION } from './chat/outils-modification.ts'
import { lireConversation, lireEtatChat, listerConversations } from './requetes/chat.ts'
import { consulterConnaissance } from './requetes/connaissance.ts'
import type { BaseConnaissance } from './ports/connaissance.ts'
import type { RenduDocuments } from './ports/rendu-documents.ts'
import type { StockageDocuments } from './ports/stockage-documents.ts'
import type { EcrivainClasseur, EcrivainCsv } from './ports/import.ts'
import { lireNotationApplication, lireSeuilsNotation, type DepsSeuilsNotation } from './requetes/notation.ts'
import { renseignerCriteres } from './commandes/renseigner-criteres.ts'
import { retenirNotes } from './commandes/retenir-notes.ts'
import { noterApplication } from './commandes/noter-application.ts'
import { marquerNotationRevue } from './commandes/marquer-notation-revue.ts'
import { modifierSeuilsNotation } from './commandes/seuils-notation.ts'
import { creerTechnologie } from './commandes/creer-technologie.ts'
import { modifierTechnologie } from './commandes/modifier-technologie.ts'
import { rattacherTechnologie } from './commandes/rattacher-technologie.ts'
import { rechercherProduitsEndoflife } from './requetes/rechercher-produits.ts'
import { enregistrerVersion } from './commandes/enregistrer-version.ts'
import { positionnerVersion } from './commandes/positionner-version.ts'
import { retirerVersion } from './commandes/retirer-version.ts'
import { synchroniserTechnologies, type DepsCycleDeVie } from './commandes/synchroniser-technologies.ts'
import { lireCatalogueTechnologies } from './requetes/catalogue-technologies.ts'
import { lireTechnologie } from './requetes/lire-technologie.ts'
import { noterArchitecture } from './commandes/noter-architecture.ts'
import { demanderPropositionsNotation, ecarterPropositionNotation, retenirPropositionsNotation } from './commandes/propositions-notation.ts'
import { ecarterVerdictPropose, proposerVerdicts, retenirVerdictsProposes } from './commandes/verdicts-proposes.ts'
import { appliquerImportNotation, exporterNotationParc, previsualiserImportNotation } from './commandes/import-notation.ts'
import { evaluerFamilles } from './commandes/evaluer-familles.ts'
import { lancerEvaluation } from './commandes/lancer-evaluation.ts'
import { modifierGraphe } from './commandes/modifier-graphe.ts'
import { importerGrapheMarkdown } from './commandes/importer-graphe-markdown.ts'
import { trancherContradiction } from './commandes/trancher-contradiction.ts'
import { validerGraphe } from './commandes/valider-graphe.ts'
import { enregistrerVerdict } from './commandes/enregistrer-verdict.ts'
import { creerNcDepuisEvaluation } from './commandes/creer-nc-depuis-evaluation.ts'
import { redigerAdrEvaluation } from './commandes/rediger-adr-evaluation.ts'
import { validerEvaluation } from './commandes/valider-evaluation.ts'
import { lireNoteArchitecture } from './requetes/lire-note-architecture.ts'
import { lireCarteTime, lireNotationParc } from './requetes/notation-parc.ts'
import { apercuNotation, lireOngletNotation, lireSyntheseNotation } from './requetes/onglet-notation.ts'
import { lireEvaluation } from './requetes/lire-evaluation.ts'
import { lireOngletEvaluations, listerEvaluations } from './requetes/lister-evaluations.ts'
import { telechargerSchemaEvaluation } from './requetes/telecharger-schema-evaluation.ts'
import { lireCorrespondancesStack } from './requetes/correspondances-stack.ts'
import { lireSynchronisationTechnologies } from './requetes/synchronisation-technologies.ts'
import { lireEcranTechnologies } from './requetes/ecran-technologies.ts'
import type { DepotLots } from './ports/depot-lots.ts'
import * as lotsEcriture from './lots-ecriture/moteur.ts'
import { err } from '@cadre/domaine'
import { validation } from './commandes/commun.ts'
import { apercuSeuilsNotation, lireEcranSeuils } from './requetes/ecran-seuils.ts'

/** Tout ce qu'un use case peut demander : adaptateurs de la requête, dont l'identité de l'appelant. */
export type DepsApplication = DepsEcriture & { perimetres?: ParametragePerimetres | undefined; visites?: JournalVisites | undefined; reactions?: DepotReactionsIdees | undefined; parametrageIdees?: ParametrageIdees | undefined; nomsPersonnes?: NomsPersonnes | undefined; correspondancePersonnes?: CorrespondancePersonnes | undefined; journalTechnique?: DepsIdeation['journalTechnique'] } & DepsImport & DepsAssistant & DepsChat & { connaissance?: BaseConnaissance | undefined } & { portefeuilles?: LecteurParametragePortefeuilles | undefined; ecrivainPortefeuilles?: EcrivainParametragePortefeuilles | undefined; ecrivainEquipes?: EcrivainEquipes | undefined } & { cliches?: DepotDocumentsFiges<Cliche> | undefined } & Pick<DepsNotifications, 'notification' | 'parametrage' | 'envois' | 'courrier'> & { exportReferentiel?: ExportReferentiel | undefined; journalExport?: JournalExport | undefined } & Pick<DepsSante, 'observabilite'> & Pick<DepsLicence, 'paliersLicence'> & { ecrivain?: EcrivainClasseur | undefined; ecrivainCsv?: EcrivainCsv | undefined } & { documents: StockageDocuments; rendu: RenduDocuments; tailleMaxDocument?: number; transcriptions?: DepsTranscriptions['transcriptions']; fournisseurDefaut?: FournisseurTranscription } & DepsSeuilsNotation & DepsCycleDeVie & { lots?: DepotLots | undefined }

/**
 * Compose tous les use cases pour une requête. Les routes n'appellent que ce qui sort d'ici :
 * l'identité de la requête est dans `deps`, donc chaque use case contrôle le rôle de son appelant.
 */
export const composerUseCases = (deps: DepsApplication) => {
  const base = composerBase(deps)
  // Le registre d'outils du chat s'appuie sur les use cases composés pour **cette** identité : même rôle, même contrôle d'accès.
  const registre = creerRegistre(base, extensionsActives(deps))
  // Cas d'usage appelés à la confirmation : chaque écriture porte la trace de la saisie de l'assistant (`canal`, `saisie`, UX-E13-L1).
  const casTraces = (trace: TraceSaisie) => composerBase({ ...deps, depot: tracerSaisie(deps.depot, trace) })
  // Le « oui » tapé : le code confirme la proposition en attente (création ou modification), canal `saisie`, sans appeler le modèle.
  // Préalables d'une saisie (UX-E13-L2) : valeur paramétrée créée avant les commandes, avec l'identité de la requête.
  const casPrealables: CasPrealables = { creerPortefeuille: base.creerPortefeuille }
  const confirmerCreation = confirmerProposition(deps, casTraces, casPrealables)
  const confirmerEdition = confirmerModification(deps, casTraces, casPrealables)
  const confirmationMasse = confirmerMasse(deps, casTraces, casPrealables)
  const confirmer: ConfirmerEnAttente = async ({ genre, ...entree }) => {
    const r = await (genre === 'masse' ? confirmationMasse : genre === 'modification' ? confirmerEdition : confirmerCreation)({ ...entree, canal: 'saisie' })
    return r.ok ? ok({ statut: r.valeur.statut }) : r
  }
  // Lots d'écriture (UX-E14) : sans dépôt de lots (maquette, MCP lecture seule), chaque commande répond « fonction inactive ».
  const lots = deps.lots
  const lotsDeps = lots === undefined ? undefined : { ...deps, lots, casTraces: (trace: TraceSaisie) => casTraces(trace) as unknown as lotsEcriture.CasLot }
  const lot = <A extends unknown[], R>(f: (d: lotsEcriture.DepsLots) => (...a: A) => Promise<R>) =>
    (...a: A) => lotsDeps === undefined ? Promise.resolve(err(validation('lots', 'fonction_inactive'))) : f(lotsDeps)(...a)
  return {
    ...base,
    creerLot: lot(lotsEcriture.creerLot),
    lireLot: lot(lotsEcriture.lireLot),
    listerLotsEcriture: lot(lotsEcriture.listerLotsEcriture),
    demanderValidationLot: lot(lotsEcriture.demanderValidation),
    validerLot: lot(lotsEcriture.validerLot),
    refuserLot: lot(lotsEcriture.refuserLot),
    appliquerLot: lot(lotsEcriture.appliquerLot),
    // Chat assistant (L3-E01)
    lireEtatChat: lireEtatChat(deps),
    creerConversation: creerConversation(deps),
    listerConversations: listerConversations(deps),
    lireConversation: lireConversation(deps),
    supprimerConversation: supprimerConversation(deps),
    envoyerMessage: envoyerMessage(deps, { registre, extras: [...OUTILS_CREATION, ...OUTILS_MODIFICATION, ...OUTILS_SOURCE, ...OUTILS_MASSE, ...OUTILS_MASSE_SOURCE, ...OUTILS_TABLEAU_LECTURE], contexte: { lireFiche: base.lireFiche, listerObjets: base.listerObjets }, confirmer }),
    deposerFichierChat: deposerFichierChat(deps),
    retirerFichierChat: retirerFichierChat(deps),
    confirmerProposition: confirmerCreation,
    confirmerModification: confirmerEdition,
    confirmerMasse: confirmationMasse,
    reprendreMasse: reprendreMasse(deps, casTraces),
    arreterMasse: arreterMasse(deps),
    lireLignesMasse: lireLignesMasse(deps),
    telechargerArbitrage: telechargerArbitrage(deps),
    annulerProposition: annulerProposition(deps),
    modifierProposition: modifierProposition(deps),
  }
}

const composerBase = (deps: DepsApplication) => {
  const documents = { ...deps, ...(deps.tailleMaxDocument === undefined ? {} : { tailleMax: deps.tailleMaxDocument }) }
  const ideation = deps
  return {
    // Administration et historique
    reindexer: reindexer(deps),
    lireSante: lireSante(deps),
    lireLicence: lireLicence(deps),
    exporterReferentiel: exporterReferentiel(deps),
    listerVersions: listerVersions(deps),
    comparerVersions: comparerVersions(deps),
    restaurerVersion: restaurerVersion(deps),
    lireHistoriqueObjet: lireHistoriqueObjet(deps),
    listerHistoriqueExercice: listerHistoriqueExercice(deps),
    // Commentaires et pièces jointes
    ajouterCommentaire: ajouterCommentaire(deps),
    joindreDocument: joindreDocument(documents),
    telechargerPieceJointe: telechargerPieceJointe(deps),
    // Initiatives
    creerInitiative: creerInitiative(deps),
    repondreQualification: repondreQualification(deps),
    lierInitiative: lierInitiative(deps),
    evaluerRegle: evaluerRegle(deps),
    classerInitiative: classerInitiative(deps),
    changerEtapeInitiative: changerEtapeInitiative(deps),
    renseignerValeur: renseignerValeur(deps),
    // Portefeuilles, origines et lots (L4-E01)
    rattacherInitiative: rattacherInitiative(deps),
    lirePortefeuilles: lirePortefeuilles(deps),
    creerPortefeuille: creerPortefeuille(deps),
    modifierPortefeuille: modifierPortefeuille(deps),
    // Référentiel des équipes
    lireEquipes: lireEquipes(deps),
    lireEcartEquipes: lireEcartEquipes(deps),
    apercuEcartEquipes: apercuEcartEquipes(deps),
    apercuCoutEquipe: apercuCoutEquipe(deps),
    creerEquipe: creerEquipe(deps),
    modifierEquipe: modifierEquipe(deps),
    affecterEquipeInitiative: affecterEquipeInitiative(deps),
    rattacherEquipe: rattacherEquipe(deps),
    // Extension Budget (UX-E04) : chaque use case exige l'extension active
    listerExercices: listerExercices(deps),
    lireExercice: lireExercice(deps),
    creerExercice: creerExercice(deps),
    definirParametresExercice: definirParametresExercice(deps),
    definirParametresPortefeuilleExercice: definirParametresPortefeuilleExercice(deps),
    definirFonctionTransverse: definirFonctionTransverse(deps),
    lireMontantsInitiative: lireMontantsInitiative(deps),
    listerMontantsExercice: listerMontantsExercice(deps),
    definirSousEnveloppes: definirSousEnveloppes(deps),
    definirRunInitiative: definirRunInitiative(deps),
    definirDemarrage: definirDemarrage(deps),
    definirStatutBudget: definirStatutBudget(deps),
    definirTransversesInitiative: definirTransversesInitiative(deps),
    // Étaler, ajuster, fiche d'arbitrage (UX-E04-F06, F07, L6)
    retenirInitiative: retenirInitiative(deps),
    definirEtalement: definirEtalement(deps),
    acterAjustement: acterAjustement(deps),
    previsualiserArbitrage: previsualiserArbitrage(deps),
    lireFicheArbitrage: lireFicheArbitrage(deps),
    definirAnnotationArbitrage: definirAnnotationArbitrage(deps),
    // Reste à faire (UX-E04-F14)
    reviserResteAFaire: reviserResteAFaire(deps),
    previsualiserResteAFaire: previsualiserResteAFaire(deps),
    // Synthèses de campagne et atterrissage (UX-E04-F13)
    listerSynthesesCampagnes: listerSynthesesCampagnes(deps),
    lireSyntheseCampagne: lireSyntheseCampagne(deps),
    previsualiserCloture: previsualiserCloture(deps),
    previsualiserOuvertureCampagne: previsualiserOuvertureCampagne(deps),
    // Cadre commun et grille d'arbitrage de la campagne (UX-E04-F05, F08)
    lireGrilleCampagne: lireGrilleCampagne(deps),
    lireCoutValeurCampagne: lireCoutValeurCampagne(deps),
    arbitrerInitiatives: arbitrerInitiatives(deps),
    // Roadmap de campagne et lissage (UX-E04-F09), passage d'exercice (UX-E04-F10)
    lireRoadmapCampagne: lireRoadmapCampagne(deps),
    lireRoadmapBudget: lireRoadmapBudget(deps),
    lireRoadmapCapacitaire: lireRoadmapCapacitaire(deps),
    proposerLissageCampagne: proposerLissageCampagne(deps),
    appliquerLissageCampagne: appliquerLissageCampagne(deps),
    previsualiserPassageExercice: previsualiserPassageExercice(deps),
    ouvrirExerciceSuivant: ouvrirExerciceSuivant(deps),
    // Snapshots de la campagne (UX-E04-F04)
    prendreSnapshot: prendreSnapshot(deps),
    acterSnapshot: acterSnapshot(deps),
    listerSnapshots: listerSnapshots(deps),
    comparerSnapshot: comparerSnapshot(deps),
    previsualiserActe: previsualiserActe(deps),
    listerArbitragesBudgetaires: listerArbitragesBudgetaires(deps),
    // Campagnes de l'exercice (UX-E04-F11) et retenue par campagne (UX-E04-F12)
    listerCampagnes: listerCampagnes(deps),
    listerRepriseEngagees: listerRepriseEngagees(deps),
    ouvrirCampagne: ouvrirCampagne(deps),
    ajouterPortefeuilleACampagne: ajouterPortefeuilleACampagne(deps),
    modifierCampagne: modifierCampagne(deps),
    annulerOuvertureCampagne: annulerOuvertureCampagne(deps),
    rouvrirCampagne: rouvrirCampagne(deps),
    cloturerCampagne: cloturerCampagne(deps),
    cloturerExercice: cloturerExercice(deps),
    retenirDansCampagne: retenirDansCampagne(deps),
    retirerDeCampagne: retirerDeCampagne(deps),
    reprendreEngagees: reprendreEngagees(deps),
    alertesInitiative: alertesInitiative(deps),
    ajouterLot: ajouterLot(deps),
    modifierLot: modifierLot(deps),
    changerStatutLot: changerStatutLot(deps),
    supprimerLot: supprimerLot(deps),
    listerLots: listerLots(deps),
    lireLotsInitiative: lireLotsInitiative(deps),
    // Mises en production et comité de mise en production (UX-E16)
    lireMisesEnProduction: lireMisesEnProduction(deps),
    lireComiteMep: lireComiteMep(deps),
    definirDocumentGouvernance: definirDocumentGouvernance(deps),
    ajouterRelease: ajouterRelease(deps),
    modifierRelease: modifierRelease(deps),
    retirerRelease: retirerRelease(deps),
    inscrireRelease: inscrireRelease(deps),
    retirerInscription: retirerInscription(deps),
    deciderRelease: deciderRelease(deps),
    requalifierNc: requalifierNc(deps),
    ouvrirNcComite: ouvrirNcComite(deps),
    leverNcComite: leverNcComite(deps),
    // Dépendances (L4-E02)
    declarerDependance: declarerDependance(deps),
    retirerDependance: retirerDependance(deps),
    lireDependancesInitiative: lireDependancesInitiative(deps),
    lireDependancesNonTenues: lireDependancesNonTenues(deps),
    // Adhérences (L4-E03)
    lireAdherences: lireAdherences(deps),
    lireParametrageAdherences: lireParametrageAdherences(deps),
    lireMatriceAdherences: lireMatriceAdherences(deps),
    lireOrdreConstruction: lireOrdreConstruction(deps),
    qualifierAdherence: qualifierAdherence(deps),
    abandonnerInitiative: abandonnerInitiative(deps),
    reactiverInitiative: reactiverInitiative(deps),
    genererNoteArbitrage: genererNoteArbitrage(deps),
    proposerQualificationAdherence: proposerQualificationAdherence(deps),
    // Priorité et notes du WSJF
    definirPriorite: definirPriorite(deps),
    noterWsjf: noterWsjf(deps),
    noterValeur: noterValeur(deps),
    apercuValeur: apercuValeur(deps),
    lireRoadmapVues: lireRoadmapVues(deps),
    exporterRoadmap: exporterRoadmap(deps),
    exporterSlideCoutEquipes: exporterSlideCoutEquipes(deps),
    exporterSlideBudget: exporterSlideBudget(deps),
    exporterSlideGaps: exporterSlideGaps(deps),
    exporterSlideApplications: exporterSlideApplications(deps),
    exporterSlideReglesEcart: exporterSlideReglesEcart(deps),
    exporterSlideTime: exporterSlideTime(deps),
    exporterSlideInstance: exporterSlideInstance(deps),
    exporterSlideEnjeux: exporterSlideEnjeux(deps),
    exporterSlideEquipes: exporterSlideEquipes(deps),
    exporterSlideCapacites: exporterSlideCapacites(deps),
    exporterSlideLots: exporterSlideLots(deps),
    exporterSlideDecisions: exporterSlideDecisions(deps),
    exporterSlideGantt: exporterSlideGantt(deps),
    // Validation : portes A et B, avis d'architecture, complexité (L4-E10)
    lireValidation: lireValidation(deps),
    lireGestesDecision: lireGestesDecision(deps),
    planifierPorte: planifierPorte(deps),
    renseignerAttendu: renseignerAttendu(deps),
    proposerComplexite: proposerComplexite(deps),
    validerComplexite: validerComplexite(deps),
    demanderAvisArchitecture: demanderAvisArchitecture(deps),
    proposerPorte: proposerPorte(deps),
    marquerInitiativeLivree: marquerInitiativeLivree(deps),
    preparerDossierPorte: preparerDossierPorte(deps),
    // Décisions et instances (L4-E07)
    lireAlertesDecision: lireAlertesDecision(deps),
    lireAgenda: lireAgenda(deps),
    lireEcheancesInstances: lireEcheancesInstances(deps),
    lireExtensions: lireExtensions(deps),
    // ADR
    redigerBrouillonDecision: redigerBrouillonDecision(deps),
    soumettreDecision: soumettreDecision(deps),
    inscrireAdrARevue: inscrireAdrARevue(deps),
    desinscrireAdr: desinscrireAdr(deps),
    deciderAdr: deciderAdr(deps),
    remplacerAdr: remplacerAdr(deps),
    proposerArbitrage: proposerArbitrage(deps),
    // IA embarquée
    qualifierDepuisEdb: qualifierDepuisEdb(deps),
    genererBrouillonAdr: genererBrouillonAdr(deps),
    modifierObjet: modifierObjet(deps),
    gererLien: gererLien(deps),
    changerStatut: changerStatut(deps),
    gererTacheAdr: gererTacheAdr(deps),
    // Non-conformités et référentiel
    ouvrirNc: ouvrirNc(deps),
    accepterNcParAdr: accepterNcParAdr(deps),
    rattacherNcAGap: rattacherNcAGap(deps),
    leverNc: leverNc(deps),
    creerRegle: creerRegle(deps),
    modifierRegle: modifierRegle(deps),
    creerGap: creerGap(deps),
    creerEnjeu: creerEnjeu(deps),
    ajouterResultatCle: ajouterResultatCle(deps),
    modifierResultatCle: modifierResultatCle(deps),
    retirerResultatCle: retirerResultatCle(deps),
    creerCapacite: creerCapacite(deps),
    supprimerCapacite: supprimerCapacite(deps),
    rattacherCapacite: rattacherCapacite(deps),
    mettreAJourApplication: mettreAJourApplication(deps),
    creerApplication: creerApplication(deps),
    // Notation des applications (UX-E10-L1)
    lireNotationApplication: lireNotationApplication(deps),
    lireNotationParc: lireNotationParc(deps),
    lireCarteTime: lireCarteTime(deps),
    lireOngletNotation: lireOngletNotation(deps),
    apercuNotation: apercuNotation(deps),
    lireSyntheseNotation: lireSyntheseNotation(deps),
    renseignerCriteres: renseignerCriteres(deps),
    retenirNotes: retenirNotes(deps),
    noterApplication: noterApplication(deps),
    marquerNotationRevue: marquerNotationRevue(deps),
    lireSeuilsNotation: lireSeuilsNotation(deps),
    modifierSeuilsNotation: modifierSeuilsNotation(deps),
    // Référentiel des technologies et endoflife.date (UX-E10-L2)
    creerTechnologie: creerTechnologie(deps),
    modifierTechnologie: modifierTechnologie(deps),
    rattacherTechnologie: rattacherTechnologie(deps),
    rechercherProduitsEndoflife: rechercherProduitsEndoflife(deps),
    enregistrerVersion: enregistrerVersion(deps),
    positionnerVersion: positionnerVersion(deps),
    retirerVersion: retirerVersion(deps),
    lireCatalogueTechnologies: lireCatalogueTechnologies(deps),
    lireTechnologie: lireTechnologie(deps),
    lireCorrespondancesStack: lireCorrespondancesStack(deps),
    synchroniserTechnologies: synchroniserTechnologies(deps),
    lireSynchronisationTechnologies: lireSynchronisationTechnologies(deps),
    lireEcranTechnologies: lireEcranTechnologies(deps),
    lireEcranSeuils: lireEcranSeuils(deps),
    apercuSeuilsNotation: apercuSeuilsNotation(deps),
    // Note d'architecture et évaluation datée (UX-E10-L3)
    noterArchitecture: noterArchitecture(deps),
    // Assistant de la notation, verdicts proposés, échange xlsx du parc (UX-E10-L6)
    demanderPropositionsNotation: demanderPropositionsNotation(deps),
    retenirPropositionsNotation: retenirPropositionsNotation(deps),
    ecarterPropositionNotation: ecarterPropositionNotation(deps),
    proposerVerdicts: proposerVerdicts(deps),
    retenirVerdictsProposes: retenirVerdictsProposes(deps),
    ecarterVerdictPropose: ecarterVerdictPropose(deps),
    exporterNotationParc: exporterNotationParc(deps),
    previsualiserImportNotation: previsualiserImportNotation(deps),
    appliquerImportNotation: appliquerImportNotation(deps),
    evaluerFamilles: evaluerFamilles(deps),
    lireNoteArchitecture: lireNoteArchitecture(deps),
    lancerEvaluation: lancerEvaluation(deps),
    modifierGraphe: modifierGraphe(deps),
    importerGrapheMarkdown: importerGrapheMarkdown(deps),
    trancherContradiction: trancherContradiction(deps),
    validerGraphe: validerGraphe(deps),
    enregistrerVerdict: enregistrerVerdict(deps),
    creerNcDepuisEvaluation: creerNcDepuisEvaluation(deps),
    redigerAdrEvaluation: redigerAdrEvaluation(deps),
    validerEvaluation: validerEvaluation(deps),
    lireEvaluation: lireEvaluation(deps),
    listerEvaluations: listerEvaluations(deps),
    lireOngletEvaluations: lireOngletEvaluations(deps),
    telechargerSchemaEvaluation: telechargerSchemaEvaluation(deps),
    // Requêtes (lecture seule sur l'index)
    lireFiche: lireFiche(deps),
    listerObjets: listerObjets(deps),
    enjeuxServis: enjeuxServis(deps),
    parcTags: parcTags(deps),
    exporterListe: exporterListe(deps),
    transformerTags: transformerTags(deps),
    flash: flash(deps),
    flashProfil: lireFlashProfil(deps),
    lirePerimetres: lirePerimetres(deps),
    definirPerimetre: definirPerimetre(deps),
    noterVisite: noterVisite(deps),
    // Idéation (UX-E17) : le pot commun des idées, ouvert à toute personne connectée (LLD docs/lld/ideation.md)
    listerIdees: listerIdees(ideation),
    lireIdee: lireIdee(ideation),
    lireDocumentIdee: lireDocumentIdee(ideation),
    enjeuxPourIdees: enjeuxPourIdees(ideation),
    piocherIdees: piocherIdees(ideation),
    mesMatchs: mesMatchs(ideation),
    deposerIdee: deposerIdee(ideation),
    modifierIdee: modifierIdee(ideation),
    joindreDocumentIdee: joindreDocumentIdee(ideation),
    soutenirIdee: soutenirIdee(ideation),
    passerIdee: passerIdee(ideation),
    commenterIdee: commenterIdee(ideation),
    incorporerIdee: incorporerIdee(ideation),
    ecarterIdee: ecarterIdee(ideation),
    remettreALEtude: remettreALEtude(ideation),
    archiverIdees: archiverIdees(ideation),
    restaurerIdee: restaurerIdee(ideation),
    supprimerIdee: supprimerIdee(ideation),
    expirerIdees: expirerIdees(ideation),
    lireParametrageIdees: lireParametrageIdees(ideation),
    modifierParametrageIdees: modifierParametrageIdees(ideation),
    matriceGaps: matriceGaps(deps),
    lireArbreEnjeux: lireArbreEnjeux(deps),
    carteCapacites: carteCapacites(deps),
    matriceTime: matriceTime(deps),
    decisionsEnAttente: decisionsEnAttente(deps),
    rechercher: rechercher(deps),
    chercherReferences: chercherReferences(deps),
    // Import par gabarits
    obtenirGabarit: obtenirGabarit(deps),
    importerDocuments: importerDocuments(deps),
    extraireDepuisDocuments: extraireDepuisDocuments(deps),
    arbitrerObjetImporteParAdr: arbitrerObjetImporteParAdr(deps),
    listerLotsImport: listerLotsImport(deps),
    lireLotImport: lireLotImport(deps),
    corrigerObjetImporte: corrigerObjetImporte(deps),
    validerObjetImporte: validerObjetImporte(deps),
    validerObjetsImportes: validerObjetsImportes(deps),
    rejeterObjetImporte: rejeterObjetImporte(deps),
    fusionnerObjetImporte: fusionnerObjetImporte(deps),
    // Notifications
    envoyerAlertes: envoyerAlertes(deps),
    lireReglagesNotifications: lireReglagesNotifications(deps),
    configurerNotifications: configurerNotifications(deps),
    lirePreferencesNotifications: lirePreferencesNotifications(deps),
    definirPreferencesNotifications: definirPreferencesNotifications(deps),
    // Sorties pptx
    genererSlideDecision: genererSlideDecision(deps),
    genererPackRevue: genererPackRevue(deps),
    // Schémas C1 et C2
    genererSchema: genererSchema(deps),
    regenererSchema: regenererSchema(deps),
    lireSchema: lireSchema(deps),
    // Dossier d'architecture
    genererDossier: genererDossier(deps),
    // Revues d'architecture
    planifierRevue: planifierRevue(deps),
    proposerOrdreDuJour: proposerOrdreDuJour(deps),
    validerOrdreDuJour: validerOrdreDuJour(deps),
    cloreRevue: cloreRevue(deps),
    gererActionRevue: gererActionRevue(deps),
    redigerCompteRendu: redigerCompteRendu(deps),
    // Transcription des revues
    importerTranscription: importerTranscription(deps),
    lireTranscriptionRevue: lireTranscriptionRevue(deps),
    lireInvitationRevue: lireInvitationRevue(deps),
    lireFournisseursTranscription: lireFournisseursTranscription(deps),
    proposerIssuesDepuisTranscription: proposerIssuesDepuisTranscription(deps),
    validerPropositionsRevue: validerPropositionsRevue(deps),
    appliquerIssuesRetenues: appliquerIssuesRetenues(deps),
    lirePropositionsRevue: lirePropositionsRevue(deps),
    importerCommentaires: importerCommentaires(deps),
    // Jurisprudence
    lireJurisprudence: lireJurisprudence(deps),
    consulterConnaissance: consulterConnaissance(deps),
    proposerDecisionsComparables: proposerDecisionsComparables(deps),
  }
}

export type UseCases = ReturnType<typeof composerUseCases>
/** Use cases hors chat : ce que le registre d'outils appelle. */
type CasBase = ReturnType<typeof composerBase>
export type { CasBase }
