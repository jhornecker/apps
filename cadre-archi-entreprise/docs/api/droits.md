# Droits par route (généré du catalogue, ne pas modifier à la main)

| Méthode | Chemin | Nature | Action | Rôles |
| --- | --- | --- | --- | --- |
| GET | `/adherences` | lecture | lireAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/adherences/:a/:b/generate-arbitration-note` | commande | genererNoteArbitrage | architecte |
| POST | `/adherences/:a/:b/propose-qualification` | commande | proposerQualificationAdherence | architecte, porteur |
| POST | `/adherences/:a/:b/qualify` | commande | qualifierAdherence | architecte, porteur |
| GET | `/adherences/matrix` | lecture | lireMatriceAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/order` | lecture | lireOrdreConstruction | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/settings` | lecture | lireParametrageAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda` | lecture | lireAgenda | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda/deadlines` | lecture | lireEcheancesInstances | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications` | commande | creerApplication | architecte |
| PATCH | `/applications/:id` | commande | mettreAJourApplication | architecte |
| GET | `/applications/:id/adequacy/functional` | lecture | lireAdequationFonctionnelle | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequacy/functional/preview` | apercu | apercuAdequationFonctionnelle | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequacy/functional/rate` | commande | noterAdequationFonctionnelle | architecte |
| POST | `/applications/:id/adequacy/mark-reviewed` | commande | marquerAdequationRevue | architecte |
| GET | `/applications/:id/adequacy/summary` | lecture | lireSyntheseAdequation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/adequacy/technical` | lecture | lireAdequationTechnique | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequacy/technical/preview` | apercu | apercuAdequationTechnique | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequacy/technical/rate` | commande | noterAdequationTechnique | architecte |
| PATCH | `/applications/:id/criteria` | commande | renseignerCriteres | architecte |
| POST | `/applications/:id/dismiss-proposal` | commande | ecarterPropositionNotation | architecte |
| PATCH | `/applications/:id/graph` | commande | modifierGrapheApplication | architecte |
| POST | `/applications/:id/graph/validate` | commande | validerGrapheApplication | architecte |
| POST | `/applications/:id/mark-rating-reviewed` | commande | marquerNotationRevue | architecte |
| POST | `/applications/:id/rate` | commande | noterApplication | architecte |
| GET | `/applications/:id/rating` | lecture | lireNotationApplication | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/rating/preview` | lecture | apercuNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/rating/summary` | lecture | lireSyntheseNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/rating/tab` | lecture | lireOngletNotation | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/resolve-contradiction` | commande | trancherContradictionApplication | architecte |
| POST | `/applications/:id/schema/export` | lecture | exporterSchemaApplication | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/applications/:id/schemas/:niveau` | commande | enregistrerSchemaApplication | architecte |
| POST | `/applications/:id/schemas/:niveau/propose-layout` | commande | proposerMiseEnPageSchemaApplication | architecte |
| POST | `/applications/:id/schemas/:niveau/rebuild-from-file` | commande | reconstruireSchemaApplicationDepuisFichier | architecte |
| POST | `/applications/:id/select-proposals` | commande | retenirPropositionsNotation | architecte |
| POST | `/applications/:id/select-ratings` | commande | retenirNotes | architecte |
| GET | `/applications/:id/stack-matches` | lecture | lireCorrespondancesStack | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/technology-search` | lecture | rechercherTechnologiesApplication | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/verdicts/dismiss-proposal` | commande | ecarterVerdictProposeApplication | architecte |
| POST | `/applications/:id/verdicts/open-non-conformity` | commande | ouvrirNcDepuisVerdict | architecte |
| POST | `/applications/:id/verdicts/propose` | commande | proposerVerdictsApplication | architecte |
| POST | `/applications/:id/verdicts/select-proposals` | commande | retenirVerdictsProposesApplication | architecte |
| PATCH | `/budget/campaigns/:campagne` | commande | modifierCampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/cancel-opening` | commande | annulerOuvertureCampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/close` | commande | cloturerCampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/portfolios` | commande | ajouterPortefeuilleACampagne | architecte, decideur |
| POST | `/budget/campaigns/:campagne/reopen` | commande | rouvrirCampagne | architecte, decideur |
| GET | `/budget/campaigns/:id/closure` | lecture | previsualiserCloture | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campaigns/:id/cost-value` | lecture | lireCoutValeurCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campaigns/:id/grid` | lecture | lireGrilleCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campaigns/:id/summary` | lecture | lireSyntheseCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/consumption-follow-up` | lecture | lireSuiviConsomme | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years` | lecture | listerExercices | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/fiscal-years` | commande | creerExercice | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/apply-smoothing` | commande | appliquerLissageCampagne | architecte |
| POST | `/budget/fiscal-years/:exercice/arbitrate` | commande | arbitrerInitiatives | architecte, porteur |
| POST | `/budget/fiscal-years/:exercice/campaigns` | commande | ouvrirCampagne | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/close` | commande | cloturerExercice | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/open-next` | commande | ouvrirExerciceSuivant | architecte |
| POST | `/budget/fiscal-years/:exercice/propose-smoothing` | commande | proposerLissageCampagne | architecte |
| POST | `/budget/fiscal-years/:exercice/resume-committed` | commande | reprendreEngagees | architecte, decideur |
| POST | `/budget/fiscal-years/:exercice/snapshots` | commande | prendreSnapshot | architecte, decideur, porteur |
| GET | `/budget/fiscal-years/:id` | lecture | lireExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/amounts` | lecture | listerMontantsExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/arbitrations` | lecture | listerArbitragesBudgetaires | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/budget-roadmap` | lecture | lireRoadmapBudget | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/campaign-summaries` | lecture | listerSynthesesCampagnes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/campaigns` | lecture | listerCampagnes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/capacity-roadmap` | lecture | lireRoadmapCapacitaire | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/committed-carryover` | lecture | listerRepriseEngagees | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/fiscal-years/:id/cross-functions/:code` | commande | definirFonctionTransverse | architecte, decideur |
| GET | `/budget/fiscal-years/:id/history` | lecture | listerHistoriqueExercice | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/fiscal-years/:id/inherit-daily-rates` | commande | heriterTjmExercice | architecte |
| GET | `/budget/fiscal-years/:id/opening-preview` | lecture | previsualiserOuvertureCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/fiscal-years/:id/parameters` | commande | definirParametresExercice | architecte, decideur |
| PATCH | `/budget/fiscal-years/:id/portfolios/:portefeuille` | commande | definirParametresPortefeuilleExercice | architecte, decideur |
| GET | `/budget/fiscal-years/:id/roadmap` | lecture | lireRoadmapCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/rollover` | lecture | previsualiserPassageExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/snapshots` | lecture | listerSnapshots | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/fiscal-years/:id/summary` | lecture | lireSyntheseExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/amounts` | lecture | lireMontantsInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/initiatives/:id/arbitration-note` | commande | definirAnnotationArbitrage | architecte, decideur, porteur |
| GET | `/budget/initiatives/:id/arbitration-preview` | lecture | previsualiserArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/arbitration-sheet` | lecture | lireFicheArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/budget-requests` | lecture | lireDemandesInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/budget-requests/preview` | lecture | apercuDemande | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/initiatives/:id/cross-cutting` | commande | definirTransversesInitiative | architecte, porteur |
| PATCH | `/budget/initiatives/:id/cross-functional-load` | commande | definirChargeTransverse | architecte, porteur |
| PATCH | `/budget/initiatives/:id/estimate` | commande | chiffrerInitiative | architecte, porteur |
| GET | `/budget/initiatives/:id/landing` | lecture | lireAtterrissageInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/initiatives/:id/modulate-quarters` | commande | modulerTrimestres | architecte, decideur, porteur |
| POST | `/budget/initiatives/:id/overrun` | commande | declarerDepassement | architecte, porteur |
| GET | `/budget/initiatives/:id/planning-budget` | lecture | lirePlanningBudgetInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/initiatives/:id/record-actuals` | commande | releverConsomme | architecte, decideur, porteur |
| POST | `/budget/initiatives/:id/record-adjustment` | commande | acterAjustement | architecte, decideur |
| GET | `/budget/initiatives/:id/remaining-work` | lecture | previsualiserResteAFaire | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/initiatives/:id/remove-from-campaign` | commande | retirerDeCampagne | architecte, decideur |
| POST | `/budget/initiatives/:id/request-budget` | commande | demanderBudget | architecte, decideur, porteur |
| POST | `/budget/initiatives/:id/request-extension` | commande | demanderRallonge | architecte, decideur, porteur |
| POST | `/budget/initiatives/:id/revise-remaining-work` | commande | reviserResteAFaire | architecte, decideur, porteur |
| PATCH | `/budget/initiatives/:id/run` | commande | definirRunInitiative | architecte, porteur |
| POST | `/budget/initiatives/:id/select` | commande | retenirInitiative | architecte, decideur |
| POST | `/budget/initiatives/:id/select-in-campaign` | commande | retenirDansCampagne | architecte, decideur |
| PATCH | `/budget/initiatives/:id/spreading` | commande | definirEtalement | architecte, decideur |
| PATCH | `/budget/initiatives/:id/start` | commande | definirDemarrage | architecte, porteur |
| PATCH | `/budget/initiatives/:id/status` | commande | definirStatutBudget | architecte, decideur |
| PATCH | `/budget/initiatives/:id/sub-envelopes` | commande | definirSousEnveloppes | architecte, porteur |
| GET | `/budget/initiatives/:id/totals` | lecture | lireTotauxInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/snapshots/:id/comparison` | lecture | comparerSnapshot | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/snapshots/:id/record` | lecture | previsualiserActe | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/snapshots/:id/record` | commande | acterSnapshot | architecte, decideur, porteur |
| POST | `/capabilities` | commande | creerCapacite | architecte |
| DELETE | `/capabilities/:id` | commande | supprimerCapacite | architecte |
| POST | `/capabilities/:id/attach` | commande | rattacherCapacite | architecte |
| GET | `/capability-map` | lecture | carteCapacites | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/case-law/:id` | lecture | lireJurisprudence | architecte, decideur, porteur, lecteur, responsable_production |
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
| GET | `/chat/conversations/:id/proposals/:proposition/arbitrage.xlsx` | lecture | telechargerArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations/:id/proposals/:proposition/lines` | lecture | lireLignesMasse | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/chat/messages` | commande | envoyerMessage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/state` | lecture | lireEtatChat | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/commandes/analyserJeuDonnees` | commande | analyserJeuDonnees | architecte |
| POST | `/commandes/appliquerImportNotation` | commande | appliquerImportNotation | architecte |
| POST | `/commandes/chargerJeuDonnees` | commande | chargerJeuDonnees | architecte |
| POST | `/commandes/deposerDocumentGouvernance` | commande | deposerDocumentGouvernance | architecte, porteur |
| POST | `/commandes/deposerDossierPresente` | commande | deposerDossierPresente | architecte, porteur |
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
| POST | `/commandes/proposerDepuisTranscription` | commande | proposerDepuisTranscription | architecte |
| POST | `/commandes/proposerQualification` | commande | proposerQualification | architecte, porteur |
| POST | `/commandes/qualifierDepuisEdb` | commande | qualifierDepuisEdb | architecte, porteur |
| GET | `/daily-rates` | lecture | lireTjm | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/daily-rates` | commande | definirTjmGlobal | architecte |
| GET | `/daily-rates/valuation` | lecture | valoriserCharge | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/decisions/:decision/propose-scenarios` | commande | proposerScenariosDossier | architecte, porteur |
| POST | `/decisions/:decision/reschedule` | commande | replanifierPoint | architecte |
| POST | `/decisions/:decision/withdraw-request` | commande | retirerDemande | architecte, decideur, porteur |
| GET | `/decisions/:id/alerts` | lecture | lireAlertesDecision | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/decisions/:id/assistant/propose-follow-ups` | commande | proposerSuitesDecision | architecte, decideur |
| POST | `/decisions/:id/assistant/propose-options` | commande | proposerOptionsDecision | architecte, decideur |
| POST | `/decisions/:id/assistant/read-action` | commande | lireActionDecision | architecte, decideur |
| POST | `/decisions/:id/assistant/understand-option` | commande | comprendreOptionDecision | architecte, decideur |
| GET | `/decisions/:id/geste` | lecture | lireGesteDecision | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/decisions/:id/presented-file` | lecture | telechargerDossierPresente | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/decisions/:id/render` | commande | rendreDecision | architecte, decideur |
| POST | `/decisions/adr/:id/decide` | commande | deciderAdr | decideur |
| POST | `/decisions/adr/:id/export-slide` | lecture | exporterSlideDecision | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/decisions/adr/:id/generate-review-pack` | commande | genererPackRevue | architecte |
| POST | `/decisions/adr/:id/generate-slide` | commande | genererSlideDecision | architecte |
| POST | `/decisions/adr/:id/register-for-review` | commande | inscrireAdrARevue | architecte |
| POST | `/decisions/adr/:id/replace` | commande | remplacerAdr | architecte |
| POST | `/decisions/adr/:id/submit` | commande | soumettreDecision | architecte, porteur |
| POST | `/decisions/adr/:id/unregister` | commande | desinscrireAdr | architecte |
| POST | `/decisions/adr/draft` | commande | redigerBrouillonDecision | architecte |
| POST | `/decisions/adr/propose-arbitration` | commande | proposerArbitrage | architecte |
| PATCH | `/decisions/committee/:decision/attach-review` | commande | rattacherDecisionRevue | architecte, porteur |
| PATCH | `/decisions/committee/:decision/criteria` | commande | definirCriteresDecision | architecte |
| PATCH | `/decisions/committee/:decision/document` | commande | definirDocumentDecision | architecte, porteur |
| PATCH | `/decisions/committee/:decision/options` | commande | definirOptionsDecision | architecte, porteur |
| POST | `/decisions/committee/:decision/render` | commande | rendreDecisionRevue | architecte, decideur |
| POST | `/decisions/committee/:decision/reopen` | commande | rouvrirPorte | architecte, decideur |
| POST | `/decisions/committee/:decision/reopen-decision` | commande | rouvrirDecision | architecte, decideur |
| GET | `/decisions/committee/:decision/review` | lecture | lireDecisionRevue | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/dependencies/unmet` | lecture | lireDependancesNonTenues | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/exports/list` | lecture | exporterListe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/extensions` | lecture | lireExtensions | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/flash` | lecture | flash | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/flash-profile` | lecture | flashProfil | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/flash-profile/visit` | commande | noterVisite | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/gaps` | commande | creerGap | architecte |
| GET | `/gaps-matrix` | lecture | matriceGaps | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/ideas` | lecture | listerIdees | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:a/similar/:b/link` | commande | lierIdees | architecte, decideur, porteur |
| POST | `/ideas/:a/similar/:b/mark-distinct` | commande | separerIdees | architecte, decideur, porteur |
| POST | `/ideas/:gardee/merge` | commande | fusionnerIdees | architecte, decideur, porteur |
| GET | `/ideas/:id` | lecture | lireIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/comment` | commande | commenterIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/delete` | commande | supprimerIdee | architecte |
| POST | `/ideas/:id/dismiss` | commande | ecarterIdee | architecte, decideur, porteur |
| GET | `/ideas/:id/documents` | lecture | lireDocumentIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/incorporate` | commande | incorporerIdee | architecte, decideur, porteur |
| POST | `/ideas/:id/pass` | commande | passerIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/restore` | commande | restaurerIdee | architecte |
| POST | `/ideas/:id/return-to-study` | commande | remettreALEtude | architecte, decideur, porteur |
| GET | `/ideas/:id/similar` | lecture | rapprochementIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/support` | commande | soutenirIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/ideas/:id/unmerge` | commande | annulerFusionIdee | architecte, decideur, porteur |
| POST | `/ideas/archive` | commande | archiverIdees | architecte |
| GET | `/ideas/matcher` | lecture | piocherIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/ideas/my-matches` | lecture | mesMatchs | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/ideas/settings` | commande | modifierParametrageIdees | architecte |
| GET | `/ideas/similar` | lecture | ideesProchesDuTexte | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/ideas/stakes` | lecture | enjeuxPourIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/import/work-packages` | lecture | listerLotsImport | architecte |
| GET | `/import/work-packages/:lot` | lecture | lireLotImport | architecte |
| POST | `/imports/:lot/objects/:cle/arbitrate-by-adr` | commande | arbitrerObjetImporteParAdr | architecte |
| POST | `/imports/:lot/objects/:cle/correct` | commande | corrigerObjetImporte | architecte |
| POST | `/imports/:lot/objects/:cle/merge` | commande | fusionnerObjetImporte | architecte |
| POST | `/imports/:lot/objects/:cle/reject` | commande | rejeterObjetImporte | architecte |
| POST | `/imports/:lot/objects/:cle/validate` | commande | validerObjetImporte | architecte |
| POST | `/imports/:lot/validate-objects` | commande | validerObjetsImportes | architecte |
| POST | `/index/rebuild` | commande | reindexer | architecte |
| POST | `/initiatives` | commande | creerInitiative | architecte, porteur |
| POST | `/initiatives/:a/similar/:b/link` | commande | lierInitiatives | architecte, decideur |
| POST | `/initiatives/:a/similar/:b/mark-distinct` | commande | separerInitiatives | architecte, decideur |
| POST | `/initiatives/:gardee/merge` | commande | fusionnerInitiatives | architecte, decideur |
| POST | `/initiatives/:id/answer-qualification` | commande | repondreQualification | architecte, porteur |
| POST | `/initiatives/:id/attach-portfolio` | commande | rattacherInitiative | architecte, porteur |
| GET | `/initiatives/:id/calendar/preview` | lecture | apercuCalendrier | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/initiatives/:id/calendrier` | commande | definirCalendrier | architecte, porteur |
| POST | `/initiatives/:id/change-stage` | commande | changerEtapeInitiative | architecte |
| POST | `/initiatives/:id/classify` | commande | classerInitiative | architecte |
| POST | `/initiatives/:id/fill-in-value` | commande | renseignerValeur | architecte, porteur |
| GET | `/initiatives/:id/gate-preparation` | lecture | lirePreparationPorte | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/initiatives/:id/link` | commande | lierInitiative | architecte |
| POST | `/initiatives/:id/mark-delivered` | commande | marquerInitiativeLivree | architecte |
| GET | `/initiatives/:id/next-step` | lecture | lireProchaineEtape | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/initiatives/:id/opportunity` | commande | completerOpportunite | architecte, porteur |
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
| PATCH | `/initiatives/:id/scoping-note` | commande | redigerNoteCadrage | architecte, porteur |
| POST | `/initiatives/:id/scoping-note/propose` | commande | proposerNoteCadrage | architecte, porteur |
| POST | `/initiatives/:id/unmerge` | commande | annulerFusionInitiative | architecte, decideur |
| POST | `/initiatives/:id/validate-complexity` | commande | validerComplexite | architecte, porteur |
| PATCH | `/initiatives/:id/value` | commande | noterValeur | architecte, porteur |
| PUT | `/initiatives/:id/work-packages` | commande | enregistrerLots | architecte, porteur |
| POST | `/initiatives/:id/work-packages/load-preview` | apercu | previsualiserChargeEquipes | architecte, porteur |
| PATCH | `/initiatives/:id/wsjf` | commande | noterWsjf | architecte, porteur |
| POST | `/initiatives/:initiative/abandon` | commande | abandonnerInitiative | architecte |
| POST | `/initiatives/:initiative/assign-team` | commande | affecterEquipeInitiative | architecte, porteur |
| POST | `/initiatives/:initiative/generate-adr-draft` | commande | genererBrouillonAdr | architecte |
| POST | `/initiatives/:initiative/generate-file` | commande | genererDossier | architecte |
| POST | `/initiatives/:initiative/governance-documents` | commande | definirDocumentGouvernance | architecte, porteur |
| POST | `/initiatives/:initiative/propose-comparable-decisions` | commande | proposerDecisionsComparables | architecte |
| POST | `/initiatives/:initiative/reactivate` | commande | reactiverInitiative | architecte |
| GET | `/initiatives/:initiative/schemas/:niveau` | lecture | lireSchema | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/initiatives/:initiative/schemas/:niveau` | commande | enregistrerSchema | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/generate` | commande | genererSchema | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/propose-layout` | commande | proposerMiseEnPageSchema | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/rebuild-from-file` | commande | reconstruireSchemaDepuisFichier | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/regenerate` | commande | regenererSchema | architecte |
| DELETE | `/initiatives/:initiative/schemas/:niveau/target` | commande | retirerCibleSchema | architecte |
| POST | `/initiatives/:initiative/work-packages` | commande | ajouterLot | architecte, porteur |
| POST | `/initiatives/:source/dependencies` | commande | declarerDependance | architecte, porteur |
| DELETE | `/initiatives/:source/dependencies/:cible` | commande | retirerDependance | architecte, porteur |
| POST | `/initiatives/creation-preview` | apercu | previsualiserCreation | architecte, porteur |
| GET | `/initiatives/duplicates` | lecture | doublonsInitiatives | architecte, decideur |
| GET | `/instances/:id/budget-requests` | lecture | lireDemandesSeance | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/instances/:id/budget-requests/to-register` | lecture | lireDemandesAInscrire | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/instances/:id/seance` | lecture | lireSeanceGeste | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/instances/:revue/invitation` | lecture | lireInvitationRevue | architecte |
| GET | `/instances/:revue/proposals` | lecture | lirePropositionsRevue | architecte, decideur |
| GET | `/instances/:revue/transcription` | lecture | lireTranscriptionRevue | architecte, decideur |
| GET | `/instances/:seance/production-releases` | lecture | lireComiteMep | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/license` | lecture | lireLicence | architecte |
| GET | `/master-data` | lecture | listerDonneesMaitres | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/master-data` | commande | creerDonneeMaitre | architecte |
| GET | `/master-data/:id` | lecture | lireDonneeMaitre | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/master-data/:id` | commande | modifierDonneeMaitre | architecte |
| PATCH | `/master-data/:id/circulation` | commande | enregistrerCirculation | architecte |
| POST | `/master-data/:id/circulation/import` | commande | reconstruireCirculationDepuisFichier | architecte |
| POST | `/master-data/:id/circulation/propose-layout` | commande | proposerMiseEnPageCirculation | architecte |
| DELETE | `/master-data/:id/circulation/target` | commande | retirerCibleCirculation | architecte |
| POST | `/master-data/:id/restore` | commande | restaurerDonneeMaitre | architecte |
| POST | `/master-data/:id/retire` | commande | retirerDonneeMaitre | architecte |
| PATCH | `/master-data/:id/structure` | commande | enregistrerStructure | architecte |
| GET | `/me` | lecture | — | — |
| POST | `/non-conformities` | commande | ouvrirNc | architecte |
| POST | `/non-conformities/:nc/accept-by-adr` | commande | accepterNcParAdr | decideur |
| POST | `/non-conformities/:nc/attach-to-gap` | commande | rattacherNcAGap | architecte |
| POST | `/non-conformities/:nc/lift` | commande | leverNc | architecte |
| POST | `/non-conformities/:nc/lift-committee` | commande | leverNcComite | architecte, responsable_production |
| POST | `/non-conformities/:nc/requalify` | commande | requalifierNc | architecte, responsable_production |
| POST | `/non-conformities/open-committee` | commande | ouvrirNcComite | architecte, responsable_production |
| PATCH | `/notifications/configuration` | commande | configurerNotifications | architecte |
| GET | `/notifications/preferences` | lecture | lirePreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/notifications/preferences` | commande | definirPreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/notifications/send-alerts` | commande | envoyerAlertes | architecte |
| GET | `/notifications/settings` | lecture | lireReglagesNotifications | architecte |
| GET | `/objects` | lecture | listerObjets | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id` | lecture | lireFiche | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/objects/:id` | commande | modifierObjet | architecte, porteur |
| GET | `/objects/:id/alerts` | lecture | alertesInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/objects/:id/change-status` | commande | changerStatut | architecte |
| POST | `/objects/:id/comments` | commande | ajouterCommentaire | architecte, decideur, porteur |
| GET | `/objects/:id/decision/actions` | lecture | lireGestesDecision | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id/dependencies` | lecture | lireDependancesInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id/documents` | lecture | telechargerPieceJointe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id/history` | lecture | lireHistoriqueObjet | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id/validation` | lecture | lireValidation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id/value/preview` | lecture | apercuValeur | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id/versions` | lecture | listerVersions | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:id/work-packages` | lecture | lireLotsInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objects/:initiative/production-releases` | lecture | lireMisesEnProduction | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/observability/health` | lecture | lireSante | architecte |
| GET | `/pending-decisions` | lecture | decisionsEnAttente | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/people/search` | lecture | rechercherPersonnes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/portfolios` | lecture | lirePortefeuilles | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/portfolios` | commande | creerPortefeuille | architecte |
| PATCH | `/portfolios/:code` | commande | modifierPortefeuille | architecte |
| PATCH | `/portfolios/:code/daily-rates` | commande | definirTjmPortefeuille | architecte |
| GET | `/portfolios/:code/summary` | lecture | lireSynthesePortefeuilles | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/portfolios/summaries` | lecture | lireSynthesePortefeuilles | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/rating/estate` | lecture | lireNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/rating/export` | lecture | exporterNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/rating/request-proposals` | commande | demanderPropositionsNotation | architecte |
| PATCH | `/rating/thresholds` | commande | modifierSeuilsNotation | architecte |
| GET | `/rating/time-map` | lecture | lireCarteTime | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/reference-data/export` | lecture | exporterReferentiel | architecte |
| GET | `/references` | lecture | chercherReferences | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/releases` | commande | ajouterRelease | architecte, porteur |
| DELETE | `/releases/:release` | commande | retirerRelease | architecte, porteur |
| PATCH | `/releases/:release` | commande | modifierRelease | architecte, porteur |
| POST | `/releases/:release/cancel-registration` | commande | retirerInscription | architecte, responsable_production |
| POST | `/releases/:release/checklist/entries` | commande | ajouterEntreePassage | architecte, porteur, responsable_production |
| POST | `/releases/:release/checklist/entries/remove` | commande | retirerEntreePassage | architecte, porteur, responsable_production |
| POST | `/releases/:release/checklist/mark` | commande | marquerPointPassage | architecte, porteur, responsable_production |
| POST | `/releases/:release/decide` | commande | deciderRelease | architecte, responsable_production |
| POST | `/releases/:release/register` | commande | inscrireRelease | architecte, responsable_production |
| POST | `/reviews` | commande | planifierRevue | architecte |
| POST | `/reviews/:revue/apply-issues` | commande | appliquerIssuesRetenues | decideur |
| POST | `/reviews/:revue/close` | commande | cloreRevue | architecte |
| POST | `/reviews/:revue/draft-minutes` | commande | redigerCompteRendu | architecte |
| POST | `/reviews/:revue/points/:decision` | commande | reglerPointSeance | architecte |
| POST | `/reviews/:revue/postpone-point` | commande | reporterPoint | architecte |
| POST | `/reviews/:revue/propose-agenda` | commande | proposerOrdreDuJour | architecte |
| POST | `/reviews/:revue/propose-issues` | commande | proposerIssuesDepuisTranscription | architecte |
| POST | `/reviews/:revue/register-decision` | commande | inscrireDecision | architecte |
| POST | `/reviews/:revue/retain-minutes` | commande | retenirCompteRendu | architecte |
| POST | `/reviews/:revue/start` | commande | demarrerSeance | architecte |
| POST | `/reviews/:revue/unregister-decision` | commande | desinscrireDecision | architecte |
| POST | `/reviews/:revue/validate-agenda` | commande | validerOrdreDuJour | architecte |
| POST | `/reviews/:revue/validate-proposals` | commande | validerPropositionsRevue | architecte |
| POST | `/roadmap/export` | lecture | exporterRoadmap | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/roadmap/views` | lecture | lireRoadmapVues | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/rules` | commande | creerRegle | architecte |
| PATCH | `/rules/:id` | commande | modifierRegle | architecte |
| GET | `/sante` | lecture | — | — |
| GET | `/schemas/:initiative/:niveau` | lecture | lireSchema | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/search` | lecture | rechercher | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/served-stakes` | lecture | enjeuxServis | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/settings/directions` | lecture | lireDirections | architecte, decideur, porteur, lecteur, responsable_production |
| PUT | `/settings/directions` | commande | definirDirections | architecte |
| GET | `/settings/ideas` | lecture | lireParametrageIdees | architecte |
| GET | `/settings/people` | lecture | listerPersonnes | architecte |
| POST | `/settings/people` | commande | inviterPersonne | architecte |
| DELETE | `/settings/people/:id` | commande | retirerAccesPersonne | architecte |
| PATCH | `/settings/people/:id` | commande | changerRolePersonne | architecte |
| GET | `/settings/people/access` | lecture | — | — |
| GET | `/settings/planning` | lecture | lirePlanning | architecte, decideur, porteur, lecteur, responsable_production |
| PUT | `/settings/planning` | commande | definirPlanning | architecte |
| GET | `/settings/production-checklist` | lecture | lireChecklistMep | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/settings/production-checklist` | commande | modifierChecklistMep | architecte, responsable_production |
| POST | `/settings/production-checklist/reset` | commande | reinitialiserChecklistMep | architecte, responsable_production |
| GET | `/settings/rating` | lecture | lireSeuilsNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/settings/rating/preview` | lecture | apercuSeuilsNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/settings/rating/screen` | lecture | lireEcranSeuils | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/settings/scopes` | lecture | lirePerimetres | architecte |
| PUT | `/settings/scopes/:utilisateur` | commande | definirPerimetre | architecte |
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
| PATCH | `/stakes/:enjeu/key-results/:resultat` | commande | modifierResultatCle | architecte |
| POST | `/stakes/:enjeu/key-results/:resultat/deprecate` | commande | deprecierResultatCle | architecte |
| POST | `/stakes/:enjeu/key-results/:resultat/restore` | commande | retablirResultatCle | architecte |
| POST | `/stakes/:id/delete` | commande | supprimerEnjeu | architecte |
| POST | `/stakes/:id/deprecate` | commande | deprecierEnjeu | architecte |
| GET | `/stakes/:id/deprecation/preview` | lecture | apercuDepreciationEnjeu | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/stakes/:id/restore` | commande | retablirEnjeu | architecte |
| GET | `/stakes/tree` | lecture | lireArbreEnjeux | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/tags/estate` | lecture | parcTags | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/tags/transform` | commande | transformerTags | architecte |
| GET | `/teams` | lecture | lireEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/teams` | commande | creerEquipe | architecte |
| PATCH | `/teams/:code` | commande | modifierEquipe | architecte |
| PATCH | `/teams/:code/daily-rates` | commande | definirTjmEquipe | architecte |
| POST | `/teams/:equipe/attach` | commande | rattacherEquipe | architecte |
| GET | `/teams/cost-preview` | lecture | apercuCoutEquipe | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/teams/gap` | lecture | lireEcartEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/teams/gap/preview` | lecture | apercuEcartEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies` | lecture | lireCatalogueTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/technologies` | commande | creerTechnologie | architecte |
| GET | `/technologies/:id` | lecture | lireTechnologie | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/technologies/:id` | commande | modifierTechnologie | architecte |
| POST | `/technologies/:id/attach` | commande | rattacherTechnologie | architecte |
| POST | `/technologies/:id/reviewed` | commande | marquerRelue | architecte |
| GET | `/technologies/:id/source-cycles` | lecture | lireCyclesSource | architecte |
| POST | `/technologies/:id/versions` | commande | enregistrerVersion | architecte |
| DELETE | `/technologies/:id/versions/:cycle` | commande | retirerVersion | architecte |
| PATCH | `/technologies/:id/versions/:cycle` | commande | positionnerVersion | architecte |
| POST | `/technologies/:id/versions/:cycle/keep-correction` | commande | garderCorrection | architecte |
| GET | `/technologies/products` | lecture | rechercherProduitsEndoflife | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/screen` | lecture | lireEcranTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/synchronization` | lecture | lireSynchronisationTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/technologies/synchronize` | commande | synchroniserTechnologies | architecte |
| GET | `/templates/:gabarit` | lecture | obtenirGabarit | architecte |
| GET | `/time-matrix` | lecture | matriceTime | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/transcriptions/providers` | lecture | lireFournisseursTranscription | architecte |
| GET | `/work-packages` | lecture | listerLots | architecte, decideur, porteur, lecteur, responsable_production |
| DELETE | `/work-packages/:lot` | commande | supprimerLot | architecte, porteur |
| PATCH | `/work-packages/:lot` | commande | modifierLot | architecte, porteur |
| POST | `/work-packages/:lot/change-status` | commande | changerStatutLot | architecte, porteur |
| GET | `/write-batches` | lecture | listerLotsEcriture | architecte, porteur |
| POST | `/write-batches` | commande | creerLot | architecte, porteur |
| GET | `/write-batches/:id` | lecture | lireLot | architecte, porteur |
| POST | `/write-batches/:id/apply` | commande | appliquerLot | architecte, porteur |
| POST | `/write-batches/:id/refuse` | commande | refuserLot | architecte, porteur |
| POST | `/write-batches/:id/validate` | commande | validerLot | architecte, porteur |
