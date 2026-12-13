# Droits par route (généré du catalogue, ne pas modifier à la main)

| Méthode | Chemin | Nature | Action | Rôles |
| --- | --- | --- | --- | --- |
| GET | `/adherences` | lecture | lireAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/matrice` | lecture | lireMatriceAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/ordre` | lecture | lireOrdreConstruction | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/parametrage` | lecture | lireParametrageAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda` | lecture | lireAgenda | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda/echeances` | lecture | lireEcheancesInstances | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/architecture` | lecture | lireNoteArchitecture | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/correspondances-stack` | lecture | lireCorrespondancesStack | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/evaluations` | lecture | listerEvaluations | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/evaluations/onglet` | lecture | lireOngletEvaluations | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation` | lecture | lireNotationApplication | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/apercu` | lecture | apercuNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/onglet` | lecture | lireOngletNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/synthese` | lecture | lireSyntheseNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/cloture` | lecture | previsualiserCloture | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/cout-valeur` | lecture | lireCoutValeurCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/grille` | lecture | lireGrilleCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/synthese` | lecture | lireSyntheseCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices` | lecture | listerExercices | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id` | lecture | lireExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/apercu-ouverture` | lecture | previsualiserOuvertureCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/arbitrages` | lecture | listerArbitragesBudgetaires | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/campagnes` | lecture | listerCampagnes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/historique` | lecture | listerHistoriqueExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/montants` | lecture | listerMontantsExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/passage` | lecture | previsualiserPassageExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/reprise-engagees` | lecture | listerRepriseEngagees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/roadmap` | lecture | lireRoadmapCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/roadmap-budget` | lecture | lireRoadmapBudget | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/roadmap-capacitaire` | lecture | lireRoadmapCapacitaire | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/snapshots` | lecture | listerSnapshots | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/syntheses-campagnes` | lecture | listerSynthesesCampagnes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/apercu-arbitrage` | lecture | previsualiserArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/fiche-arbitrage` | lecture | lireFicheArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/montants` | lecture | lireMontantsInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/reste-a-faire` | lecture | previsualiserResteAFaire | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/snapshots/:id/acte` | lecture | previsualiserActe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/snapshots/:id/comparaison` | lecture | comparerSnapshot | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/carte-capacites` | lecture | carteCapacites | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/catalogue/types/:type` | lecture | decrireTypeSaisie | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations` | lecture | listerConversations | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations/:id` | lecture | lireConversation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations/:id/propositions/:proposition/arbitrage.xlsx` | lecture | telechargerArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations/:id/propositions/:proposition/lignes` | lecture | lireLignesMasse | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/etat` | lecture | lireEtatChat | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/chat/messages` | commande | envoyerMessage | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/abandonnerInitiative` | commande | abandonnerInitiative | architecte |
| POST | `/commandes/accepterNcParAdr` | commande | accepterNcParAdr | decideur |
| POST | `/commandes/acterAjustement` | commande | acterAjustement | architecte, decideur |
| POST | `/commandes/acterSnapshot` | commande | acterSnapshot | architecte, decideur, porteur |
| POST | `/commandes/affecterEquipeInitiative` | commande | affecterEquipeInitiative | architecte, porteur |
| POST | `/commandes/ajouterCommentaire` | commande | ajouterCommentaire | architecte, decideur, porteur |
| POST | `/commandes/ajouterLot` | commande | ajouterLot | architecte, porteur |
| POST | `/commandes/ajouterPortefeuilleACampagne` | commande | ajouterPortefeuilleACampagne | architecte, decideur |
| POST | `/commandes/ajouterRelease` | commande | ajouterRelease | architecte, porteur |
| POST | `/commandes/ajouterResultatCle` | commande | ajouterResultatCle | architecte |
| POST | `/commandes/analyserJeuDonnees` | commande | analyserJeuDonnees | architecte |
| POST | `/commandes/annulerOuvertureCampagne` | commande | annulerOuvertureCampagne | architecte, decideur |
| POST | `/commandes/annulerProposition` | commande | annulerProposition | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/appliquerImportNotation` | commande | appliquerImportNotation | architecte |
| POST | `/commandes/appliquerIssuesRetenues` | commande | appliquerIssuesRetenues | decideur |
| POST | `/commandes/appliquerLissageCampagne` | commande | appliquerLissageCampagne | architecte |
| POST | `/commandes/appliquerLot` | commande | appliquerLot | architecte, porteur |
| POST | `/commandes/arbitrerInitiatives` | commande | arbitrerInitiatives | architecte, porteur |
| POST | `/commandes/arbitrerObjetImporteParAdr` | commande | arbitrerObjetImporteParAdr | architecte |
| POST | `/commandes/archiverIdees` | commande | archiverIdees | architecte |
| POST | `/commandes/arreterMasse` | commande | arreterMasse | architecte, decideur, porteur |
| POST | `/commandes/changerEtapeInitiative` | commande | changerEtapeInitiative | architecte |
| POST | `/commandes/changerStatut` | commande | changerStatut | architecte |
| POST | `/commandes/changerStatutLot` | commande | changerStatutLot | architecte, porteur |
| POST | `/commandes/chargerJeuDonnees` | commande | chargerJeuDonnees | architecte |
| POST | `/commandes/classerInitiative` | commande | classerInitiative | architecte |
| POST | `/commandes/cloreRevue` | commande | cloreRevue | architecte |
| POST | `/commandes/cloturerCampagne` | commande | cloturerCampagne | architecte, decideur |
| POST | `/commandes/cloturerExercice` | commande | cloturerExercice | architecte, decideur |
| POST | `/commandes/commenterIdee` | commande | commenterIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/configurerNotifications` | commande | configurerNotifications | architecte |
| POST | `/commandes/confirmerCommande` | commande | confirmerCommande | architecte, decideur, porteur |
| POST | `/commandes/confirmerMasse` | commande | confirmerMasse | architecte, decideur, porteur |
| POST | `/commandes/confirmerModification` | commande | confirmerModification | architecte, decideur, porteur |
| POST | `/commandes/confirmerProposition` | commande | confirmerProposition | architecte, porteur |
| POST | `/commandes/corrigerObjetImporte` | commande | corrigerObjetImporte | architecte |
| POST | `/commandes/creerApplication` | commande | creerApplication | architecte |
| POST | `/commandes/creerCapacite` | commande | creerCapacite | architecte |
| POST | `/commandes/creerConversation` | commande | creerConversation | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/creerEnjeu` | commande | creerEnjeu | architecte |
| POST | `/commandes/creerEquipe` | commande | creerEquipe | architecte |
| POST | `/commandes/creerExercice` | commande | creerExercice | architecte, decideur |
| POST | `/commandes/creerGap` | commande | creerGap | architecte |
| POST | `/commandes/creerInitiative` | commande | creerInitiative | architecte, porteur |
| POST | `/commandes/creerLot` | commande | creerLot | architecte, porteur |
| POST | `/commandes/creerNcDepuisEvaluation` | commande | creerNcDepuisEvaluation | architecte |
| POST | `/commandes/creerPortefeuille` | commande | creerPortefeuille | architecte |
| POST | `/commandes/creerRegle` | commande | creerRegle | architecte |
| POST | `/commandes/creerTechnologie` | commande | creerTechnologie | architecte |
| POST | `/commandes/deciderAdr` | commande | deciderAdr | decideur |
| POST | `/commandes/deciderRelease` | commande | deciderRelease | responsable_production |
| POST | `/commandes/declarerDependance` | commande | declarerDependance | architecte, porteur |
| POST | `/commandes/definirAnnotationArbitrage` | commande | definirAnnotationArbitrage | architecte, decideur, porteur |
| POST | `/commandes/definirDemarrage` | commande | definirDemarrage | architecte, porteur |
| POST | `/commandes/definirDocumentGouvernance` | commande | definirDocumentGouvernance | architecte, porteur |
| POST | `/commandes/definirEtalement` | commande | definirEtalement | architecte, decideur |
| POST | `/commandes/definirFonctionTransverse` | commande | definirFonctionTransverse | architecte, decideur |
| POST | `/commandes/definirParametresExercice` | commande | definirParametresExercice | architecte, decideur |
| POST | `/commandes/definirParametresPortefeuilleExercice` | commande | definirParametresPortefeuilleExercice | architecte, decideur |
| POST | `/commandes/definirPreferencesNotifications` | commande | definirPreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/definirPriorite` | commande | definirPriorite | architecte, porteur |
| POST | `/commandes/definirRunInitiative` | commande | definirRunInitiative | architecte, porteur |
| POST | `/commandes/definirSousEnveloppes` | commande | definirSousEnveloppes | architecte, porteur |
| POST | `/commandes/definirStatutBudget` | commande | definirStatutBudget | architecte, decideur |
| POST | `/commandes/definirTransversesInitiative` | commande | definirTransversesInitiative | architecte, porteur |
| POST | `/commandes/demanderAvisArchitecture` | commande | demanderAvisArchitecture | architecte, porteur |
| POST | `/commandes/demanderPropositionsNotation` | commande | demanderPropositionsNotation | architecte |
| POST | `/commandes/deposerFichierChat` | commande | deposerFichierChat | architecte, decideur, porteur |
| POST | `/commandes/deposerIdee` | commande | deposerIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/desinscrireAdr` | commande | desinscrireAdr | architecte |
| POST | `/commandes/ecarterIdee` | commande | ecarterIdee | architecte, decideur, porteur |
| POST | `/commandes/ecarterPropositionNotation` | commande | ecarterPropositionNotation | architecte |
| POST | `/commandes/ecarterVerdictPropose` | commande | ecarterVerdictPropose | architecte |
| POST | `/commandes/enregistrerVerdict` | commande | enregistrerVerdict | architecte |
| POST | `/commandes/enregistrerVersion` | commande | enregistrerVersion | architecte |
| POST | `/commandes/envoyerAlertes` | commande | envoyerAlertes | architecte |
| POST | `/commandes/evaluerFamilles` | commande | evaluerFamilles | architecte |
| POST | `/commandes/evaluerRegle` | commande | evaluerRegle | architecte |
| POST | `/commandes/exporterNotationParc` | lecture | exporterNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterReferentiel` | lecture | exporterReferentiel | architecte |
| POST | `/commandes/exporterRoadmap` | lecture | exporterRoadmap | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideApplications` | lecture | exporterSlideApplications | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideBudget` | lecture | exporterSlideBudget | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideCapacites` | lecture | exporterSlideCapacites | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideCoutEquipes` | lecture | exporterSlideCoutEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideDecisions` | lecture | exporterSlideDecisions | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideEnjeux` | lecture | exporterSlideEnjeux | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideEquipes` | lecture | exporterSlideEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideGantt` | lecture | exporterSlideGantt | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideGaps` | lecture | exporterSlideGaps | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideInstance` | lecture | exporterSlideInstance | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideLots` | lecture | exporterSlideLots | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideReglesEcart` | lecture | exporterSlideReglesEcart | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/exporterSlideTime` | lecture | exporterSlideTime | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/extraireDepuisDocuments` | commande | extraireDepuisDocuments | architecte |
| POST | `/commandes/fusionnerObjetImporte` | commande | fusionnerObjetImporte | architecte |
| POST | `/commandes/genererBrouillonAdr` | commande | genererBrouillonAdr | architecte |
| POST | `/commandes/genererDossier` | commande | genererDossier | architecte |
| POST | `/commandes/genererNoteArbitrage` | commande | genererNoteArbitrage | architecte |
| POST | `/commandes/genererPackRevue` | commande | genererPackRevue | architecte |
| POST | `/commandes/genererSchema` | commande | genererSchema | architecte |
| POST | `/commandes/genererSlideDecision` | commande | genererSlideDecision | architecte |
| POST | `/commandes/gererActionRevue` | commande | gererActionRevue | architecte |
| POST | `/commandes/gererLien` | commande | gererLien | architecte, porteur |
| POST | `/commandes/gererTacheAdr` | commande | gererTacheAdr | architecte, decideur |
| POST | `/commandes/importerCommentaires` | commande | importerCommentaires | architecte |
| POST | `/commandes/importerDocuments` | commande | importerDocuments | architecte |
| POST | `/commandes/importerGrapheMarkdown` | commande | importerGrapheMarkdown | architecte |
| POST | `/commandes/importerTranscription` | commande | importerTranscription | architecte |
| POST | `/commandes/incorporerIdee` | commande | incorporerIdee | architecte, decideur, porteur |
| POST | `/commandes/inscrireAdrARevue` | commande | inscrireAdrARevue | architecte |
| POST | `/commandes/inscrireRelease` | commande | inscrireRelease | architecte, responsable_production |
| POST | `/commandes/joindreDocument` | commande | joindreDocument | architecte, porteur |
| POST | `/commandes/joindreDocumentIdee` | commande | joindreDocumentIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/lancerEvaluation` | commande | lancerEvaluation | architecte |
| POST | `/commandes/leverNc` | commande | leverNc | architecte |
| POST | `/commandes/leverNcComite` | commande | leverNcComite | responsable_production |
| POST | `/commandes/lierInitiative` | commande | lierInitiative | architecte |
| POST | `/commandes/marquerInitiativeLivree` | commande | marquerInitiativeLivree | architecte |
| POST | `/commandes/marquerNotationRevue` | commande | marquerNotationRevue | architecte |
| POST | `/commandes/mettreAJourApplication` | commande | mettreAJourApplication | architecte |
| POST | `/commandes/modifierCampagne` | commande | modifierCampagne | architecte, decideur |
| POST | `/commandes/modifierEquipe` | commande | modifierEquipe | architecte |
| POST | `/commandes/modifierGraphe` | commande | modifierGraphe | architecte |
| POST | `/commandes/modifierIdee` | commande | modifierIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/modifierLot` | commande | modifierLot | architecte, porteur |
| POST | `/commandes/modifierObjet` | commande | modifierObjet | architecte, porteur |
| POST | `/commandes/modifierParametrageIdees` | commande | modifierParametrageIdees | architecte |
| POST | `/commandes/modifierPortefeuille` | commande | modifierPortefeuille | architecte |
| POST | `/commandes/modifierProposition` | commande | modifierProposition | architecte, porteur |
| POST | `/commandes/modifierRegle` | commande | modifierRegle | architecte |
| POST | `/commandes/modifierRelease` | commande | modifierRelease | architecte, porteur |
| POST | `/commandes/modifierResultatCle` | commande | modifierResultatCle | architecte |
| POST | `/commandes/modifierSeuilsNotation` | commande | modifierSeuilsNotation | architecte |
| POST | `/commandes/modifierTechnologie` | commande | modifierTechnologie | architecte |
| POST | `/commandes/noterApplication` | commande | noterApplication | architecte |
| POST | `/commandes/noterArchitecture` | commande | noterArchitecture | architecte |
| POST | `/commandes/noterValeur` | commande | noterValeur | architecte, porteur |
| POST | `/commandes/noterWsjf` | commande | noterWsjf | architecte, porteur |
| POST | `/commandes/ouvrirCampagne` | commande | ouvrirCampagne | architecte, decideur |
| POST | `/commandes/ouvrirExerciceSuivant` | commande | ouvrirExerciceSuivant | architecte |
| POST | `/commandes/ouvrirNc` | commande | ouvrirNc | architecte |
| POST | `/commandes/ouvrirNcComite` | commande | ouvrirNcComite | responsable_production |
| POST | `/commandes/passerIdee` | commande | passerIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/planifierPorte` | commande | planifierPorte | architecte, porteur |
| POST | `/commandes/planifierRevue` | commande | planifierRevue | architecte |
| POST | `/commandes/positionnerVersion` | commande | positionnerVersion | architecte |
| POST | `/commandes/prendreSnapshot` | commande | prendreSnapshot | architecte, decideur, porteur |
| POST | `/commandes/preparerDossierPorte` | commande | preparerDossierPorte | architecte, porteur |
| POST | `/commandes/previsualiserImportNotation` | apercu | previsualiserImportNotation | architecte |
| POST | `/commandes/proposerArbitrage` | commande | proposerArbitrage | architecte |
| POST | `/commandes/proposerComplexite` | commande | proposerComplexite | architecte, porteur |
| POST | `/commandes/proposerDecisionsComparables` | commande | proposerDecisionsComparables | architecte |
| POST | `/commandes/proposerIssuesDepuisTranscription` | commande | proposerIssuesDepuisTranscription | architecte |
| POST | `/commandes/proposerLissageCampagne` | commande | proposerLissageCampagne | architecte |
| POST | `/commandes/proposerOrdreDuJour` | commande | proposerOrdreDuJour | architecte |
| POST | `/commandes/proposerPorte` | commande | proposerPorte | architecte |
| POST | `/commandes/proposerQualificationAdherence` | commande | proposerQualificationAdherence | architecte, porteur |
| POST | `/commandes/proposerVerdicts` | commande | proposerVerdicts | architecte |
| POST | `/commandes/qualifierAdherence` | commande | qualifierAdherence | architecte, porteur |
| POST | `/commandes/qualifierDepuisEdb` | commande | qualifierDepuisEdb | architecte, porteur |
| POST | `/commandes/rattacherCapacite` | commande | rattacherCapacite | architecte |
| POST | `/commandes/rattacherEquipe` | commande | rattacherEquipe | architecte |
| POST | `/commandes/rattacherInitiative` | commande | rattacherInitiative | architecte, porteur |
| POST | `/commandes/rattacherNcAGap` | commande | rattacherNcAGap | architecte |
| POST | `/commandes/rattacherTechnologie` | commande | rattacherTechnologie | architecte |
| POST | `/commandes/reactiverInitiative` | commande | reactiverInitiative | architecte |
| POST | `/commandes/redigerAdrEvaluation` | commande | redigerAdrEvaluation | architecte |
| POST | `/commandes/redigerBrouillonDecision` | commande | redigerBrouillonDecision | architecte |
| POST | `/commandes/redigerCompteRendu` | commande | redigerCompteRendu | architecte |
| POST | `/commandes/refuserLot` | commande | refuserLot | architecte, porteur |
| POST | `/commandes/regenererSchema` | commande | regenererSchema | architecte |
| POST | `/commandes/reindexer` | commande | reindexer | architecte |
| POST | `/commandes/rejeterObjetImporte` | commande | rejeterObjetImporte | architecte |
| POST | `/commandes/remettreALEtude` | commande | remettreALEtude | architecte, decideur, porteur |
| POST | `/commandes/remplacerAdr` | commande | remplacerAdr | architecte |
| POST | `/commandes/renseignerAttendu` | commande | renseignerAttendu | architecte, porteur |
| POST | `/commandes/renseignerCriteres` | commande | renseignerCriteres | architecte |
| POST | `/commandes/renseignerValeur` | commande | renseignerValeur | architecte, porteur |
| POST | `/commandes/repondreQualification` | commande | repondreQualification | architecte, porteur |
| POST | `/commandes/reprendreEngagees` | commande | reprendreEngagees | architecte, decideur |
| POST | `/commandes/reprendreMasse` | commande | reprendreMasse | architecte, decideur, porteur |
| POST | `/commandes/requalifierNc` | commande | requalifierNc | responsable_production |
| POST | `/commandes/restaurerIdee` | commande | restaurerIdee | architecte |
| POST | `/commandes/retenirDansCampagne` | commande | retenirDansCampagne | architecte, decideur |
| POST | `/commandes/retenirInitiative` | commande | retenirInitiative | architecte, decideur |
| POST | `/commandes/retenirNotes` | commande | retenirNotes | architecte |
| POST | `/commandes/retenirPropositionsNotation` | commande | retenirPropositionsNotation | architecte |
| POST | `/commandes/retenirVerdictsProposes` | commande | retenirVerdictsProposes | architecte |
| POST | `/commandes/retirerDeCampagne` | commande | retirerDeCampagne | architecte, decideur |
| POST | `/commandes/retirerDependance` | commande | retirerDependance | architecte, porteur |
| POST | `/commandes/retirerFichierChat` | commande | retirerFichierChat | architecte, decideur, porteur |
| POST | `/commandes/retirerInscription` | commande | retirerInscription | architecte, responsable_production |
| POST | `/commandes/retirerRelease` | commande | retirerRelease | architecte, porteur |
| POST | `/commandes/retirerResultatCle` | commande | retirerResultatCle | architecte |
| POST | `/commandes/retirerVersion` | commande | retirerVersion | architecte |
| POST | `/commandes/reviserResteAFaire` | commande | reviserResteAFaire | architecte, decideur, porteur |
| POST | `/commandes/rouvrirCampagne` | commande | rouvrirCampagne | architecte, decideur |
| POST | `/commandes/soumettreDecision` | commande | soumettreDecision | architecte |
| POST | `/commandes/soutenirIdee` | commande | soutenirIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/supprimerCapacite` | commande | supprimerCapacite | architecte |
| POST | `/commandes/supprimerConversation` | commande | supprimerConversation | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/supprimerIdee` | commande | supprimerIdee | architecte |
| POST | `/commandes/supprimerLot` | commande | supprimerLot | architecte, porteur |
| POST | `/commandes/synchroniserTechnologies` | commande | synchroniserTechnologies | architecte |
| POST | `/commandes/telechargerSchemaEvaluation` | lecture | telechargerSchemaEvaluation | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/trancherContradiction` | commande | trancherContradiction | architecte |
| POST | `/commandes/transformerTags` | commande | transformerTags | architecte |
| POST | `/commandes/validerComplexite` | commande | validerComplexite | architecte, porteur |
| POST | `/commandes/validerEvaluation` | commande | validerEvaluation | architecte |
| POST | `/commandes/validerGraphe` | commande | validerGraphe | architecte |
| POST | `/commandes/validerLot` | commande | validerLot | architecte, porteur |
| POST | `/commandes/validerObjetImporte` | commande | validerObjetImporte | architecte |
| POST | `/commandes/validerObjetsImportes` | commande | validerObjetsImportes | architecte |
| POST | `/commandes/validerOrdreDuJour` | commande | validerOrdreDuJour | architecte |
| POST | `/commandes/validerPropositionsRevue` | commande | validerPropositionsRevue | architecte |
| GET | `/decisions-en-attente` | lecture | decisionsEnAttente | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/decisions/:id/alertes` | lecture | lireAlertesDecision | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/dependances/non-tenues` | lecture | lireDependancesNonTenues | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/enjeux-servis` | lecture | enjeuxServis | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/enjeux/arbre` | lecture | lireArbreEnjeux | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes` | lecture | lireEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes/apercu-cout` | lecture | apercuCoutEquipe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes/ecart` | lecture | lireEcartEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes/ecart/apercu` | lecture | apercuEcartEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/evaluations/:id` | lecture | lireEvaluation | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/exports/liste` | lecture | exporterListe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/extensions` | lecture | lireExtensions | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/flash` | lecture | flash | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/flash-profil` | lecture | flashProfil | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/flash-profil/visite` | commande | noterVisite | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/gabarits/:gabarit` | lecture | obtenirGabarit | architecte |
| GET | `/idees` | lecture | listerIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/:id` | lecture | lireIdee | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/:id/documents` | lecture | lireDocumentIdee | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/enjeux` | lecture | enjeuxPourIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/matcher` | lecture | piocherIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/mes-matchs` | lecture | mesMatchs | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/import/lots` | lecture | listerLotsImport | architecte |
| GET | `/import/lots/:lot` | lecture | lireLotImport | architecte |
| GET | `/instances/:revue/invitation` | lecture | lireInvitationRevue | architecte |
| GET | `/instances/:revue/propositions` | lecture | lirePropositionsRevue | architecte, decideur |
| GET | `/instances/:revue/transcription` | lecture | lireTranscriptionRevue | architecte, decideur |
| GET | `/instances/:seance/mises-en-production` | lecture | lireComiteMep | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/jurisprudence/:id` | lecture | lireJurisprudence | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/licence` | lecture | lireLicence | architecte |
| GET | `/lots` | lecture | listerLots | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/lots-ecriture` | lecture | listerLotsEcriture | architecte, porteur |
| GET | `/lots-ecriture/:id` | lecture | lireLot | architecte, porteur |
| GET | `/matrice-gaps` | lecture | matriceGaps | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/matrice-time` | lecture | matriceTime | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/moi` | lecture | — | — |
| GET | `/notation/carte-time` | lecture | lireCarteTime | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/notation/parc` | lecture | lireNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/notifications/preferences` | lecture | lirePreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/notifications/reglages` | lecture | lireReglagesNotifications | architecte |
| GET | `/objets` | lecture | listerObjets | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id` | lecture | lireFiche | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/alertes` | lecture | alertesInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/decision/gestes` | lecture | lireGestesDecision | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/dependances` | lecture | lireDependancesInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/documents` | lecture | telechargerPieceJointe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/historique` | lecture | lireHistoriqueObjet | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/lots` | lecture | lireLotsInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/valeur/apercu` | lecture | apercuValeur | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/validation` | lecture | lireValidation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id/versions` | lecture | listerVersions | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:initiative/mises-en-production` | lecture | lireMisesEnProduction | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/observabilite/sante` | lecture | lireSante | architecte |
| GET | `/parametrage/idees` | lecture | lireParametrageIdees | architecte |
| GET | `/parametrage/notation` | lecture | lireSeuilsNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/parametrage/notation/apercu` | lecture | apercuSeuilsNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/parametrage/notation/ecran` | lecture | lireEcranSeuils | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/parametrage/perimetres` | lecture | lirePerimetres | architecte |
| PUT | `/parametrage/perimetres/:utilisateur` | commande | definirPerimetre | architecte |
| GET | `/parametrage/personnes` | lecture | listerPersonnes | architecte |
| POST | `/parametrage/personnes` | commande | inviterPersonne | architecte |
| DELETE | `/parametrage/personnes/:id` | commande | retirerAccesPersonne | architecte |
| PATCH | `/parametrage/personnes/:id` | commande | changerRolePersonne | architecte |
| GET | `/parametrage/personnes/acces` | lecture | — | — |
| GET | `/personnes/recherche` | lecture | rechercherPersonnes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/portefeuilles` | lecture | lirePortefeuilles | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/recherche` | lecture | rechercher | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/references` | lecture | chercherReferences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/roadmap/vues` | lecture | lireRoadmapVues | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/sante` | lecture | — | — |
| GET | `/schemas/:initiative/:niveau` | lecture | lireSchema | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/tags/parc` | lecture | parcTags | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies` | lecture | lireCatalogueTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/:id` | lecture | lireTechnologie | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/ecran` | lecture | lireEcranTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/produits` | lecture | rechercherProduitsEndoflife | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/synchronisation` | lecture | lireSynchronisationTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/transcriptions/fournisseurs` | lecture | lireFournisseursTranscription | architecte |
