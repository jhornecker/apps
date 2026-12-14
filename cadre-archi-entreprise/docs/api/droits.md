# Droits par route (généré du catalogue, ne pas modifier à la main)

| Méthode | Chemin | Nature | Action | Rôles |
| --- | --- | --- | --- | --- |
| GET | `/adherences` | lecture | lireAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/adherences/:a/:b/generate-arbitration-note` | commande | genererNoteArbitrage | architecte |
| POST | `/adherences/:a/:b/propose-qualification` | commande | proposerQualificationAdherence | architecte, porteur |
| POST | `/adherences/:a/:b/qualify` | commande | qualifierAdherence | architecte, porteur |
| GET | `/adherences/matrice` | lecture | lireMatriceAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/ordre` | lecture | lireOrdreConstruction | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/parametrage` | lecture | lireParametrageAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda` | lecture | lireAgenda | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda/echeances` | lecture | lireEcheancesInstances | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications` | commande | creerApplication | architecte |
| PATCH | `/applications/:id` | commande | mettreAJourApplication | architecte |
| POST | `/applications/:id/adequacy/functional/preview` | apercu | apercuAdequationFonctionnelle | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequacy/functional/rate` | commande | noterAdequationFonctionnelle | architecte |
| POST | `/applications/:id/adequacy/technical/preview` | apercu | apercuAdequationTechnique | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequacy/technical/rate` | commande | noterAdequationTechnique | architecte |
| GET | `/applications/:id/adequation/fonctionnelle` | lecture | lireAdequationFonctionnelle | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/adequation/synthese` | lecture | lireSyntheseAdequation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/adequation/technique` | lecture | lireAdequationTechnique | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/correspondances-stack` | lecture | lireCorrespondancesStack | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/applications/:id/criteria` | commande | renseignerCriteres | architecte |
| POST | `/applications/:id/dismiss-proposal` | commande | ecarterPropositionNotation | architecte |
| PATCH | `/applications/:id/graph` | commande | modifierGrapheApplication | architecte |
| POST | `/applications/:id/graph/validate` | commande | validerGrapheApplication | architecte |
| POST | `/applications/:id/mark-rating-reviewed` | commande | marquerNotationRevue | architecte |
| GET | `/applications/:id/notation` | lecture | lireNotationApplication | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/apercu` | lecture | apercuNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/onglet` | lecture | lireOngletNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/synthese` | lecture | lireSyntheseNotation | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/rate` | commande | noterApplication | architecte |
| POST | `/applications/:id/resolve-contradiction` | commande | trancherContradictionApplication | architecte |
| POST | `/applications/:id/schema/export` | lecture | exporterSchemaApplication | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/select-proposals` | commande | retenirPropositionsNotation | architecte |
| POST | `/applications/:id/select-ratings` | commande | retenirNotes | architecte |
| POST | `/applications/:id/verdicts/dismiss-proposal` | commande | ecarterVerdictProposeApplication | architecte |
| POST | `/applications/:id/verdicts/open-non-conformity` | commande | ouvrirNcDepuisVerdict | architecte |
| POST | `/applications/:id/verdicts/propose` | commande | proposerVerdictsApplication | architecte |
| POST | `/applications/:id/verdicts/select-proposals` | commande | retenirVerdictsProposesApplication | architecte |
| GET | `/budget/campagnes/:id/cloture` | lecture | previsualiserCloture | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/cout-valeur` | lecture | lireCoutValeurCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/grille` | lecture | lireGrilleCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/synthese` | lecture | lireSyntheseCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/campaigns/:campagne` | commande | modifierCampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/cancel-opening` | commande | annulerOuvertureCampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/close` | commande | cloturerCampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/portfolios` | commande | ajouterPortefeuilleACampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/reopen` | commande | rouvrirCampagne | architecte, decideur |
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
| POST | `/budget/fiscal-years` | commande | creerExercice | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/apply-smoothing` | commande | appliquerLissageCampagne | architecte |
| POST | `/budget/fiscal-years/:exercice/arbitrate` | commande | arbitrerInitiatives | architecte, porteur |
| POST | `/budget/fiscal-years/:exercice/campaigns` | commande | ouvrirCampagne | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/close` | commande | cloturerExercice | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/open-next` | commande | ouvrirExerciceSuivant | architecte |
| POST | `/budget/fiscal-years/:exercice/propose-smoothing` | commande | proposerLissageCampagne | architecte |
| POST | `/budget/fiscal-years/:exercice/resume-committed` | commande | reprendreEngagees | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/snapshots` | commande | prendreSnapshot | architecte, decideur, porteur |
| PATCH | `/budget/fiscal-years/:id/cross-functions/:code` | commande | definirFonctionTransverse | architecte, decideur |
| PATCH | `/budget/fiscal-years/:id/parameters` | commande | definirParametresExercice | architecte, decideur |
| PATCH | `/budget/fiscal-years/:id/portfolios/:portefeuille` | commande | definirParametresPortefeuilleExercice | architecte, decideur |
| GET | `/budget/initiatives/:id/apercu-arbitrage` | lecture | previsualiserArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/initiatives/:id/arbitration-note` | commande | definirAnnotationArbitrage | architecte, decideur, porteur |
| PATCH | `/budget/initiatives/:id/cross-cutting` | commande | definirTransversesInitiative | architecte, porteur |
| GET | `/budget/initiatives/:id/fiche-arbitrage` | lecture | lireFicheArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/montants` | lecture | lireMontantsInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/initiatives/:id/record-adjustment` | commande | acterAjustement | architecte, decideur |
| POST | `/budget/initiatives/:id/remove-from-campaign` | commande | retirerDeCampagne | architecte, decideur |
| GET | `/budget/initiatives/:id/reste-a-faire` | lecture | previsualiserResteAFaire | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/initiatives/:id/revise-remaining-work` | commande | reviserResteAFaire | architecte, decideur, porteur |
| PATCH | `/budget/initiatives/:id/run` | commande | definirRunInitiative | architecte, porteur |
| POST | `/budget/initiatives/:id/select` | commande | retenirInitiative | architecte, decideur |
| POST | `/budget/initiatives/:id/select-in-campaign` | commande | retenirDansCampagne | architecte, decideur |
| PATCH | `/budget/initiatives/:id/spreading` | commande | definirEtalement | architecte, decideur |
| PATCH | `/budget/initiatives/:id/start` | commande | definirDemarrage | architecte, porteur |
| PATCH | `/budget/initiatives/:id/status` | commande | definirStatutBudget | architecte, decideur |
| PATCH | `/budget/initiatives/:id/sub-envelopes` | commande | definirSousEnveloppes | architecte, porteur |
| GET | `/budget/snapshots/:id/acte` | lecture | previsualiserActe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/snapshots/:id/comparaison` | lecture | comparerSnapshot | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/snapshots/:id/record` | commande | acterSnapshot | architecte, decideur, porteur |
| POST | `/capabilities` | commande | creerCapacite | architecte |
| DELETE | `/capabilities/:id` | commande | supprimerCapacite | architecte |
| POST | `/capabilities/:id/attach` | commande | rattacherCapacite | architecte |
| GET | `/carte-capacites` | lecture | carteCapacites | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/catalogue/types/:type` | lecture | decrireTypeSaisie | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations` | lecture | listerConversations | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/chat/conversations` | commande | creerConversation | architecte, decideur, porteur, lecteur, responsable_production |
| DELETE | `/chat/conversations/:conversation/files/:fichier` | commande | retirerFichierChat | architecte, decideur, porteur |
| PATCH | `/chat/conversations/:conversation/proposals/:proposition` | commande | modifierProposition | architecte, porteur |
| POST | `/chat/conversations/:conversation/proposals/:proposition/cancel` | commande | annulerProposition | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/chat/conversations/:conversation/proposals/:proposition/confirm` | commande | confirmerProposition | architecte, porteur |
| POST | `/chat/conversations/:conversation/proposals/:proposition/confirm-bulk` | commande | confirmerMasse | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/proposals/:proposition/confirm-change` | commande | confirmerModification | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/proposals/:proposition/confirm-command` | commande | confirmerCommande | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/proposals/:proposition/resume` | commande | reprendreMasse | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/proposals/:proposition/stop` | commande | arreterMasse | architecte, decideur, porteur |
| DELETE | `/chat/conversations/:id` | commande | supprimerConversation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations/:id` | lecture | lireConversation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations/:id/propositions/:proposition/arbitrage.xlsx` | lecture | telechargerArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations/:id/propositions/:proposition/lignes` | lecture | lireLignesMasse | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/etat` | lecture | lireEtatChat | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/chat/messages` | commande | envoyerMessage | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/analyserJeuDonnees` | commande | analyserJeuDonnees | architecte |
| POST | `/commandes/appliquerImportNotation` | commande | appliquerImportNotation | architecte |
| POST | `/commandes/chargerJeuDonnees` | commande | chargerJeuDonnees | architecte |
| POST | `/commandes/deposerFichierChat` | commande | deposerFichierChat | architecte, decideur, porteur |
| POST | `/commandes/deposerIdee` | commande | deposerIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/extraireDepuisDocuments` | commande | extraireDepuisDocuments | architecte |
| POST | `/commandes/gererActionRevue` | commande | gererActionRevue | architecte |
| POST | `/commandes/gererLien` | commande | gererLien | architecte, porteur |
| POST | `/commandes/gererTacheAdr` | commande | gererTacheAdr | architecte, decideur |
| POST | `/commandes/importerCommentaires` | commande | importerCommentaires | architecte |
| POST | `/commandes/importerDocuments` | commande | importerDocuments | architecte |
| POST | `/commandes/importerGrapheMarkdownApplication` | commande | importerGrapheMarkdownApplication | architecte |
| POST | `/commandes/importerTranscription` | commande | importerTranscription | architecte |
| POST | `/commandes/joindreDocument` | commande | joindreDocument | architecte, porteur |
| POST | `/commandes/joindreDocumentIdee` | commande | joindreDocumentIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/modifierIdee` | commande | modifierIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/previsualiserImportNotation` | apercu | previsualiserImportNotation | architecte |
| POST | `/commandes/qualifierDepuisEdb` | commande | qualifierDepuisEdb | architecte, porteur |
| GET | `/decisions-en-attente` | lecture | decisionsEnAttente | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/decisions/:id/alertes` | lecture | lireAlertesDecision | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/decisions/adr/:id/decide` | commande | deciderAdr | decideur |
| POST | `/decisions/adr/:id/generate-review-pack` | commande | genererPackRevue | architecte |
| POST | `/decisions/adr/:id/generate-slide` | commande | genererSlideDecision | architecte |
| POST | `/decisions/adr/:id/register-for-review` | commande | inscrireAdrARevue | architecte |
| POST | `/decisions/adr/:id/replace` | commande | remplacerAdr | architecte |
| POST | `/decisions/adr/:id/submit` | commande | soumettreDecision | architecte |
| POST | `/decisions/adr/:id/unregister` | commande | desinscrireAdr | architecte |
| POST | `/decisions/adr/draft` | commande | redigerBrouillonDecision | architecte |
| POST | `/decisions/adr/propose-arbitration` | commande | proposerArbitrage | architecte |
| PATCH | `/decisions/committee/:decision/document` | commande | definirDocumentDecision | architecte, porteur |
| PATCH | `/decisions/committee/:decision/options` | commande | definirOptionsDecision | architecte, porteur |
| POST | `/decisions/committee/:decision/render` | commande | rendreDecisionRevue | decideur |
| GET | `/decisions/committee/:decision/review` | lecture | lireDecisionRevue | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/dependances/non-tenues` | lecture | lireDependancesNonTenues | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/enjeux-servis` | lecture | enjeuxServis | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/enjeux/arbre` | lecture | lireArbreEnjeux | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes` | lecture | lireEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes/apercu-cout` | lecture | apercuCoutEquipe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes/ecart` | lecture | lireEcartEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes/ecart/apercu` | lecture | apercuEcartEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/exports/liste` | lecture | exporterListe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/extensions` | lecture | lireExtensions | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/flash` | lecture | flash | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/flash-profil` | lecture | flashProfil | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/flash-profil/visite` | commande | noterVisite | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/gabarits/:gabarit` | lecture | obtenirGabarit | architecte |
| POST | `/gaps` | commande | creerGap | architecte |
| POST | `/ideas/:id/comment` | commande | commenterIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/delete` | commande | supprimerIdee | architecte |
| POST | `/ideas/:id/dismiss` | commande | ecarterIdee | architecte, decideur, porteur |
| POST | `/ideas/:id/incorporate` | commande | incorporerIdee | architecte, decideur, porteur |
| POST | `/ideas/:id/pass` | commande | passerIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/restore` | commande | restaurerIdee | architecte |
| POST | `/ideas/:id/return-to-study` | commande | remettreALEtude | architecte, decideur, porteur |
| POST | `/ideas/:id/support` | commande | soutenirIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/archive` | commande | archiverIdees | architecte |
| PATCH | `/ideas/settings` | commande | modifierParametrageIdees | architecte |
| GET | `/idees` | lecture | listerIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/:id` | lecture | lireIdee | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/:id/documents` | lecture | lireDocumentIdee | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/enjeux` | lecture | enjeuxPourIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/matcher` | lecture | piocherIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/mes-matchs` | lecture | mesMatchs | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/import/lots` | lecture | listerLotsImport | architecte |
| GET | `/import/lots/:lot` | lecture | lireLotImport | architecte |
| POST | `/imports/:lot/objects/:cle/arbitrate-by-adr` | commande | arbitrerObjetImporteParAdr | architecte |
| POST | `/imports/:lot/objects/:cle/correct` | commande | corrigerObjetImporte | architecte |
| POST | `/imports/:lot/objects/:cle/merge` | commande | fusionnerObjetImporte | architecte |
| POST | `/imports/:lot/objects/:cle/reject` | commande | rejeterObjetImporte | architecte |
| POST | `/imports/:lot/objects/:cle/validate` | commande | validerObjetImporte | architecte |
| POST | `/imports/:lot/validate-objects` | commande | validerObjetsImportes | architecte |
| POST | `/index/rebuild` | commande | reindexer | architecte |
| POST | `/initiatives` | commande | creerInitiative | architecte, porteur |
| POST | `/initiatives/:id/answer-qualification` | commande | repondreQualification | architecte, porteur |
| POST | `/initiatives/:id/attach-portfolio` | commande | rattacherInitiative | architecte, porteur |
| PATCH | `/initiatives/:id/calendrier` | commande | definirCalendrier | architecte, porteur |
| GET | `/initiatives/:id/calendrier/apercu` | lecture | apercuCalendrier | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/initiatives/:id/change-stage` | commande | changerEtapeInitiative | architecte |
| POST | `/initiatives/:id/classify` | commande | classerInitiative | architecte |
| POST | `/initiatives/:id/fill-in-value` | commande | renseignerValeur | architecte, porteur |
| POST | `/initiatives/:id/link` | commande | lierInitiative | architecte |
| POST | `/initiatives/:id/mark-delivered` | commande | marquerInitiativeLivree | architecte |
| PATCH | `/initiatives/:id/priority` | commande | definirPriorite | architecte, porteur |
| POST | `/initiatives/:id/propose-complexity` | commande | proposerComplexite | architecte, porteur |
| GET | `/initiatives/:id/reviews` | lecture | lireRevues | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/initiatives/:id/reviews` | commande | preparerRevue | architecte, porteur |
| PATCH | `/initiatives/:id/reviews/:revue` | commande | modifierRevue | architecte, porteur |
| PATCH | `/initiatives/:id/reviews/:revue/expectations/:code` | commande | renseignerAttenduRevue | architecte, porteur |
| POST | `/initiatives/:id/reviews/:revue/expectations/:code/force` | commande | forcerAttendu | architecte |
| POST | `/initiatives/:id/reviews/:revue/prepare-file` | commande | preparerDossierRevue | architecte, porteur |
| POST | `/initiatives/:id/reviews/:revue/propose-decision` | commande | proposerDecisionRevue | architecte |
| POST | `/initiatives/:id/reviews/:revue/request-opinion` | commande | demanderAvisArchitectureRevue | architecte, porteur |
| POST | `/initiatives/:id/reviews/:revue/withdraw` | commande | retirerRevue | architecte, porteur |
| POST | `/initiatives/:id/rule-evaluations` | commande | evaluerRegle | architecte |
| POST | `/initiatives/:id/validate-complexity` | commande | validerComplexite | architecte, porteur |
| PATCH | `/initiatives/:id/value` | commande | noterValeur | architecte, porteur |
| PATCH | `/initiatives/:id/wsjf` | commande | noterWsjf | architecte, porteur |
| POST | `/initiatives/:initiative/abandon` | commande | abandonnerInitiative | architecte |
| POST | `/initiatives/:initiative/assign-team` | commande | affecterEquipeInitiative | architecte, porteur |
| POST | `/initiatives/:initiative/generate-adr-draft` | commande | genererBrouillonAdr | architecte |
| POST | `/initiatives/:initiative/generate-file` | commande | genererDossier | architecte |
| POST | `/initiatives/:initiative/governance-documents` | commande | definirDocumentGouvernance | architecte, porteur |
| POST | `/initiatives/:initiative/propose-comparable-decisions` | commande | proposerDecisionsComparables | architecte |
| POST | `/initiatives/:initiative/reactivate` | commande | reactiverInitiative | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/generate` | commande | genererSchema | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/regenerate` | commande | regenererSchema | architecte |
| POST | `/initiatives/:initiative/work-packages` | commande | ajouterLot | architecte, porteur |
| POST | `/initiatives/:source/dependencies` | commande | declarerDependance | architecte, porteur |
| DELETE | `/initiatives/:source/dependencies/:cible` | commande | retirerDependance | architecte, porteur |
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
| POST | `/non-conformities` | commande | ouvrirNc | architecte |
| POST | `/non-conformities/:nc/accept-by-adr` | commande | accepterNcParAdr | decideur |
| POST | `/non-conformities/:nc/attach-to-gap` | commande | rattacherNcAGap | architecte |
| POST | `/non-conformities/:nc/lift` | commande | leverNc | architecte |
| POST | `/non-conformities/:nc/lift-committee` | commande | leverNcComite | responsable_production |
| POST | `/non-conformities/:nc/requalify` | commande | requalifierNc | responsable_production |
| POST | `/non-conformities/open-committee` | commande | ouvrirNcComite | responsable_production |
| GET | `/notation/carte-time` | lecture | lireCarteTime | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/notation/parc` | lecture | lireNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/notifications/configuration` | commande | configurerNotifications | architecte |
| GET | `/notifications/preferences` | lecture | lirePreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/notifications/preferences` | commande | definirPreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/notifications/reglages` | lecture | lireReglagesNotifications | architecte |
| POST | `/notifications/send-alerts` | commande | envoyerAlertes | architecte |
| PATCH | `/objects/:id` | commande | modifierObjet | architecte, porteur |
| POST | `/objects/:id/change-status` | commande | changerStatut | architecte |
| POST | `/objects/:id/comments` | commande | ajouterCommentaire | architecte, decideur, porteur |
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
| POST | `/portfolios` | commande | creerPortefeuille | architecte |
| PATCH | `/portfolios/:code` | commande | modifierPortefeuille | architecte |
| POST | `/rating/export` | lecture | exporterNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/rating/request-proposals` | commande | demanderPropositionsNotation | architecte |
| PATCH | `/rating/thresholds` | commande | modifierSeuilsNotation | architecte |
| GET | `/recherche` | lecture | rechercher | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/reference-data/export` | lecture | exporterReferentiel | architecte |
| GET | `/references` | lecture | chercherReferences | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/releases` | commande | ajouterRelease | architecte, porteur |
| DELETE | `/releases/:release` | commande | retirerRelease | architecte, porteur |
| PATCH | `/releases/:release` | commande | modifierRelease | architecte, porteur |
| POST | `/releases/:release/cancel-registration` | commande | retirerInscription | architecte, responsable_production |
| POST | `/releases/:release/decide` | commande | deciderRelease | responsable_production |
| POST | `/releases/:release/register` | commande | inscrireRelease | architecte, responsable_production |
| POST | `/reviews` | commande | planifierRevue | architecte |
| POST | `/reviews/:revue/apply-issues` | commande | appliquerIssuesRetenues | decideur |
| POST | `/reviews/:revue/close` | commande | cloreRevue | architecte |
| POST | `/reviews/:revue/draft-minutes` | commande | redigerCompteRendu | architecte |
| POST | `/reviews/:revue/propose-agenda` | commande | proposerOrdreDuJour | architecte |
| POST | `/reviews/:revue/propose-issues` | commande | proposerIssuesDepuisTranscription | architecte |
| POST | `/reviews/:revue/validate-agenda` | commande | validerOrdreDuJour | architecte |
| POST | `/reviews/:revue/validate-proposals` | commande | validerPropositionsRevue | architecte |
| POST | `/roadmap/export` | lecture | exporterRoadmap | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/roadmap/vues` | lecture | lireRoadmapVues | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/rules` | commande | creerRegle | architecte |
| PATCH | `/rules/:id` | commande | modifierRegle | architecte |
| GET | `/sante` | lecture | — | — |
| GET | `/schemas/:initiative/:niveau` | lecture | lireSchema | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/applications/export` | lecture | exporterSlideApplications | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/budget/export` | lecture | exporterSlideBudget | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/capabilities/export` | lecture | exporterSlideCapacites | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/decisions/export` | lecture | exporterSlideDecisions | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/gantt/export` | lecture | exporterSlideGantt | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/gaps/export` | lecture | exporterSlideGaps | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/instances/export` | lecture | exporterSlideInstance | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/rule-gaps/export` | lecture | exporterSlideReglesEcart | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/stakes/export` | lecture | exporterSlideEnjeux | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/team-costs/export` | lecture | exporterSlideCoutEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/teams/export` | lecture | exporterSlideEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/time/export` | lecture | exporterSlideTime | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/work-packages/export` | lecture | exporterSlideLots | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/stakes` | commande | creerEnjeu | architecte |
| POST | `/stakes/:enjeu/key-results` | commande | ajouterResultatCle | architecte |
| DELETE | `/stakes/:enjeu/key-results/:resultat` | commande | retirerResultatCle | architecte |
| PATCH | `/stakes/:enjeu/key-results/:resultat` | commande | modifierResultatCle | architecte |
| GET | `/tags/parc` | lecture | parcTags | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/tags/transform` | commande | transformerTags | architecte |
| POST | `/teams` | commande | creerEquipe | architecte |
| PATCH | `/teams/:code` | commande | modifierEquipe | architecte |
| POST | `/teams/:equipe/attach` | commande | rattacherEquipe | architecte |
| GET | `/technologies` | lecture | lireCatalogueTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/technologies` | commande | creerTechnologie | architecte |
| GET | `/technologies/:id` | lecture | lireTechnologie | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/technologies/:id` | commande | modifierTechnologie | architecte |
| POST | `/technologies/:id/attach` | commande | rattacherTechnologie | architecte |
| POST | `/technologies/:id/versions` | commande | enregistrerVersion | architecte |
| DELETE | `/technologies/:id/versions/:cycle` | commande | retirerVersion | architecte |
| PATCH | `/technologies/:id/versions/:cycle` | commande | positionnerVersion | architecte |
| GET | `/technologies/ecran` | lecture | lireEcranTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/produits` | lecture | rechercherProduitsEndoflife | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/synchronisation` | lecture | lireSynchronisationTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/technologies/synchronize` | commande | synchroniserTechnologies | architecte |
| GET | `/transcriptions/fournisseurs` | lecture | lireFournisseursTranscription | architecte |
| DELETE | `/work-packages/:lot` | commande | supprimerLot | architecte, porteur |
| PATCH | `/work-packages/:lot` | commande | modifierLot | architecte, porteur |
| POST | `/work-packages/:lot/change-status` | commande | changerStatutLot | architecte, porteur |
| POST | `/write-batches` | commande | creerLot | architecte, porteur |
| POST | `/write-batches/:id/apply` | commande | appliquerLot | architecte, porteur |
| POST | `/write-batches/:id/refuse` | commande | refuserLot | architecte, porteur |
| POST | `/write-batches/:id/validate` | commande | validerLot | architecte, porteur |
