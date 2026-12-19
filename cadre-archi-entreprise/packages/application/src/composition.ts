import { ajouterCommentaire } from './commandes/ajouter-commentaire.ts'
import {
  changerEtapeInitiative, classerInitiative, creerInitiative, evaluerRegle, lierInitiative, renseignerValeur, repondreQualification,
} from './commandes/initiatives.ts'
import { deciderAdr, desinscrireAdr, desinscrireDecision, inscrireAdrARevue, soumettreDecision, redigerBrouillonDecision, remplacerAdr } from './commandes/decisions.ts'
import { demarrerSeance, reglerPointSeance } from './commandes/seances.ts'
import { inscrireDecision } from './commandes/inscrire-decision.ts'
import { replanifierPoint } from './commandes/replanifier-point.ts'
import { deposerDossierPresente } from './commandes/deposer-dossier-presente.ts'
import { telechargerDossierPresente } from './requetes/dossier-presente.ts'
import { rouvrirPorte } from './commandes/rouvrir-porte.ts'
import { rouvrirDecision } from './commandes/rouvrir-decision.ts'
import { proposerScenariosDossier } from './commandes/proposer-scenarios-dossier.ts'
import { proposerNoteCadrage } from './commandes/proposer-note-cadrage.ts'
import { rendreDecision } from './commandes/rendre-decision.ts'
import { comprendreOptionDecision, proposerOptionsDecision, proposerSuitesDecision, lireActionDecision } from './commandes/assistant-geste.ts'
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
import { enregistrerLots } from './commandes/lots-wizard.ts'
import { chiffrerInitiative } from './commandes/chiffrage-wizard.ts'
import { completerOpportunite } from './commandes/opportunite-wizard.ts'
import { ajouterRelease, definirDocumentGouvernance, deposerDocumentGouvernance, deciderRelease, inscrireRelease, leverNcComite, modifierRelease, ouvrirNcComite, requalifierNc, retirerInscription, retirerRelease } from './commandes/mises-en-production.ts'
import { ajouterEntreePassage, marquerPointPassage, retirerEntreePassage } from './commandes/fiche-passage.ts'
import { lireComiteMep, lireMisesEnProduction } from './requetes/mises-en-production.ts'
import { lireChecklistMep } from './requetes/checklist-mep.ts'
import { modifierChecklistMep } from './commandes/modifier-checklist-mep.ts'
import { reinitialiserChecklistMep } from './commandes/reinitialiser-checklist-mep.ts'
import { lireRoadmapVues } from './requetes/roadmap-vues.ts'
import { exporterReferentiel } from './commandes/exporter-referentiel.ts'
import { analyserJeuDonnees } from './commandes/jeu-donnees/analyser-jeu-donnees.ts'
import { chargerJeuDonnees } from './commandes/jeu-donnees/charger-jeu-donnees.ts'
import { exporterRoadmap } from './requetes/exporter-roadmap.ts'
import { ok } from '@cadre/domaine'
import { alertesInitiative, lirePortefeuilles } from './requetes/portefeuilles.ts'
import { lireSyntheseExercice } from './requetes/synthese-exercice.ts'
import { lireSynthesePortefeuilles } from './requetes/synthese-portefeuilles.ts'
import { listerLots } from './requetes/lots.ts'
import { creerExercice, definirFonctionTransverse, definirParametresExercice, definirParametresPortefeuilleExercice, heriterTjmExercice } from './commandes/exercice.ts'
import { definirTjmEquipe, definirTjmGlobal, definirTjmPortefeuille } from './commandes/tjm.ts'
import { lireTjm, valoriserCharge } from './requetes/tjm.ts'
import { definirAnnotationArbitrage, definirDemarrage, definirRunInitiative, definirSousEnveloppes, definirStatutBudget, definirTransversesInitiative } from './commandes/budget-initiative.ts'
import { listerExercices, lireExercice } from './requetes/exercice.ts'
import { arbitrerInitiatives } from './commandes/arbitrage-campagne.ts'
import { definirEtalement } from './commandes/etalement.ts'
import { retenirInitiative } from './commandes/retention.ts'
import { acterAjustement } from './commandes/ajustement.ts'
import { previsualiserArbitrage } from './requetes/apercu-arbitrage.ts'
import { redigerNoteCadrage, definirChargeTransverse } from './commandes/cadrage-wizard.ts'
import { previsualiserChargeEquipes } from './requetes/apercu-charge-equipes.ts'
import { previsualiserCreation } from './requetes/apercu-creation.ts'
import { reviserResteAFaire } from './commandes/reste-a-faire.ts'
import { modulerTrimestres, releverConsomme } from './commandes/consomme.ts'
import { declarerDepassement } from './commandes/depassement.ts'
import { demanderRallonge, retirerDemande } from './commandes/rallonge.ts'
import { demanderBudget, reporterPoint } from './commandes/demandes-budgetaires.ts'
import { apercuDemande, lireDemandesAInscrire, lireDemandesInitiative, lireDemandesSeance } from './requetes/demandes-budgetaires.ts'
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
import { lireSuiviConsomme } from './requetes/suivi-consomme.ts'
import { lireAtterrissageInitiative } from './requetes/atterrissage-initiative.ts'
import { lireMontantsInitiative, lireTotauxInitiative, listerMontantsExercice } from './requetes/budget-initiative.ts'
import { lireAgenda, lireAlertesDecision, lireEcheancesInstances } from './requetes/registre-decisions.ts'
import { lireExtensions } from './requetes/extensions.ts'
import { decrireTypeSaisie } from './requetes/decrire-type.ts'
import { lireLotsInitiative } from './requetes/lire-lots.ts'
import { marquerInitiativeLivree, proposerComplexite, validerComplexite } from './commandes/validation.ts'
import { lireValidation } from './requetes/validation.ts'
import { lireGestesDecision } from './requetes/gestes-decision.ts'
import { lireGesteDecision, lireSeanceGeste } from './requetes/geste-decision.ts'
import { preparerDossierRevue } from './commandes/dossier-porte.ts'
import { composerRevues } from './commandes/revues-composition.ts'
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
import { lireDirections } from './requetes/directions.ts'
import { definirDirections } from './commandes/directions.ts'
import { lirePlanning } from './requetes/planning.ts'
import { lirePlanningBudgetInitiative } from './requetes/planning-budget.ts'
import { definirPlanning } from './commandes/planning.ts'
import { noterVisite } from './commandes/noter-visite.ts'
import { archiverIdees, expirerIdees, lireParametrageIdees, modifierParametrageIdees, restaurerIdee, supprimerIdee } from './commandes/ideation-menage.ts'
import { commenterIdee, deposerIdee, ecarterIdee, incorporerIdee, joindreDocumentIdee, modifierIdee, passerIdee, remettreALEtude, soutenirIdee } from './commandes/ideation.ts'
import { annulerFusionIdee, fusionnerIdees, lierIdees, separerIdees } from './rapprochement/idees.ts'
import { annulerFusionInitiative, fusionnerInitiatives, lierInitiatives, separerInitiatives } from './rapprochement/initiatives.ts'
import { doublonsInitiatives, ideesProchesDuTexte, rapprochementIdee } from './rapprochement/lectures.ts'
import { enjeuxPourIdees, lireDocumentIdee, lireIdee, listerIdees, mesMatchs, piocherIdees } from './requetes/ideation.ts'
import { lireFiche } from './requetes/fiche.ts'
import { listerObjets } from './requetes/lister.ts'
import { enjeuxServis } from './requetes/enjeux-servis.ts'
import { parcTags } from './requetes/parc-tags.ts'
import { exporterListe } from './requetes/exporter-liste.ts'
import { transformerTags } from './commandes/transformer-tags.ts'
import { carteCapacites } from './requetes/carte-capacites.ts'
import { matriceTime } from './requetes/matrice-time.ts'
import { matriceGaps } from './requetes/matrice-gaps.ts'
import { ajouterResultatCle, modifierResultatCle } from './commandes/resultats-cles.ts'
import { deprecierEnjeu, deprecierResultatCle, retablirEnjeu, retablirResultatCle, supprimerEnjeu } from './commandes/depreciation-enjeux.ts'
import { apercuDepreciationEnjeu } from './requetes/depreciation-enjeux.ts'
import { lireArbreEnjeux } from './requetes/arbre-enjeux.ts'
import { rechercher } from './requetes/rechercher.ts'
import { chercherReferences } from './requetes/references.ts'
import { reindexer } from './commandes/reindexer.ts'
import { lireLicence } from './requetes/licence.ts'
import { lireSante } from './requetes/sante.ts'
import { joindreDocument, telechargerPieceJointe } from './documents/pieces-jointes.ts'
import { comparerVersions, lireHistoriqueObjet, listerVersions, restaurerVersion } from './historique/usecases.ts'
import { listerHistoriqueExercice } from './requetes/historique-exercice.ts'
import {
  arbitrerObjetImporteParAdr, corrigerObjetImporte, extraireDepuisDocuments, fusionnerObjetImporte, importerDocuments, rejeterObjetImporte, validerObjetImporte, validerObjetsImportes,
} from './commandes/import.ts'
import { listerLotsImport, lireLotImport, obtenirGabarit } from './requetes/import.ts'
import {
  configurerNotifications, definirPreferencesNotifications, envoyerAlertes, lirePreferencesNotifications, lireReglagesNotifications,
} from './commandes/notifications.ts'
import { exporterSlideDecision, genererPackRevue, genererSlideDecision } from './commandes/rendu.ts'
import { genererBrouillonAdr, proposerQualification, qualifierDepuisEdb } from './commandes/assistant.ts'
import { proposerMiseEnPageSchema } from './commandes/schemas-mise-en-page.ts'
import { reconstruireSchemaDepuisFichier } from './commandes/schemas-import.ts'
import { enregistrerSchemaApplication, proposerMiseEnPageSchemaApplication, reconstruireSchemaApplicationDepuisFichier } from './commandes/schemas-application.ts'
import { enregistrerSchema, genererSchema, regenererSchema, retirerCibleSchema } from './commandes/schemas.ts'
import { genererDossier } from './commandes/dossier.ts'
import { importerTranscription } from './commandes/transcription.ts'
import { appliquerIssuesRetenues, proposerDepuisTranscription, proposerIssuesDepuisTranscription, retenirCompteRendu, validerPropositionsRevue } from './commandes/transcription-propositions.ts'
import { importerCommentaires } from './commandes/commentaires-importes.ts'
import { lirePropositionsRevue } from './requetes/propositions.ts'
import { lireFournisseursTranscription, lireTranscriptionRevue } from './requetes/transcription.ts'
import { lireInvitationRevue } from './requetes/invitation.ts'
import { lireJurisprudence } from './requetes/jurisprudence.ts'
import { proposerDecisionsComparables } from './commandes/jurisprudence-assistant.ts'
import { lireSchema } from './requetes/schema.ts'
import { err, type Result } from '@cadre/domaine'
import { validation, type ErreurCommande } from './commandes/commun.ts'
import { combinerRegistres, creerRegistre } from './chat/registre.ts'
import { creerOutilProposerCommande } from './chat/outils-commande.ts'
import { confirmerCommande, type ExecuterCommande } from './commandes/chat-commande.ts'
import { simulerAvec, type ResultatSimulation } from './simulation/jouer.ts'
import { extensionsActives } from './extensions.ts'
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
import { lireNotationApplication, lireSeuilsNotation } from './requetes/notation.ts'
import { renseignerCriteres } from './commandes/renseigner-criteres.ts'
import { retenirNotes } from './commandes/retenir-notes.ts'
import { noterApplication } from './commandes/noter-application.ts'
import { ouvrirNcDepuisVerdict } from './commandes/ouvrir-nc-depuis-verdict.ts'
import { exporterSchemaApplication } from './requetes/exporter-schema-application.ts'
import { importerGrapheMarkdownApplication, modifierGrapheApplication, trancherContradictionApplication, validerGrapheApplication } from './commandes/graphe-application.ts'
import { noterAdequationFonctionnelle, noterAdequationTechnique } from './commandes/noter-adequation.ts'
import { marquerNotationRevue } from './commandes/marquer-notation-revue.ts'
import { marquerAdequationRevue } from './commandes/marquer-adequation-revue.ts'
import { modifierSeuilsNotation } from './commandes/seuils-notation.ts'
import { creerTechnologie } from './commandes/creer-technologie.ts'
import { creerDonneeMaitre } from './commandes/creer-donnee-maitre.ts'
import { modifierDonneeMaitre } from './commandes/modifier-donnee-maitre.ts'
import { enregistrerCirculation, retirerCibleCirculation } from './commandes/enregistrer-circulation.ts'
import { enregistrerStructure } from './commandes/enregistrer-structure.ts'
import { proposerMiseEnPageCirculation } from './commandes/proposer-mise-en-page-circulation.ts'
import { reconstruireCirculationDepuisFichier } from './commandes/reconstruire-circulation.ts'
import { restaurerDonneeMaitre, retirerDonneeMaitre } from './commandes/retirer-donnee-maitre.ts'
import { listerDonneesMaitres, lireDonneeMaitre } from './requetes/donnees-maitres.ts'
import { modifierTechnologie } from './commandes/modifier-technologie.ts'
import { rattacherTechnologie } from './commandes/rattacher-technologie.ts'
import { rechercherProduitsEndoflife } from './requetes/rechercher-produits.ts'
import { enregistrerVersion } from './commandes/enregistrer-version.ts'
import { positionnerVersion } from './commandes/positionner-version.ts'
import { garderCorrection } from './commandes/garder-correction.ts'
import { marquerRelue } from './commandes/marquer-relue.ts'
import { lireCyclesSource } from './requetes/lire-cycles-source.ts'
import { retirerVersion } from './commandes/retirer-version.ts'
import { synchroniserTechnologies } from './commandes/synchroniser-technologies.ts'
import { lireCatalogueTechnologies } from './requetes/catalogue-technologies.ts'
import { lireTechnologie } from './requetes/lire-technologie.ts'
import { demanderPropositionsNotation, ecarterPropositionNotation, retenirPropositionsNotation } from './commandes/propositions-notation.ts'
import { ecarterVerdictProposeApplication, proposerVerdictsApplication, retenirVerdictsProposesApplication } from './commandes/verdicts-proposes-application.ts'
import { appliquerImportNotation, exporterNotationParc, previsualiserImportNotation } from './commandes/import-notation.ts'
import { lireCarteTime, lireNotationParc } from './requetes/notation-parc.ts'
import { apercuAdequationFonctionnelle, apercuAdequationTechnique, lireAdequationFonctionnelle, lireAdequationTechnique, lireSyntheseAdequation } from './requetes/adequation.ts'
import { apercuNotation, lireOngletNotation, lireSyntheseNotation } from './requetes/onglet-notation.ts'
import { lireCorrespondancesStack, rechercherTechnologiesApplication } from './requetes/correspondances-stack.ts'
import { lireSynchronisationTechnologies } from './requetes/synchronisation-technologies.ts'
import { lireEcranTechnologies } from './requetes/ecran-technologies.ts'
import { composerLots } from './composition-lots.ts'
import { apercuSeuilsNotation, lireEcranSeuils } from './requetes/ecran-seuils.ts'

export type { DepsApplication } from './deps-application.ts'
import type { DepsApplication } from './deps-application.ts'

/**
 * Compose tous les use cases pour une requête. Les routes n'appellent que ce qui sort d'ici :
 * l'identité de la requête est dans `deps`, donc chaque use case contrôle le rôle de son appelant.
 */
export const composerUseCases = (deps: DepsApplication) => {
  const base = composerBase(deps)
  // Le registre d'outils du chat s'appuie sur les use cases composés pour **cette** identité : même rôle, même contrôle d'accès.
  // Avec les tools du MCP, l'assistant garde du registre en processus les seuls outils sans équivalent (`OUTILS_GARDES_AVEC_MCP`).
  const local = creerRegistre(base, extensionsActives(deps))
  const registre = deps.registreOutils === undefined ? local : combinerRegistres(deps.registreOutils, local)
  // Cas d'usage appelés à la confirmation : chaque écriture porte la trace de la saisie de l'assistant (`canal`, `saisie`, UX-E13-L1).
  const casTraces = (trace: TraceSaisie) => composerBase({ ...deps, depot: tracerSaisie(deps.depot, trace) })
  // Le « oui » tapé : le code confirme la proposition en attente (création ou modification), canal `saisie`, sans appeler le modèle.
  // Préalables d'une saisie (UX-E13-L2) : valeur paramétrée créée avant les commandes, avec l'identité de la requête.
  const casPrealables: CasPrealables = { creerPortefeuille: base.creerPortefeuille }
  const confirmerCreation = confirmerProposition(deps, casTraces, casPrealables)
  const confirmerEdition = confirmerModification(deps, casTraces, casPrealables)
  const confirmationMasse = confirmerMasse(deps, casTraces, casPrealables)
  // UX-E18-F08 : une commande du catalogue proposée par l'assistant. Jouée à blanc (dépôt de simulation) pour la carte, rejouée pour de bon à la confirmation.
  type Appelable = (entree: unknown) => Promise<Result<unknown, ErreurCommande>>
  const appelable = (cas: object, nom: string): Appelable | undefined => {
    const f = (cas as Record<string, unknown>)[nom]
    return typeof f === 'function' ? (f as Appelable) : undefined
  }
  const executerCommande: ExecuterCommande = async (nom, entree, trace) => {
    if (deps.commandes?.propose(nom) !== true) return undefined
    return appelable(casTraces(trace), nom)?.(entree)
  }
  const composerPlein = (d: DepsApplication): Record<string, unknown> => composerUseCases(d)
  const simuler = async (nom: string, entree: Record<string, unknown>): Promise<ResultatSimulation | undefined> => {
    if (deps.commandes?.propose(nom) !== true) return undefined
    return simulerAvec(deps, composerPlein, async (cas) => (await appelable(cas, nom)?.(entree)) ?? err(validation('commande', 'commande_inconnue')))
  }
  const confirmationCommande = confirmerCommande(deps, executerCommande)
  const confirmer: ConfirmerEnAttente = async ({ genre, ...entree }) => {
    const r = await (genre === 'commande' ? confirmationCommande : genre === 'masse' ? confirmationMasse : genre === 'modification' ? confirmerEdition : confirmerCreation)({ ...entree, canal: 'saisie' })
    return r.ok ? ok({ statut: r.valeur.statut }) : r
  }
  return {
    ...base,
    ...composerLots(deps, casTraces),
    // Chat assistant (L3-E01)
    lireEtatChat: lireEtatChat(deps),
    creerConversation: creerConversation(deps),
    listerConversations: listerConversations(deps),
    lireConversation: lireConversation(deps),
    supprimerConversation: supprimerConversation(deps),
    envoyerMessage: envoyerMessage(deps, { registre, extras: [...OUTILS_CREATION, ...OUTILS_MODIFICATION, ...(deps.commandes === undefined ? [] : [creerOutilProposerCommande(simuler)]), ...OUTILS_SOURCE, ...OUTILS_MASSE, ...OUTILS_MASSE_SOURCE, ...OUTILS_TABLEAU_LECTURE], contexte: { lireFiche: base.lireFiche, listerObjets: base.listerObjets }, confirmer }),
    deposerFichierChat: deposerFichierChat(deps),
    retirerFichierChat: retirerFichierChat(deps),
    confirmerProposition: confirmerCreation,
    confirmerModification: confirmerEdition,
    confirmerMasse: confirmationMasse,
    confirmerCommande: confirmationCommande,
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
    analyserJeuDonnees: analyserJeuDonnees(deps),
    chargerJeuDonnees: chargerJeuDonnees(deps),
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
    // TJM interne et externe du Paramétrage (UX-E34) : socle, sans l'extension Budget
    lireTjm: lireTjm(deps),
    valoriserCharge: valoriserCharge(deps),
    definirTjmGlobal: definirTjmGlobal(deps),
    definirTjmPortefeuille: definirTjmPortefeuille(deps),
    definirTjmEquipe: definirTjmEquipe(deps),
    // Extension Budget (UX-E04) : chaque use case exige l'extension active
    listerExercices: listerExercices(deps),
    lireExercice: lireExercice(deps),
    creerExercice: creerExercice(deps),
    definirParametresExercice: definirParametresExercice(deps),
    definirParametresPortefeuilleExercice: definirParametresPortefeuilleExercice(deps),
    heriterTjmExercice: heriterTjmExercice(deps),
    definirFonctionTransverse: definirFonctionTransverse(deps),
    lireMontantsInitiative: lireMontantsInitiative(deps),
    lireTotauxInitiative: lireTotauxInitiative(deps),
    lireAtterrissageInitiative: lireAtterrissageInitiative(deps),
    lireSuiviConsomme: lireSuiviConsomme(deps),
    lireSynthesePortefeuilles: lireSynthesePortefeuilles(deps),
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
    previsualiserChargeEquipes: previsualiserChargeEquipes(deps),
    redigerNoteCadrage: redigerNoteCadrage(deps),
    definirChargeTransverse: definirChargeTransverse(deps),
    previsualiserCreation: previsualiserCreation(deps),
    lireFicheArbitrage: lireFicheArbitrage(deps),
    definirAnnotationArbitrage: definirAnnotationArbitrage(deps),
    // Reste à faire (UX-E04-F14)
    reviserResteAFaire: reviserResteAFaire(deps),
    releverConsomme: releverConsomme(deps),
    modulerTrimestres: modulerTrimestres(deps),
    demanderRallonge: demanderRallonge(deps),
    declarerDepassement: declarerDepassement(deps),
    retirerDemande: retirerDemande(deps),
    demanderBudget: demanderBudget(deps),
    reporterPoint: reporterPoint(deps),
    lireDemandesSeance: lireDemandesSeance(deps),
    lireDemandesAInscrire: lireDemandesAInscrire(deps),
    lireDemandesInitiative: lireDemandesInitiative(deps),
    apercuDemande: apercuDemande(deps),
    previsualiserResteAFaire: previsualiserResteAFaire(deps),
    // Synthèses de campagne et atterrissage (UX-E04-F13)
    listerSynthesesCampagnes: listerSynthesesCampagnes(deps),
    lireSyntheseExercice: lireSyntheseExercice(deps),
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
    enregistrerLots: enregistrerLots(deps),
    chiffrerInitiative: chiffrerInitiative(deps),
    completerOpportunite: completerOpportunite(deps),
    listerLots: listerLots(deps),
    lireLotsInitiative: lireLotsInitiative(deps),
    // Mises en production et comité de mise en production (UX-E16)
    lireMisesEnProduction: lireMisesEnProduction(deps),
    lireComiteMep: lireComiteMep(deps),
    lireChecklistMep: lireChecklistMep(deps),
    modifierChecklistMep: modifierChecklistMep(deps),
    reinitialiserChecklistMep: reinitialiserChecklistMep(deps),
    definirDocumentGouvernance: definirDocumentGouvernance(deps),
    deposerDocumentGouvernance: deposerDocumentGouvernance(documents),
    ajouterRelease: ajouterRelease(deps),
    modifierRelease: modifierRelease(deps),
    retirerRelease: retirerRelease(deps),
    inscrireRelease: inscrireRelease(deps),
    retirerInscription: retirerInscription(deps),
    deciderRelease: deciderRelease(deps),
    marquerPointPassage: marquerPointPassage(deps),
    ajouterEntreePassage: ajouterEntreePassage(deps),
    retirerEntreePassage: retirerEntreePassage(deps),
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
    // Validation : revues d'engagement (portes A et B, revues intermédiaires), complexité (L4-E10, UX-E21)
    lireValidation: lireValidation(deps),
    lireGestesDecision: lireGestesDecision(deps),
    lireGesteDecision: lireGesteDecision(deps),
    lireSeanceGeste: lireSeanceGeste(deps),
    proposerComplexite: proposerComplexite(deps),
    validerComplexite: validerComplexite(deps),
    marquerInitiativeLivree: marquerInitiativeLivree(deps),
    preparerDossierRevue: preparerDossierRevue(deps),
    // Revues d'engagement (UX-E21) : préparer, modifier, retirer, attendus, avis, décision, options, document, lectures
    ...composerRevues(deps),
    // Décisions et instances (L4-E07)
    lireAlertesDecision: lireAlertesDecision(deps),
    lireAgenda: lireAgenda(deps),
    lireEcheancesInstances: lireEcheancesInstances(deps),
    lireExtensions: lireExtensions(deps),
    decrireTypeSaisie: decrireTypeSaisie(deps),
    // ADR
    redigerBrouillonDecision: redigerBrouillonDecision(deps),
    soumettreDecision: soumettreDecision(deps),
    inscrireAdrARevue: inscrireAdrARevue(deps),
    desinscrireAdr: desinscrireAdr(deps),
    desinscrireDecision: desinscrireDecision(deps),
    deciderAdr: deciderAdr(deps),
    remplacerAdr: remplacerAdr(deps),
    proposerArbitrage: proposerArbitrage(deps),
    // IA embarquée
    qualifierDepuisEdb: qualifierDepuisEdb(deps),
    proposerQualification: proposerQualification(deps),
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
    deprecierEnjeu: deprecierEnjeu(deps),
    retablirEnjeu: retablirEnjeu(deps),
    supprimerEnjeu: supprimerEnjeu(deps),
    deprecierResultatCle: deprecierResultatCle(deps),
    retablirResultatCle: retablirResultatCle(deps),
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
    lireSyntheseAdequation: lireSyntheseAdequation(deps),
    lireAdequationFonctionnelle: lireAdequationFonctionnelle(deps),
    lireAdequationTechnique: lireAdequationTechnique(deps),
    apercuAdequationFonctionnelle: apercuAdequationFonctionnelle(deps),
    apercuAdequationTechnique: apercuAdequationTechnique(deps),
    apercuNotation: apercuNotation(deps),
    lireSyntheseNotation: lireSyntheseNotation(deps),
    renseignerCriteres: renseignerCriteres(deps),
    retenirNotes: retenirNotes(deps),
    noterApplication: noterApplication(deps),
    noterAdequationFonctionnelle: noterAdequationFonctionnelle(deps),
    noterAdequationTechnique: noterAdequationTechnique(deps),
    modifierGrapheApplication: modifierGrapheApplication(deps),
    ouvrirNcDepuisVerdict: ouvrirNcDepuisVerdict(deps),
    proposerVerdictsApplication: proposerVerdictsApplication(deps),
    retenirVerdictsProposesApplication: retenirVerdictsProposesApplication(deps),
    ecarterVerdictProposeApplication: ecarterVerdictProposeApplication(deps),
    exporterSchemaApplication: exporterSchemaApplication(deps),
    enregistrerSchemaApplication: enregistrerSchemaApplication(deps),
    proposerMiseEnPageSchemaApplication: proposerMiseEnPageSchemaApplication(deps),
    reconstruireSchemaApplicationDepuisFichier: reconstruireSchemaApplicationDepuisFichier(deps),
    importerGrapheMarkdownApplication: importerGrapheMarkdownApplication(deps),
    trancherContradictionApplication: trancherContradictionApplication(deps),
    validerGrapheApplication: validerGrapheApplication(deps),
    marquerNotationRevue: marquerNotationRevue(deps),
    marquerAdequationRevue: marquerAdequationRevue(deps),
    lireSeuilsNotation: lireSeuilsNotation(deps),
    modifierSeuilsNotation: modifierSeuilsNotation(deps),
    // Référentiel des technologies et endoflife.date (UX-E10-L2)
    creerTechnologie: creerTechnologie(deps),
    modifierTechnologie: modifierTechnologie(deps),
    rattacherTechnologie: rattacherTechnologie(deps),
    rechercherProduitsEndoflife: rechercherProduitsEndoflife(deps),
    enregistrerVersion: enregistrerVersion(deps),
    positionnerVersion: positionnerVersion(deps),
    garderCorrection: garderCorrection(deps),
    marquerRelue: marquerRelue(deps),
    lireCyclesSource: lireCyclesSource(deps),
    retirerVersion: retirerVersion(deps),
    lireCatalogueTechnologies: lireCatalogueTechnologies(deps),
    lireTechnologie: lireTechnologie(deps),
    lireCorrespondancesStack: lireCorrespondancesStack(deps),
    rechercherTechnologiesApplication: rechercherTechnologiesApplication(deps),
    synchroniserTechnologies: synchroniserTechnologies(deps),
    lireSynchronisationTechnologies: lireSynchronisationTechnologies(deps),
    lireEcranTechnologies: lireEcranTechnologies(deps),
    lireEcranSeuils: lireEcranSeuils(deps),
    apercuSeuilsNotation: apercuSeuilsNotation(deps),
    // Note d'architecture et évaluation datée (UX-E10-L3)
    // Assistant de la notation, verdicts proposés, échange xlsx du parc (UX-E10-L6)
    demanderPropositionsNotation: demanderPropositionsNotation(deps),
    retenirPropositionsNotation: retenirPropositionsNotation(deps),
    ecarterPropositionNotation: ecarterPropositionNotation(deps),
    exporterNotationParc: exporterNotationParc(deps),
    previsualiserImportNotation: previsualiserImportNotation(deps),
    appliquerImportNotation: appliquerImportNotation(deps),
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
    lireDirections: lireDirections(deps),
    definirDirections: definirDirections(deps),
    lirePlanning: lirePlanning(deps),
    lirePlanningBudgetInitiative: lirePlanningBudgetInitiative(deps),
    definirPlanning: definirPlanning(deps),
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
    // Rapprochement des doublons (UX-E24) : idées proches, pas la même, lier, fusionner, annuler la fusion
    ideesProchesDuTexte: ideesProchesDuTexte(ideation),
    rapprochementIdee: rapprochementIdee(ideation),
    separerIdees: separerIdees(ideation),
    lierIdees: lierIdees(ideation),
    fusionnerIdees: fusionnerIdees(ideation),
    annulerFusionIdee: annulerFusionIdee(ideation),
    doublonsInitiatives: doublonsInitiatives(ideation),
    separerInitiatives: separerInitiatives(ideation),
    lierInitiatives: lierInitiatives(ideation),
    fusionnerInitiatives: fusionnerInitiatives(ideation),
    annulerFusionInitiative: annulerFusionInitiative(ideation),
    archiverIdees: archiverIdees(ideation),
    restaurerIdee: restaurerIdee(ideation),
    supprimerIdee: supprimerIdee(ideation),
    expirerIdees: expirerIdees(ideation),
    lireParametrageIdees: lireParametrageIdees(ideation),
    modifierParametrageIdees: modifierParametrageIdees(ideation),
    matriceGaps: matriceGaps(deps),
    lireArbreEnjeux: lireArbreEnjeux(deps),
    apercuDepreciationEnjeu: apercuDepreciationEnjeu(deps),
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
    // Données maîtres (UX-E23)
    listerDonneesMaitres: listerDonneesMaitres(deps),
    lireDonneeMaitre: lireDonneeMaitre(deps),
    creerDonneeMaitre: creerDonneeMaitre(deps),
    modifierDonneeMaitre: modifierDonneeMaitre(deps),
    enregistrerCirculation: enregistrerCirculation(deps),
    enregistrerStructure: enregistrerStructure(deps),
    retirerCibleCirculation: retirerCibleCirculation(deps),
    proposerMiseEnPageCirculation: proposerMiseEnPageCirculation(deps),
    reconstruireCirculationDepuisFichier: reconstruireCirculationDepuisFichier(deps),
    retirerDonneeMaitre: retirerDonneeMaitre(deps),
    restaurerDonneeMaitre: restaurerDonneeMaitre(deps),
    // Notifications
    envoyerAlertes: envoyerAlertes(deps),
    lireReglagesNotifications: lireReglagesNotifications(deps),
    configurerNotifications: configurerNotifications(deps),
    lirePreferencesNotifications: lirePreferencesNotifications(deps),
    definirPreferencesNotifications: definirPreferencesNotifications(deps),
    // Sorties pptx
    genererSlideDecision: genererSlideDecision(deps),
    exporterSlideDecision: exporterSlideDecision(deps),
    genererPackRevue: genererPackRevue(deps),
    // Schémas C1 et C2
    genererSchema: genererSchema(deps),
    regenererSchema: regenererSchema(deps),
    enregistrerSchema: enregistrerSchema(deps),
    retirerCibleSchema: retirerCibleSchema(deps),
    proposerMiseEnPageSchema: proposerMiseEnPageSchema(deps),
    reconstruireSchemaDepuisFichier: reconstruireSchemaDepuisFichier(deps),
    lireSchema: lireSchema(deps),
    // Dossier d'architecture
    genererDossier: genererDossier(deps),
    // Revues d'architecture
    planifierRevue: planifierRevue(deps),
    proposerOrdreDuJour: proposerOrdreDuJour(deps),
    validerOrdreDuJour: validerOrdreDuJour(deps),
    cloreRevue: cloreRevue(deps),
    demarrerSeance: demarrerSeance(deps),
    reglerPointSeance: reglerPointSeance(deps),
    inscrireDecision: inscrireDecision(deps),
    replanifierPoint: replanifierPoint(deps),
    deposerDossierPresente: deposerDossierPresente(documents),
    telechargerDossierPresente: telechargerDossierPresente(deps),
    proposerScenariosDossier: proposerScenariosDossier(deps),
    proposerNoteCadrage: proposerNoteCadrage(deps),
    rouvrirPorte: rouvrirPorte(deps),
    rouvrirDecision: rouvrirDecision(deps),
    rendreDecision: rendreDecision(deps),
    comprendreOptionDecision: comprendreOptionDecision(deps),
    proposerOptionsDecision: proposerOptionsDecision(deps),
    proposerSuitesDecision: proposerSuitesDecision(deps),
    lireActionDecision: lireActionDecision(deps),
    gererActionRevue: gererActionRevue(deps),
    redigerCompteRendu: redigerCompteRendu(deps),
    // Transcription des revues
    importerTranscription: importerTranscription(deps),
    lireTranscriptionRevue: lireTranscriptionRevue(deps),
    lireInvitationRevue: lireInvitationRevue(deps),
    lireFournisseursTranscription: lireFournisseursTranscription(deps),
    proposerIssuesDepuisTranscription: proposerIssuesDepuisTranscription(deps),
    proposerDepuisTranscription: proposerDepuisTranscription(deps),
    validerPropositionsRevue: validerPropositionsRevue(deps),
    retenirCompteRendu: retenirCompteRendu(deps),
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
