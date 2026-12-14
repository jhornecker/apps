# Droits par route (généré du catalogue, ne pas modifier à la main)

| Méthode | Chemin | Nature | Action | Rôles |
| --- | --- | --- | --- | --- |
| GET | `/adherences` | lecture | lireAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/adherences/:a/:b/generer-note-arbitrage` | commande | genererNoteArbitrage | architecte |
| POST | `/adherences/:a/:b/proposer-qualification` | commande | proposerQualificationAdherence | architecte, porteur |
| POST | `/adherences/:a/:b/qualifier` | commande | qualifierAdherence | architecte, porteur |
| GET | `/adherences/matrice` | lecture | lireMatriceAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/ordre` | lecture | lireOrdreConstruction | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/adherences/parametrage` | lecture | lireParametrageAdherences | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda` | lecture | lireAgenda | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/agenda/echeances` | lecture | lireEcheancesInstances | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications` | commande | creerApplication | architecte |
| PATCH | `/applications/:id` | commande | mettreAJourApplication | architecte |
| GET | `/applications/:id/adequation/fonctionnelle` | lecture | lireAdequationFonctionnelle | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequation/fonctionnelle/apercu` | apercu | apercuAdequationFonctionnelle | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequation/fonctionnelle/noter` | commande | noterAdequationFonctionnelle | architecte |
| GET | `/applications/:id/adequation/synthese` | lecture | lireSyntheseAdequation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/adequation/technique` | lecture | lireAdequationTechnique | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequation/technique/apercu` | apercu | apercuAdequationTechnique | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/adequation/technique/noter` | commande | noterAdequationTechnique | architecte |
| GET | `/applications/:id/correspondances-stack` | lecture | lireCorrespondancesStack | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/applications/:id/criteres` | commande | renseignerCriteres | architecte |
| POST | `/applications/:id/ecarter-proposition` | commande | ecarterPropositionNotation | architecte |
| PATCH | `/applications/:id/graphe` | commande | modifierGrapheApplication | architecte |
| POST | `/applications/:id/graphe/valider` | commande | validerGrapheApplication | architecte |
| POST | `/applications/:id/marquer-notation-revue` | commande | marquerNotationRevue | architecte |
| GET | `/applications/:id/notation` | lecture | lireNotationApplication | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/apercu` | lecture | apercuNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/onglet` | lecture | lireOngletNotation | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/applications/:id/notation/synthese` | lecture | lireSyntheseNotation | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/noter` | commande | noterApplication | architecte |
| POST | `/applications/:id/retenir-notes` | commande | retenirNotes | architecte |
| POST | `/applications/:id/retenir-propositions` | commande | retenirPropositionsNotation | architecte |
| POST | `/applications/:id/schema/exporter` | lecture | exporterSchemaApplication | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/applications/:id/trancher-contradiction` | commande | trancherContradictionApplication | architecte |
| POST | `/applications/:id/verdicts/ecarter-proposition` | commande | ecarterVerdictProposeApplication | architecte |
| POST | `/applications/:id/verdicts/ouvrir-nc` | commande | ouvrirNcDepuisVerdict | architecte |
| POST | `/applications/:id/verdicts/proposer` | commande | proposerVerdictsApplication | architecte |
| POST | `/applications/:id/verdicts/retenir-propositions` | commande | retenirVerdictsProposesApplication | architecte |
| PATCH | `/budget/campagnes/:campagne` | commande | modifierCampagne | architecte, decideur |
| POST | `/budget/campagnes/:campagne/annuler-ouverture` | commande | annulerOuvertureCampagne | architecte, decideur |
| POST | `/budget/campagnes/:campagne/cloturer` | commande | cloturerCampagne | architecte, decideur |
| POST | `/budget/campagnes/:campagne/portefeuilles` | commande | ajouterPortefeuilleACampagne | architecte, decideur |
| POST | `/budget/campagnes/:campagne/rouvrir` | commande | rouvrirCampagne | architecte, decideur |
| GET | `/budget/campagnes/:id/cloture` | lecture | previsualiserCloture | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/cout-valeur` | lecture | lireCoutValeurCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/grille` | lecture | lireGrilleCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/campagnes/:id/synthese` | lecture | lireSyntheseCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices` | lecture | listerExercices | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/exercices` | commande | creerExercice | architecte, decideur |
| POST | `/budget/exercices/:exercice/appliquer-lissage` | commande | appliquerLissageCampagne | architecte |
| POST | `/budget/exercices/:exercice/arbitrer` | commande | arbitrerInitiatives | architecte, porteur |
| POST | `/budget/exercices/:exercice/campagnes` | commande | ouvrirCampagne | architecte, decideur |
| POST | `/budget/exercices/:exercice/cloturer` | commande | cloturerExercice | architecte, decideur |
| POST | `/budget/exercices/:exercice/ouvrir-suivant` | commande | ouvrirExerciceSuivant | architecte |
| POST | `/budget/exercices/:exercice/proposer-lissage` | commande | proposerLissageCampagne | architecte |
| POST | `/budget/exercices/:exercice/reprendre-engagees` | commande | reprendreEngagees | architecte, decideur |
| POST | `/budget/exercices/:exercice/snapshots` | commande | prendreSnapshot | architecte, decideur, porteur |
| GET | `/budget/exercices/:id` | lecture | lireExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/apercu-ouverture` | lecture | previsualiserOuvertureCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/arbitrages` | lecture | listerArbitragesBudgetaires | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/campagnes` | lecture | listerCampagnes | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/exercices/:id/fonctions-transverses/:code` | commande | definirFonctionTransverse | architecte, decideur |
| GET | `/budget/exercices/:id/historique` | lecture | listerHistoriqueExercice | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/montants` | lecture | listerMontantsExercice | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/exercices/:id/parametres` | commande | definirParametresExercice | architecte, decideur |
| GET | `/budget/exercices/:id/passage` | lecture | previsualiserPassageExercice | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/exercices/:id/portefeuilles/:portefeuille` | commande | definirParametresPortefeuilleExercice | architecte, decideur |
| GET | `/budget/exercices/:id/reprise-engagees` | lecture | listerRepriseEngagees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/roadmap` | lecture | lireRoadmapCampagne | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/roadmap-budget` | lecture | lireRoadmapBudget | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/roadmap-capacitaire` | lecture | lireRoadmapCapacitaire | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/snapshots` | lecture | listerSnapshots | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/exercices/:id/syntheses-campagnes` | lecture | listerSynthesesCampagnes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/initiatives/:id/acter-ajustement` | commande | acterAjustement | architecte, decideur |
| PATCH | `/budget/initiatives/:id/annotation-arbitrage` | commande | definirAnnotationArbitrage | architecte, decideur, porteur |
| GET | `/budget/initiatives/:id/apercu-arbitrage` | lecture | previsualiserArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/budget/initiatives/:id/demarrage` | commande | definirDemarrage | architecte, porteur |
| PATCH | `/budget/initiatives/:id/etalement` | commande | definirEtalement | architecte, decideur |
| GET | `/budget/initiatives/:id/fiche-arbitrage` | lecture | lireFicheArbitrage | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/montants` | lecture | lireMontantsInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/budget/initiatives/:id/reste-a-faire` | lecture | previsualiserResteAFaire | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/initiatives/:id/retenir` | commande | retenirInitiative | architecte, decideur |
| POST | `/budget/initiatives/:id/retenir-dans-campagne` | commande | retenirDansCampagne | architecte, decideur |
| POST | `/budget/initiatives/:id/retirer-de-campagne` | commande | retirerDeCampagne | architecte, decideur |
| POST | `/budget/initiatives/:id/reviser-reste-a-faire` | commande | reviserResteAFaire | architecte, decideur, porteur |
| PATCH | `/budget/initiatives/:id/run` | commande | definirRunInitiative | architecte, porteur |
| PATCH | `/budget/initiatives/:id/sous-enveloppes` | commande | definirSousEnveloppes | architecte, porteur |
| PATCH | `/budget/initiatives/:id/statut` | commande | definirStatutBudget | architecte, decideur |
| PATCH | `/budget/initiatives/:id/transverses` | commande | definirTransversesInitiative | architecte, porteur |
| GET | `/budget/snapshots/:id/acte` | lecture | previsualiserActe | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/budget/snapshots/:id/acter` | commande | acterSnapshot | architecte, decideur, porteur |
| GET | `/budget/snapshots/:id/comparaison` | lecture | comparerSnapshot | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/capacites` | commande | creerCapacite | architecte |
| DELETE | `/capacites/:id` | commande | supprimerCapacite | architecte |
| POST | `/capacites/:id/rattacher` | commande | rattacherCapacite | architecte |
| GET | `/carte-capacites` | lecture | carteCapacites | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/catalogue/types/:type` | lecture | decrireTypeSaisie | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/chat/conversations` | lecture | listerConversations | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/chat/conversations` | commande | creerConversation | architecte, decideur, porteur, lecteur, responsable_production |
| DELETE | `/chat/conversations/:conversation/fichiers/:fichier` | commande | retirerFichierChat | architecte, decideur, porteur |
| PATCH | `/chat/conversations/:conversation/propositions/:proposition` | commande | modifierProposition | architecte, porteur |
| POST | `/chat/conversations/:conversation/propositions/:proposition/annuler` | commande | annulerProposition | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/chat/conversations/:conversation/propositions/:proposition/arreter` | commande | arreterMasse | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/propositions/:proposition/confirmer` | commande | confirmerProposition | architecte, porteur |
| POST | `/chat/conversations/:conversation/propositions/:proposition/confirmer-commande` | commande | confirmerCommande | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/propositions/:proposition/confirmer-masse` | commande | confirmerMasse | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/propositions/:proposition/confirmer-modification` | commande | confirmerModification | architecte, decideur, porteur |
| POST | `/chat/conversations/:conversation/propositions/:proposition/reprendre` | commande | reprendreMasse | architecte, decideur, porteur |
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
| POST | `/decisions/:adr/desinscrire` | commande | desinscrireAdr | architecte |
| GET | `/decisions/:id/alertes` | lecture | lireAlertesDecision | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/decisions/:id/decider` | commande | deciderAdr | decideur |
| POST | `/decisions/:id/generer-pack-revue` | commande | genererPackRevue | architecte |
| POST | `/decisions/:id/generer-slide` | commande | genererSlideDecision | architecte |
| POST | `/decisions/:id/inscrire-a-revue` | commande | inscrireAdrARevue | architecte |
| POST | `/decisions/:id/remplacer` | commande | remplacerAdr | architecte |
| POST | `/decisions/:id/soumettre` | commande | soumettreDecision | architecte |
| PATCH | `/decisions/committee/:decision/document` | commande | definirDocumentDecision | architecte, porteur |
| PATCH | `/decisions/committee/:decision/options` | commande | definirOptionsDecision | architecte, porteur |
| POST | `/decisions/committee/:decision/render` | commande | rendreDecisionRevue | decideur |
| GET | `/decisions/committee/:decision/review` | lecture | lireDecisionRevue | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/decisions/proposer-arbitrage` | commande | proposerArbitrage | architecte |
| POST | `/decisions/rediger-brouillon` | commande | redigerBrouillonDecision | architecte |
| GET | `/dependances/non-tenues` | lecture | lireDependancesNonTenues | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/enjeux` | commande | creerEnjeu | architecte |
| GET | `/enjeux-servis` | lecture | enjeuxServis | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/enjeux/:enjeu/resultats-cles` | commande | ajouterResultatCle | architecte |
| DELETE | `/enjeux/:enjeu/resultats-cles/:resultat` | commande | retirerResultatCle | architecte |
| PATCH | `/enjeux/:enjeu/resultats-cles/:resultat` | commande | modifierResultatCle | architecte |
| GET | `/enjeux/arbre` | lecture | lireArbreEnjeux | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/equipes` | lecture | lireEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/equipes` | commande | creerEquipe | architecte |
| PATCH | `/equipes/:code` | commande | modifierEquipe | architecte |
| POST | `/equipes/:equipe/rattacher` | commande | rattacherEquipe | architecte |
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
| GET | `/idees` | lecture | listerIdees | architecte, decideur, porteur, lecteur, responsable_production |
| DELETE | `/idees/:id` | commande | supprimerIdee | architecte |
| GET | `/idees/:id` | lecture | lireIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/idees/:id/commenter` | commande | commenterIdee | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/:id/documents` | lecture | lireDocumentIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/idees/:id/ecarter` | commande | ecarterIdee | architecte, decideur, porteur |
| POST | `/idees/:id/incorporer` | commande | incorporerIdee | architecte, decideur, porteur |
| POST | `/idees/:id/passer` | commande | passerIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/idees/:id/remettre-a-etude` | commande | remettreALEtude | architecte, decideur, porteur |
| POST | `/idees/:id/restaurer` | commande | restaurerIdee | architecte |
| POST | `/idees/:id/soutenir` | commande | soutenirIdee | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/idees/archiver` | commande | archiverIdees | architecte |
| GET | `/idees/enjeux` | lecture | enjeuxPourIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/matcher` | lecture | piocherIdees | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/idees/mes-matchs` | lecture | mesMatchs | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/idees/parametrage` | commande | modifierParametrageIdees | architecte |
| GET | `/import/lots` | lecture | listerLotsImport | architecte |
| GET | `/import/lots/:lot` | lecture | lireLotImport | architecte |
| POST | `/imports/:lot/objets/:cle/arbitrer-par-adr` | commande | arbitrerObjetImporteParAdr | architecte |
| POST | `/imports/:lot/objets/:cle/corriger` | commande | corrigerObjetImporte | architecte |
| POST | `/imports/:lot/objets/:cle/fusionner` | commande | fusionnerObjetImporte | architecte |
| POST | `/imports/:lot/objets/:cle/rejeter` | commande | rejeterObjetImporte | architecte |
| POST | `/imports/:lot/objets/:cle/valider` | commande | validerObjetImporte | architecte |
| POST | `/imports/:lot/valider-objets` | commande | validerObjetsImportes | architecte |
| POST | `/index/reconstruire` | commande | reindexer | architecte |
| POST | `/initiatives` | commande | creerInitiative | architecte, porteur |
| PATCH | `/initiatives/:id/calendrier` | commande | definirCalendrier | architecte, porteur |
| GET | `/initiatives/:id/calendrier/apercu` | lecture | apercuCalendrier | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/initiatives/:id/changer-etape` | commande | changerEtapeInitiative | architecte |
| POST | `/initiatives/:id/classer` | commande | classerInitiative | architecte |
| POST | `/initiatives/:id/demander-avis-architecture` | commande | demanderAvisArchitecture | architecte, porteur |
| POST | `/initiatives/:id/evaluations-regles` | commande | evaluerRegle | architecte |
| POST | `/initiatives/:id/lier` | commande | lierInitiative | architecte |
| POST | `/initiatives/:id/marquer-livree` | commande | marquerInitiativeLivree | architecte |
| POST | `/initiatives/:id/portes/:porte/attendus/:code/renseigner` | commande | renseignerAttendu | architecte, porteur |
| POST | `/initiatives/:id/portes/:porte/planifier` | commande | planifierPorte | architecte, porteur |
| POST | `/initiatives/:id/portes/:porte/proposer` | commande | proposerPorte | architecte |
| PATCH | `/initiatives/:id/priorite` | commande | definirPriorite | architecte, porteur |
| POST | `/initiatives/:id/proposer-complexite` | commande | proposerComplexite | architecte, porteur |
| POST | `/initiatives/:id/rattacher-portefeuille` | commande | rattacherInitiative | architecte, porteur |
| POST | `/initiatives/:id/renseigner-valeur` | commande | renseignerValeur | architecte, porteur |
| POST | `/initiatives/:id/repondre-qualification` | commande | repondreQualification | architecte, porteur |
| GET | `/initiatives/:id/reviews` | lecture | lireRevues | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/initiatives/:id/reviews` | commande | preparerRevue | architecte, porteur |
| PATCH | `/initiatives/:id/reviews/:revue` | commande | modifierRevue | architecte, porteur |
| PATCH | `/initiatives/:id/reviews/:revue/expectations/:code` | commande | renseignerAttenduRevue | architecte, porteur |
| POST | `/initiatives/:id/reviews/:revue/expectations/:code/force` | commande | forcerAttendu | architecte |
| POST | `/initiatives/:id/reviews/:revue/propose-decision` | commande | proposerDecisionRevue | architecte |
| POST | `/initiatives/:id/reviews/:revue/request-opinion` | commande | demanderAvisArchitectureRevue | architecte, porteur |
| POST | `/initiatives/:id/reviews/:revue/withdraw` | commande | retirerRevue | architecte, porteur |
| PATCH | `/initiatives/:id/valeur` | commande | noterValeur | architecte, porteur |
| POST | `/initiatives/:id/valider-complexite` | commande | validerComplexite | architecte, porteur |
| PATCH | `/initiatives/:id/wsjf` | commande | noterWsjf | architecte, porteur |
| POST | `/initiatives/:initiative/abandonner` | commande | abandonnerInitiative | architecte |
| POST | `/initiatives/:initiative/affecter-equipe` | commande | affecterEquipeInitiative | architecte, porteur |
| POST | `/initiatives/:initiative/documents-gouvernance` | commande | definirDocumentGouvernance | architecte, porteur |
| POST | `/initiatives/:initiative/generer-brouillon-adr` | commande | genererBrouillonAdr | architecte |
| POST | `/initiatives/:initiative/generer-dossier` | commande | genererDossier | architecte |
| POST | `/initiatives/:initiative/lots` | commande | ajouterLot | architecte, porteur |
| POST | `/initiatives/:initiative/portes/:porte/preparer-dossier` | commande | preparerDossierPorte | architecte, porteur |
| POST | `/initiatives/:initiative/proposer-decisions-comparables` | commande | proposerDecisionsComparables | architecte |
| POST | `/initiatives/:initiative/reactiver` | commande | reactiverInitiative | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/generer` | commande | genererSchema | architecte |
| POST | `/initiatives/:initiative/schemas/:niveau/regenerer` | commande | regenererSchema | architecte |
| POST | `/initiatives/:source/dependances` | commande | declarerDependance | architecte, porteur |
| DELETE | `/initiatives/:source/dependances/:cible` | commande | retirerDependance | architecte, porteur |
| GET | `/instances/:revue/invitation` | lecture | lireInvitationRevue | architecte |
| GET | `/instances/:revue/propositions` | lecture | lirePropositionsRevue | architecte, decideur |
| GET | `/instances/:revue/transcription` | lecture | lireTranscriptionRevue | architecte, decideur |
| GET | `/instances/:seance/mises-en-production` | lecture | lireComiteMep | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/jurisprudence/:id` | lecture | lireJurisprudence | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/licence` | lecture | lireLicence | architecte |
| GET | `/lots` | lecture | listerLots | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/lots-ecriture` | lecture | listerLotsEcriture | architecte, porteur |
| POST | `/lots-ecriture` | commande | creerLot | architecte, porteur |
| GET | `/lots-ecriture/:id` | lecture | lireLot | architecte, porteur |
| POST | `/lots-ecriture/:id/appliquer` | commande | appliquerLot | architecte, porteur |
| POST | `/lots-ecriture/:id/refuser` | commande | refuserLot | architecte, porteur |
| POST | `/lots-ecriture/:id/valider` | commande | validerLot | architecte, porteur |
| DELETE | `/lots/:lot` | commande | supprimerLot | architecte, porteur |
| PATCH | `/lots/:lot` | commande | modifierLot | architecte, porteur |
| POST | `/lots/:lot/changer-statut` | commande | changerStatutLot | architecte, porteur |
| GET | `/matrice-gaps` | lecture | matriceGaps | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/matrice-time` | lecture | matriceTime | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/moi` | lecture | — | — |
| POST | `/nc` | commande | ouvrirNc | architecte |
| POST | `/nc/:nc/accepter-par-adr` | commande | accepterNcParAdr | decideur |
| POST | `/nc/:nc/lever` | commande | leverNc | architecte |
| POST | `/nc/:nc/lever-comite` | commande | leverNcComite | responsable_production |
| POST | `/nc/:nc/rattacher-a-gap` | commande | rattacherNcAGap | architecte |
| POST | `/nc/:nc/requalifier` | commande | requalifierNc | responsable_production |
| POST | `/nc/ouvrir-comite` | commande | ouvrirNcComite | responsable_production |
| GET | `/notation/carte-time` | lecture | lireCarteTime | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/notation/demander-propositions` | commande | demanderPropositionsNotation | architecte |
| POST | `/notation/exporter` | lecture | exporterNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/notation/parc` | lecture | lireNotationParc | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/notation/seuils` | commande | modifierSeuilsNotation | architecte |
| PATCH | `/notifications/configuration` | commande | configurerNotifications | architecte |
| POST | `/notifications/envoyer-alertes` | commande | envoyerAlertes | architecte |
| GET | `/notifications/preferences` | lecture | lirePreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/notifications/preferences` | commande | definirPreferencesNotifications | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/notifications/reglages` | lecture | lireReglagesNotifications | architecte |
| GET | `/objets` | lecture | listerObjets | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/objets/:id` | lecture | lireFiche | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/objets/:id` | commande | modifierObjet | architecte, porteur |
| GET | `/objets/:id/alertes` | lecture | alertesInitiative | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/objets/:id/changer-statut` | commande | changerStatut | architecte |
| POST | `/objets/:id/commentaires` | commande | ajouterCommentaire | architecte, decideur, porteur |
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
| POST | `/portefeuilles` | commande | creerPortefeuille | architecte |
| PATCH | `/portefeuilles/:code` | commande | modifierPortefeuille | architecte |
| GET | `/recherche` | lecture | rechercher | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/references` | lecture | chercherReferences | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/referentiel/exporter` | lecture | exporterReferentiel | architecte |
| POST | `/regles` | commande | creerRegle | architecte |
| PATCH | `/regles/:id` | commande | modifierRegle | architecte |
| POST | `/releases` | commande | ajouterRelease | architecte, porteur |
| DELETE | `/releases/:release` | commande | retirerRelease | architecte, porteur |
| PATCH | `/releases/:release` | commande | modifierRelease | architecte, porteur |
| POST | `/releases/:release/decider` | commande | deciderRelease | responsable_production |
| POST | `/releases/:release/inscrire` | commande | inscrireRelease | architecte, responsable_production |
| POST | `/releases/:release/retirer-inscription` | commande | retirerInscription | architecte, responsable_production |
| POST | `/revues` | commande | planifierRevue | architecte |
| POST | `/revues/:revue/appliquer-issues` | commande | appliquerIssuesRetenues | decideur |
| POST | `/revues/:revue/clore` | commande | cloreRevue | architecte |
| POST | `/revues/:revue/proposer-issues` | commande | proposerIssuesDepuisTranscription | architecte |
| POST | `/revues/:revue/proposer-ordre-du-jour` | commande | proposerOrdreDuJour | architecte |
| POST | `/revues/:revue/rediger-compte-rendu` | commande | redigerCompteRendu | architecte |
| POST | `/revues/:revue/valider-ordre-du-jour` | commande | validerOrdreDuJour | architecte |
| POST | `/revues/:revue/valider-propositions` | commande | validerPropositionsRevue | architecte |
| POST | `/roadmap/exporter` | lecture | exporterRoadmap | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/roadmap/vues` | lecture | lireRoadmapVues | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/sante` | lecture | — | — |
| GET | `/schemas/:initiative/:niveau` | lecture | lireSchema | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/applications/exporter` | lecture | exporterSlideApplications | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/budget/exporter` | lecture | exporterSlideBudget | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/capacites/exporter` | lecture | exporterSlideCapacites | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/cout-equipes/exporter` | lecture | exporterSlideCoutEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/decisions/exporter` | lecture | exporterSlideDecisions | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/enjeux/exporter` | lecture | exporterSlideEnjeux | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/equipes/exporter` | lecture | exporterSlideEquipes | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/gantt/exporter` | lecture | exporterSlideGantt | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/gaps/exporter` | lecture | exporterSlideGaps | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/instances/exporter` | lecture | exporterSlideInstance | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/lots/exporter` | lecture | exporterSlideLots | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/regles-ecart/exporter` | lecture | exporterSlideReglesEcart | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/slides/time/exporter` | lecture | exporterSlideTime | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/tags/parc` | lecture | parcTags | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/tags/transformer` | commande | transformerTags | architecte |
| GET | `/technologies` | lecture | lireCatalogueTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/technologies` | commande | creerTechnologie | architecte |
| GET | `/technologies/:id` | lecture | lireTechnologie | architecte, decideur, porteur, lecteur, responsable_production |
| PATCH | `/technologies/:id` | commande | modifierTechnologie | architecte |
| POST | `/technologies/:id/rattacher` | commande | rattacherTechnologie | architecte |
| POST | `/technologies/:id/versions` | commande | enregistrerVersion | architecte |
| DELETE | `/technologies/:id/versions/:cycle` | commande | retirerVersion | architecte |
| PATCH | `/technologies/:id/versions/:cycle` | commande | positionnerVersion | architecte |
| GET | `/technologies/ecran` | lecture | lireEcranTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/produits` | lecture | rechercherProduitsEndoflife | architecte, decideur, porteur, lecteur, responsable_production |
| GET | `/technologies/synchronisation` | lecture | lireSynchronisationTechnologies | architecte, decideur, porteur, lecteur, responsable_production |
| POST | `/technologies/synchroniser` | commande | synchroniserTechnologies | architecte |
| GET | `/transcriptions/fournisseurs` | lecture | lireFournisseursTranscription | architecte |
