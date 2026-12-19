# Chemins des commandes par ressource

Généré du catalogue (`pnpm catalogue:api`) : 277 commandes, rangées par ressource cible puis par type (créer, modifier, retirer, geste).
Chemins en anglais (les noms d'opérations restent en français : dernière colonne). Un geste est le dernier segment du chemin, à l'infinitif ; les ADR sont sous `/decisions/adr/{id}/…`. Les anciens chemins `/commandes/<nom>` (colonne « Ancien chemin ») sont retirés ; seules restent sur `/commandes/` les commandes de fichiers et de gros volumes.

**Lire les paramètres de chemin** : `{id}` est l'objet visé ; sinon le nom dit le rôle (`{source}`/`{cible}` d'une dépendance, `{exercice}`, `{campagne}`…). Exception : `{a}`/`{b}` des adhérences sont les DEUX initiatives de la paire, sans ordre (le lien est rangé sous le plus petit identifiant) ; le sens d'une dépendance est un champ du corps (`sens` : `a_depend_de_b` ou `b_depend_de_a`).

## `/adherences` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/adherences/{a}/{b}/generate-arbitration-note` | `POST /commandes/genererNoteArbitrage` | genererNoteArbitrage |
| Créer | POST `/adherences/{a}/{b}/propose-qualification` | `POST /commandes/proposerQualificationAdherence` | proposerQualificationAdherence |
| Créer | POST `/adherences/{a}/{b}/qualify` | `POST /commandes/qualifierAdherence` | qualifierAdherence |

## `/applications` (24)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/applications` | `POST /commandes/creerApplication` | creerApplication |
| Créer | POST `/applications/{id}/adequacy/functional/preview` | `POST /commandes/apercuAdequationFonctionnelle` | apercuAdequationFonctionnelle |
| Créer | POST `/applications/{id}/adequacy/functional/rate` | `POST /commandes/noterAdequationFonctionnelle` | noterAdequationFonctionnelle |
| Créer | POST `/applications/{id}/adequacy/mark-reviewed` | `POST /commandes/marquerAdequationRevue` | marquerAdequationRevue |
| Créer | POST `/applications/{id}/adequacy/technical/preview` | `POST /commandes/apercuAdequationTechnique` | apercuAdequationTechnique |
| Créer | POST `/applications/{id}/adequacy/technical/rate` | `POST /commandes/noterAdequationTechnique` | noterAdequationTechnique |
| Créer | POST `/applications/{id}/dismiss-proposal` | `POST /commandes/ecarterPropositionNotation` | ecarterPropositionNotation |
| Créer | POST `/applications/{id}/graph/validate` | `POST /commandes/validerGrapheApplication` | validerGrapheApplication |
| Créer | POST `/applications/{id}/mark-rating-reviewed` | `POST /commandes/marquerNotationRevue` | marquerNotationRevue |
| Créer | POST `/applications/{id}/rate` | `POST /commandes/noterApplication` | noterApplication |
| Créer | POST `/applications/{id}/resolve-contradiction` | `POST /commandes/trancherContradictionApplication` | trancherContradictionApplication |
| Créer | POST `/applications/{id}/schema/export` | `POST /commandes/exporterSchemaApplication` | exporterSchemaApplication |
| Créer | POST `/applications/{id}/schemas/{niveau}/propose-layout` | `POST /commandes/proposerMiseEnPageSchemaApplication` | proposerMiseEnPageSchemaApplication |
| Créer | POST `/applications/{id}/schemas/{niveau}/rebuild-from-file` | `POST /commandes/reconstruireSchemaApplicationDepuisFichier` | reconstruireSchemaApplicationDepuisFichier |
| Créer | POST `/applications/{id}/select-proposals` | `POST /commandes/retenirPropositionsNotation` | retenirPropositionsNotation |
| Créer | POST `/applications/{id}/select-ratings` | `POST /commandes/retenirNotes` | retenirNotes |
| Créer | POST `/applications/{id}/verdicts/dismiss-proposal` | `POST /commandes/ecarterVerdictProposeApplication` | ecarterVerdictProposeApplication |
| Créer | POST `/applications/{id}/verdicts/open-non-conformity` | `POST /commandes/ouvrirNcDepuisVerdict` | ouvrirNcDepuisVerdict |
| Créer | POST `/applications/{id}/verdicts/propose` | `POST /commandes/proposerVerdictsApplication` | proposerVerdictsApplication |
| Créer | POST `/applications/{id}/verdicts/select-proposals` | `POST /commandes/retenirVerdictsProposesApplication` | retenirVerdictsProposesApplication |
| Modifier | PATCH `/applications/{id}` | `POST /commandes/mettreAJourApplication` | mettreAJourApplication |
| Modifier | PATCH `/applications/{id}/criteria` | `POST /commandes/renseignerCriteres` | renseignerCriteres |
| Modifier | PATCH `/applications/{id}/graph` | `POST /commandes/modifierGrapheApplication` | modifierGrapheApplication |
| Modifier | PATCH `/applications/{id}/schemas/{niveau}` | `POST /commandes/enregistrerSchemaApplication` | enregistrerSchemaApplication |

## `/budget/campaigns` (5)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/campaigns/{campagne}/cancel-opening` | `POST /commandes/annulerOuvertureCampagne` | annulerOuvertureCampagne |
| Créer | POST `/budget/campaigns/{campagne}/close` | `POST /commandes/cloturerCampagne` | cloturerCampagne |
| Créer | POST `/budget/campaigns/{campagne}/portfolios` | `POST /commandes/ajouterPortefeuilleACampagne` | ajouterPortefeuilleACampagne |
| Créer | POST `/budget/campaigns/{campagne}/reopen` | `POST /commandes/rouvrirCampagne` | rouvrirCampagne |
| Modifier | PATCH `/budget/campaigns/{campagne}` | `POST /commandes/modifierCampagne` | modifierCampagne |

## `/budget/fiscal-years` (13)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/fiscal-years` | `POST /commandes/creerExercice` | creerExercice |
| Créer | POST `/budget/fiscal-years/{exercice}/apply-smoothing` | `POST /commandes/appliquerLissageCampagne` | appliquerLissageCampagne |
| Créer | POST `/budget/fiscal-years/{exercice}/arbitrate` | `POST /commandes/arbitrerInitiatives` | arbitrerInitiatives |
| Créer | POST `/budget/fiscal-years/{exercice}/campaigns` | `POST /commandes/ouvrirCampagne` | ouvrirCampagne |
| Créer | POST `/budget/fiscal-years/{exercice}/close` | `POST /commandes/cloturerExercice` | cloturerExercice |
| Créer | POST `/budget/fiscal-years/{exercice}/open-next` | `POST /commandes/ouvrirExerciceSuivant` | ouvrirExerciceSuivant |
| Créer | POST `/budget/fiscal-years/{exercice}/propose-smoothing` | `POST /commandes/proposerLissageCampagne` | proposerLissageCampagne |
| Créer | POST `/budget/fiscal-years/{exercice}/resume-committed` | `POST /commandes/reprendreEngagees` | reprendreEngagees |
| Créer | POST `/budget/fiscal-years/{exercice}/snapshots` | `POST /commandes/prendreSnapshot` | prendreSnapshot |
| Créer | POST `/budget/fiscal-years/{id}/inherit-daily-rates` | `POST /commandes/heriterTjmExercice` | heriterTjmExercice |
| Modifier | PATCH `/budget/fiscal-years/{id}/cross-functions/{code}` | `POST /commandes/definirFonctionTransverse` | definirFonctionTransverse |
| Modifier | PATCH `/budget/fiscal-years/{id}/parameters` | `POST /commandes/definirParametresExercice` | definirParametresExercice |
| Modifier | PATCH `/budget/fiscal-years/{id}/portfolios/{portefeuille}` | `POST /commandes/definirParametresPortefeuilleExercice` | definirParametresPortefeuilleExercice |

## `/budget/initiatives` (19)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/initiatives/{id}/modulate-quarters` | `POST /commandes/modulerTrimestres` | modulerTrimestres |
| Créer | POST `/budget/initiatives/{id}/overrun` | `POST /commandes/declarerDepassement` | declarerDepassement |
| Créer | POST `/budget/initiatives/{id}/record-actuals` | `POST /commandes/releverConsomme` | releverConsomme |
| Créer | POST `/budget/initiatives/{id}/record-adjustment` | `POST /commandes/acterAjustement` | acterAjustement |
| Créer | POST `/budget/initiatives/{id}/remove-from-campaign` | `POST /commandes/retirerDeCampagne` | retirerDeCampagne |
| Créer | POST `/budget/initiatives/{id}/request-budget` | `POST /commandes/demanderBudget` | demanderBudget |
| Créer | POST `/budget/initiatives/{id}/request-extension` | `POST /commandes/demanderRallonge` | demanderRallonge |
| Créer | POST `/budget/initiatives/{id}/revise-remaining-work` | `POST /commandes/reviserResteAFaire` | reviserResteAFaire |
| Créer | POST `/budget/initiatives/{id}/select` | `POST /commandes/retenirInitiative` | retenirInitiative |
| Créer | POST `/budget/initiatives/{id}/select-in-campaign` | `POST /commandes/retenirDansCampagne` | retenirDansCampagne |
| Modifier | PATCH `/budget/initiatives/{id}/arbitration-note` | `POST /commandes/definirAnnotationArbitrage` | definirAnnotationArbitrage |
| Modifier | PATCH `/budget/initiatives/{id}/cross-cutting` | `POST /commandes/definirTransversesInitiative` | definirTransversesInitiative |
| Modifier | PATCH `/budget/initiatives/{id}/cross-functional-load` | `POST /commandes/definirChargeTransverse` | definirChargeTransverse |
| Modifier | PATCH `/budget/initiatives/{id}/estimate` | `POST /commandes/chiffrerInitiative` | chiffrerInitiative |
| Modifier | PATCH `/budget/initiatives/{id}/run` | `POST /commandes/definirRunInitiative` | definirRunInitiative |
| Modifier | PATCH `/budget/initiatives/{id}/spreading` | `POST /commandes/definirEtalement` | definirEtalement |
| Modifier | PATCH `/budget/initiatives/{id}/start` | `POST /commandes/definirDemarrage` | definirDemarrage |
| Modifier | PATCH `/budget/initiatives/{id}/status` | `POST /commandes/definirStatutBudget` | definirStatutBudget |
| Modifier | PATCH `/budget/initiatives/{id}/sub-envelopes` | `POST /commandes/definirSousEnveloppes` | definirSousEnveloppes |

## `/budget/snapshots` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/snapshots/{id}/record` | `POST /commandes/acterSnapshot` | acterSnapshot |

## `/capabilities` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/capabilities` | `POST /commandes/creerCapacite` | creerCapacite |
| Créer | POST `/capabilities/{id}/attach` | `POST /commandes/rattacherCapacite` | rattacherCapacite |
| Retirer | DELETE `/capabilities/{id}` | `POST /commandes/supprimerCapacite` | supprimerCapacite |

## `/chat/conversations` (11)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/chat/conversations` | `POST /commandes/creerConversation` | creerConversation |
| Créer | POST `/chat/conversations/{conversation}/proposals/{proposition}/cancel` | `POST /commandes/annulerProposition` | annulerProposition |
| Créer | POST `/chat/conversations/{conversation}/proposals/{proposition}/confirm` | `POST /commandes/confirmerProposition` | confirmerProposition |
| Créer | POST `/chat/conversations/{conversation}/proposals/{proposition}/confirm-bulk` | `POST /commandes/confirmerMasse` | confirmerMasse |
| Créer | POST `/chat/conversations/{conversation}/proposals/{proposition}/confirm-change` | `POST /commandes/confirmerModification` | confirmerModification |
| Créer | POST `/chat/conversations/{conversation}/proposals/{proposition}/confirm-command` | `POST /commandes/confirmerCommande` | confirmerCommande |
| Créer | POST `/chat/conversations/{conversation}/proposals/{proposition}/resume` | `POST /commandes/reprendreMasse` | reprendreMasse |
| Créer | POST `/chat/conversations/{conversation}/proposals/{proposition}/stop` | `POST /commandes/arreterMasse` | arreterMasse |
| Modifier | PATCH `/chat/conversations/{conversation}/proposals/{proposition}` | `POST /commandes/modifierProposition` | modifierProposition |
| Retirer | DELETE `/chat/conversations/{conversation}/files/{fichier}` | `POST /commandes/retirerFichierChat` | retirerFichierChat |
| Retirer | DELETE `/chat/conversations/{id}` | `POST /commandes/supprimerConversation` | supprimerConversation |

## `/daily-rates` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Modifier | PATCH `/daily-rates` | `POST /commandes/definirTjmGlobal` | definirTjmGlobal |

## `/decisions` (25)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/decisions/{decision}/propose-scenarios` | `POST /commandes/proposerScenariosDossier` | proposerScenariosDossier |
| Créer | POST `/decisions/{decision}/reschedule` | `POST /commandes/replanifierPoint` | replanifierPoint |
| Créer | POST `/decisions/{decision}/withdraw-request` | `POST /commandes/retirerDemande` | retirerDemande |
| Créer | POST `/decisions/{id}/assistant/propose-follow-ups` | `POST /commandes/proposerSuitesDecision` | proposerSuitesDecision |
| Créer | POST `/decisions/{id}/assistant/propose-options` | `POST /commandes/proposerOptionsDecision` | proposerOptionsDecision |
| Créer | POST `/decisions/{id}/assistant/read-action` | `POST /commandes/lireActionDecision` | lireActionDecision |
| Créer | POST `/decisions/{id}/assistant/understand-option` | `POST /commandes/comprendreOptionDecision` | comprendreOptionDecision |
| Créer | POST `/decisions/adr/{id}/decide` | `POST /commandes/deciderAdr` | deciderAdr |
| Créer | POST `/decisions/adr/{id}/export-slide` | `POST /commandes/exporterSlideDecision` | exporterSlideDecision |
| Créer | POST `/decisions/adr/{id}/generate-review-pack` | `POST /commandes/genererPackRevue` | genererPackRevue |
| Créer | POST `/decisions/adr/{id}/generate-slide` | `POST /commandes/genererSlideDecision` | genererSlideDecision |
| Créer | POST `/decisions/adr/{id}/replace` | `POST /commandes/remplacerAdr` | remplacerAdr |
| Créer | POST `/decisions/adr/{id}/submit` | `POST /commandes/soumettreDecision` | soumettreDecision |
| Créer | POST `/decisions/adr/draft` | `POST /commandes/redigerBrouillonDecision` | redigerBrouillonDecision |
| Créer | POST `/decisions/adr/propose-arbitration` | `POST /commandes/proposerArbitrage` | proposerArbitrage |
| Créer | POST `/decisions/committee/{decision}/reopen` | `POST /commandes/rouvrirPorte` | rouvrirPorte |
| Créer | POST `/decisions/committee/{decision}/reopen-decision` | `POST /commandes/rouvrirDecision` | rouvrirDecision |
| Modifier | PATCH `/decisions/committee/{decision}/attach-review` | `POST /commandes/rattacherDecisionRevue` | rattacherDecisionRevue |
| Modifier | PATCH `/decisions/committee/{decision}/criteria` | `POST /commandes/definirCriteresDecision` | definirCriteresDecision |
| Modifier | PATCH `/decisions/committee/{decision}/document` | `POST /commandes/definirDocumentDecision` | definirDocumentDecision |
| Modifier | PATCH `/decisions/committee/{decision}/options` | `POST /commandes/definirOptionsDecision` | definirOptionsDecision |
| Geste | POST `/decisions/{id}/render` | `POST /commandes/rendreDecision` | rendreDecision |
| Geste | POST `/decisions/adr/{id}/register-for-review` | `POST /commandes/inscrireAdrARevue` | inscrireAdrARevue |
| Geste | POST `/decisions/adr/{id}/unregister` | `POST /commandes/desinscrireAdr` | desinscrireAdr |
| Geste | POST `/decisions/committee/{decision}/render` | `POST /commandes/rendreDecisionRevue` | rendreDecisionRevue |

## `/gaps` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/gaps` | `POST /commandes/creerGap` | creerGap |

## `/ideas` (14)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/ideas/{a}/similar/{b}/link` | `POST /commandes/lierIdees` | lierIdees |
| Créer | POST `/ideas/{a}/similar/{b}/mark-distinct` | `POST /commandes/separerIdees` | separerIdees |
| Créer | POST `/ideas/{gardee}/merge` | `POST /commandes/fusionnerIdees` | fusionnerIdees |
| Créer | POST `/ideas/{id}/comment` | `POST /commandes/commenterIdee` | commenterIdee |
| Créer | POST `/ideas/{id}/dismiss` | `POST /commandes/ecarterIdee` | ecarterIdee |
| Créer | POST `/ideas/{id}/incorporate` | `POST /commandes/incorporerIdee` | incorporerIdee |
| Créer | POST `/ideas/{id}/pass` | `POST /commandes/passerIdee` | passerIdee |
| Créer | POST `/ideas/{id}/return-to-study` | `POST /commandes/remettreALEtude` | remettreALEtude |
| Créer | POST `/ideas/{id}/support` | `POST /commandes/soutenirIdee` | soutenirIdee |
| Créer | POST `/ideas/{id}/unmerge` | `POST /commandes/annulerFusionIdee` | annulerFusionIdee |
| Créer | POST `/ideas/archive` | `POST /commandes/archiverIdees` | archiverIdees |
| Modifier | PATCH `/ideas/settings` | `POST /commandes/modifierParametrageIdees` | modifierParametrageIdees |
| Geste | POST `/ideas/{id}/delete` | `POST /commandes/supprimerIdee` | supprimerIdee |
| Geste | POST `/ideas/{id}/restore` | `POST /commandes/restaurerIdee` | restaurerIdee |

## `/imports` (6)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/imports/{lot}/objects/{cle}/arbitrate-by-adr` | `POST /commandes/arbitrerObjetImporteParAdr` | arbitrerObjetImporteParAdr |
| Créer | POST `/imports/{lot}/objects/{cle}/correct` | `POST /commandes/corrigerObjetImporte` | corrigerObjetImporte |
| Créer | POST `/imports/{lot}/objects/{cle}/merge` | `POST /commandes/fusionnerObjetImporte` | fusionnerObjetImporte |
| Créer | POST `/imports/{lot}/objects/{cle}/reject` | `POST /commandes/rejeterObjetImporte` | rejeterObjetImporte |
| Créer | POST `/imports/{lot}/objects/{cle}/validate` | `POST /commandes/validerObjetImporte` | validerObjetImporte |
| Créer | POST `/imports/{lot}/validate-objects` | `POST /commandes/validerObjetsImportes` | validerObjetsImportes |

## `/index` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/index/rebuild` | `POST /commandes/reindexer` | reindexer |

## `/initiatives` (49)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/initiatives` | `POST /commandes/creerInitiative` | creerInitiative |
| Créer | POST `/initiatives/{a}/similar/{b}/link` | `POST /commandes/lierInitiatives` | lierInitiatives |
| Créer | POST `/initiatives/{a}/similar/{b}/mark-distinct` | `POST /commandes/separerInitiatives` | separerInitiatives |
| Créer | POST `/initiatives/{gardee}/merge` | `POST /commandes/fusionnerInitiatives` | fusionnerInitiatives |
| Créer | POST `/initiatives/{id}/attach-portfolio` | `POST /commandes/rattacherInitiative` | rattacherInitiative |
| Créer | POST `/initiatives/{id}/change-stage` | `POST /commandes/changerEtapeInitiative` | changerEtapeInitiative |
| Créer | POST `/initiatives/{id}/classify` | `POST /commandes/classerInitiative` | classerInitiative |
| Créer | POST `/initiatives/{id}/fill-in-value` | `POST /commandes/renseignerValeur` | renseignerValeur |
| Créer | POST `/initiatives/{id}/link` | `POST /commandes/lierInitiative` | lierInitiative |
| Créer | POST `/initiatives/{id}/mark-delivered` | `POST /commandes/marquerInitiativeLivree` | marquerInitiativeLivree |
| Créer | POST `/initiatives/{id}/propose-complexity` | `POST /commandes/proposerComplexite` | proposerComplexite |
| Créer | POST `/initiatives/{id}/reviews` | `POST /commandes/preparerRevue` | preparerRevue |
| Créer | POST `/initiatives/{id}/reviews/{revue}/expectations/{code}/force` | `POST /commandes/forcerAttendu` | forcerAttendu |
| Créer | POST `/initiatives/{id}/reviews/{revue}/propose-decision` | `POST /commandes/proposerDecisionRevue` | proposerDecisionRevue |
| Créer | POST `/initiatives/{id}/reviews/{revue}/request-opinion` | `POST /commandes/demanderAvisArchitectureRevue` | demanderAvisArchitectureRevue |
| Créer | POST `/initiatives/{id}/reviews/{revue}/withdraw` | `POST /commandes/retirerRevue` | retirerRevue |
| Créer | POST `/initiatives/{id}/rule-evaluations` | `POST /commandes/evaluerRegle` | evaluerRegle |
| Créer | POST `/initiatives/{id}/scoping-note/propose` | `POST /commandes/proposerNoteCadrage` | proposerNoteCadrage |
| Créer | POST `/initiatives/{id}/unmerge` | `POST /commandes/annulerFusionInitiative` | annulerFusionInitiative |
| Créer | POST `/initiatives/{id}/validate-complexity` | `POST /commandes/validerComplexite` | validerComplexite |
| Créer | POST `/initiatives/{id}/work-packages/load-preview` | `POST /commandes/previsualiserChargeEquipes` | previsualiserChargeEquipes |
| Créer | POST `/initiatives/{initiative}/abandon` | `POST /commandes/abandonnerInitiative` | abandonnerInitiative |
| Créer | POST `/initiatives/{initiative}/assign-team` | `POST /commandes/affecterEquipeInitiative` | affecterEquipeInitiative |
| Créer | POST `/initiatives/{initiative}/generate-adr-draft` | `POST /commandes/genererBrouillonAdr` | genererBrouillonAdr |
| Créer | POST `/initiatives/{initiative}/generate-file` | `POST /commandes/genererDossier` | genererDossier |
| Créer | POST `/initiatives/{initiative}/governance-documents` | `POST /commandes/definirDocumentGouvernance` | definirDocumentGouvernance |
| Créer | POST `/initiatives/{initiative}/propose-comparable-decisions` | `POST /commandes/proposerDecisionsComparables` | proposerDecisionsComparables |
| Créer | POST `/initiatives/{initiative}/reactivate` | `POST /commandes/reactiverInitiative` | reactiverInitiative |
| Créer | POST `/initiatives/{initiative}/schemas/{niveau}/generate` | `POST /commandes/genererSchema` | genererSchema |
| Créer | POST `/initiatives/{initiative}/schemas/{niveau}/propose-layout` | `POST /commandes/proposerMiseEnPageSchema` | proposerMiseEnPageSchema |
| Créer | POST `/initiatives/{initiative}/schemas/{niveau}/rebuild-from-file` | `POST /commandes/reconstruireSchemaDepuisFichier` | reconstruireSchemaDepuisFichier |
| Créer | POST `/initiatives/{initiative}/schemas/{niveau}/regenerate` | `POST /commandes/regenererSchema` | regenererSchema |
| Créer | POST `/initiatives/{initiative}/work-packages` | `POST /commandes/ajouterLot` | ajouterLot |
| Créer | POST `/initiatives/{source}/dependencies` | `POST /commandes/declarerDependance` | declarerDependance |
| Créer | POST `/initiatives/creation-preview` | `POST /commandes/previsualiserCreation` | previsualiserCreation |
| Modifier | PATCH `/initiatives/{id}/calendrier` | `POST /commandes/definirCalendrier` | definirCalendrier |
| Modifier | PATCH `/initiatives/{id}/opportunity` | `POST /commandes/completerOpportunite` | completerOpportunite |
| Modifier | PATCH `/initiatives/{id}/priority` | `POST /commandes/definirPriorite` | definirPriorite |
| Modifier | PATCH `/initiatives/{id}/reviews/{revue}` | `POST /commandes/modifierRevue` | modifierRevue |
| Modifier | PATCH `/initiatives/{id}/reviews/{revue}/expectations/{code}` | `POST /commandes/renseignerAttenduRevue` | renseignerAttenduRevue |
| Modifier | PATCH `/initiatives/{id}/scoping-note` | `POST /commandes/redigerNoteCadrage` | redigerNoteCadrage |
| Modifier | PATCH `/initiatives/{id}/value` | `POST /commandes/noterValeur` | noterValeur |
| Modifier | PUT `/initiatives/{id}/work-packages` | `POST /commandes/enregistrerLots` | enregistrerLots |
| Modifier | PATCH `/initiatives/{id}/wsjf` | `POST /commandes/noterWsjf` | noterWsjf |
| Modifier | PATCH `/initiatives/{initiative}/schemas/{niveau}` | `POST /commandes/enregistrerSchema` | enregistrerSchema |
| Retirer | DELETE `/initiatives/{initiative}/schemas/{niveau}/target` | `POST /commandes/retirerCibleSchema` | retirerCibleSchema |
| Retirer | DELETE `/initiatives/{source}/dependencies/{cible}` | `POST /commandes/retirerDependance` | retirerDependance |
| Geste | POST `/initiatives/{id}/answer-qualification` | `POST /commandes/repondreQualification` | repondreQualification |
| Geste | POST `/initiatives/{id}/reviews/{revue}/prepare-file` | `POST /commandes/preparerDossierRevue` | preparerDossierRevue |

## `/master-data` (9)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/master-data/{id}/circulation/import` | `POST /commandes/reconstruireCirculationDepuisFichier` | reconstruireCirculationDepuisFichier |
| Créer | POST `/master-data/{id}/circulation/propose-layout` | `POST /commandes/proposerMiseEnPageCirculation` | proposerMiseEnPageCirculation |
| Modifier | PATCH `/master-data/{id}` | `POST /commandes/modifierDonneeMaitre` | modifierDonneeMaitre |
| Modifier | PATCH `/master-data/{id}/circulation` | `POST /commandes/enregistrerCirculation` | enregistrerCirculation |
| Modifier | PATCH `/master-data/{id}/structure` | `POST /commandes/enregistrerStructure` | enregistrerStructure |
| Retirer | DELETE `/master-data/{id}/circulation/target` | `POST /commandes/retirerCibleCirculation` | retirerCibleCirculation |
| Geste | POST `/master-data` | `POST /commandes/creerDonneeMaitre` | creerDonneeMaitre |
| Geste | POST `/master-data/{id}/restore` | `POST /commandes/restaurerDonneeMaitre` | restaurerDonneeMaitre |
| Geste | POST `/master-data/{id}/retire` | `POST /commandes/retirerDonneeMaitre` | retirerDonneeMaitre |

## `/non-conformities` (7)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/non-conformities` | `POST /commandes/ouvrirNc` | ouvrirNc |
| Créer | POST `/non-conformities/{nc}/accept-by-adr` | `POST /commandes/accepterNcParAdr` | accepterNcParAdr |
| Créer | POST `/non-conformities/{nc}/attach-to-gap` | `POST /commandes/rattacherNcAGap` | rattacherNcAGap |
| Créer | POST `/non-conformities/{nc}/lift` | `POST /commandes/leverNc` | leverNc |
| Créer | POST `/non-conformities/{nc}/lift-committee` | `POST /commandes/leverNcComite` | leverNcComite |
| Créer | POST `/non-conformities/{nc}/requalify` | `POST /commandes/requalifierNc` | requalifierNc |
| Créer | POST `/non-conformities/open-committee` | `POST /commandes/ouvrirNcComite` | ouvrirNcComite |

## `/notifications` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/notifications/send-alerts` | `POST /commandes/envoyerAlertes` | envoyerAlertes |
| Modifier | PATCH `/notifications/configuration` | `POST /commandes/configurerNotifications` | configurerNotifications |
| Modifier | PATCH `/notifications/preferences` | `POST /commandes/definirPreferencesNotifications` | definirPreferencesNotifications |

## `/objects` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/objects/{id}/change-status` | `POST /commandes/changerStatut` | changerStatut |
| Créer | POST `/objects/{id}/comments` | `POST /commandes/ajouterCommentaire` | ajouterCommentaire |
| Modifier | PATCH `/objects/{id}` | `POST /commandes/modifierObjet` | modifierObjet |

## `/portfolios` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/portfolios` | `POST /commandes/creerPortefeuille` | creerPortefeuille |
| Modifier | PATCH `/portfolios/{code}` | `POST /commandes/modifierPortefeuille` | modifierPortefeuille |
| Modifier | PATCH `/portfolios/{code}/daily-rates` | `POST /commandes/definirTjmPortefeuille` | definirTjmPortefeuille |

## `/rating` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/rating/export` | `POST /commandes/exporterNotationParc` | exporterNotationParc |
| Créer | POST `/rating/request-proposals` | `POST /commandes/demanderPropositionsNotation` | demanderPropositionsNotation |
| Modifier | PATCH `/rating/thresholds` | `POST /commandes/modifierSeuilsNotation` | modifierSeuilsNotation |

## `/reference-data` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/reference-data/export` | `POST /commandes/exporterReferentiel` | exporterReferentiel |

## `/releases` (9)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/releases` | `POST /commandes/ajouterRelease` | ajouterRelease |
| Créer | POST `/releases/{release}/cancel-registration` | `POST /commandes/retirerInscription` | retirerInscription |
| Créer | POST `/releases/{release}/checklist/entries` | `POST /commandes/ajouterEntreePassage` | ajouterEntreePassage |
| Créer | POST `/releases/{release}/checklist/entries/remove` | `POST /commandes/retirerEntreePassage` | retirerEntreePassage |
| Créer | POST `/releases/{release}/checklist/mark` | `POST /commandes/marquerPointPassage` | marquerPointPassage |
| Créer | POST `/releases/{release}/decide` | `POST /commandes/deciderRelease` | deciderRelease |
| Modifier | PATCH `/releases/{release}` | `POST /commandes/modifierRelease` | modifierRelease |
| Retirer | DELETE `/releases/{release}` | `POST /commandes/retirerRelease` | retirerRelease |
| Geste | POST `/releases/{release}/register` | `POST /commandes/inscrireRelease` | inscrireRelease |

## `/reviews` (14)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/reviews` | `POST /commandes/planifierRevue` | planifierRevue |
| Créer | POST `/reviews/{revue}/apply-issues` | `POST /commandes/appliquerIssuesRetenues` | appliquerIssuesRetenues |
| Créer | POST `/reviews/{revue}/close` | `POST /commandes/cloreRevue` | cloreRevue |
| Créer | POST `/reviews/{revue}/draft-minutes` | `POST /commandes/redigerCompteRendu` | redigerCompteRendu |
| Créer | POST `/reviews/{revue}/points/{decision}` | `POST /commandes/reglerPointSeance` | reglerPointSeance |
| Créer | POST `/reviews/{revue}/postpone-point` | `POST /commandes/reporterPoint` | reporterPoint |
| Créer | POST `/reviews/{revue}/propose-agenda` | `POST /commandes/proposerOrdreDuJour` | proposerOrdreDuJour |
| Créer | POST `/reviews/{revue}/propose-issues` | `POST /commandes/proposerIssuesDepuisTranscription` | proposerIssuesDepuisTranscription |
| Créer | POST `/reviews/{revue}/retain-minutes` | `POST /commandes/retenirCompteRendu` | retenirCompteRendu |
| Créer | POST `/reviews/{revue}/start` | `POST /commandes/demarrerSeance` | demarrerSeance |
| Créer | POST `/reviews/{revue}/validate-agenda` | `POST /commandes/validerOrdreDuJour` | validerOrdreDuJour |
| Créer | POST `/reviews/{revue}/validate-proposals` | `POST /commandes/validerPropositionsRevue` | validerPropositionsRevue |
| Geste | POST `/reviews/{revue}/register-decision` | `POST /commandes/inscrireDecision` | inscrireDecision |
| Geste | POST `/reviews/{revue}/unregister-decision` | `POST /commandes/desinscrireDecision` | desinscrireDecision |

## `/roadmap` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/roadmap/export` | `POST /commandes/exporterRoadmap` | exporterRoadmap |

## `/rules` (2)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/rules` | `POST /commandes/creerRegle` | creerRegle |
| Modifier | PATCH `/rules/{id}` | `POST /commandes/modifierRegle` | modifierRegle |

## `/settings` (4)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/settings/production-checklist/reset` | `POST /commandes/reinitialiserChecklistMep` | reinitialiserChecklistMep |
| Modifier | PUT `/settings/directions` | `POST /commandes/definirDirections` | definirDirections |
| Modifier | PUT `/settings/planning` | `POST /commandes/definirPlanning` | definirPlanning |
| Modifier | PATCH `/settings/production-checklist` | `POST /commandes/modifierChecklistMep` | modifierChecklistMep |

## `/slides` (13)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/slides/applications/export` | `POST /commandes/exporterSlideApplications` | exporterSlideApplications |
| Créer | POST `/slides/budget/export` | `POST /commandes/exporterSlideBudget` | exporterSlideBudget |
| Créer | POST `/slides/capabilities/export` | `POST /commandes/exporterSlideCapacites` | exporterSlideCapacites |
| Créer | POST `/slides/decisions/export` | `POST /commandes/exporterSlideDecisions` | exporterSlideDecisions |
| Créer | POST `/slides/gantt/export` | `POST /commandes/exporterSlideGantt` | exporterSlideGantt |
| Créer | POST `/slides/gaps/export` | `POST /commandes/exporterSlideGaps` | exporterSlideGaps |
| Créer | POST `/slides/instances/export` | `POST /commandes/exporterSlideInstance` | exporterSlideInstance |
| Créer | POST `/slides/rule-gaps/export` | `POST /commandes/exporterSlideReglesEcart` | exporterSlideReglesEcart |
| Créer | POST `/slides/stakes/export` | `POST /commandes/exporterSlideEnjeux` | exporterSlideEnjeux |
| Créer | POST `/slides/team-costs/export` | `POST /commandes/exporterSlideCoutEquipes` | exporterSlideCoutEquipes |
| Créer | POST `/slides/teams/export` | `POST /commandes/exporterSlideEquipes` | exporterSlideEquipes |
| Créer | POST `/slides/time/export` | `POST /commandes/exporterSlideTime` | exporterSlideTime |
| Créer | POST `/slides/work-packages/export` | `POST /commandes/exporterSlideLots` | exporterSlideLots |

## `/stakes` (8)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/stakes` | `POST /commandes/creerEnjeu` | creerEnjeu |
| Créer | POST `/stakes/{enjeu}/key-results` | `POST /commandes/ajouterResultatCle` | ajouterResultatCle |
| Créer | POST `/stakes/{enjeu}/key-results/{resultat}/deprecate` | `POST /commandes/deprecierResultatCle` | deprecierResultatCle |
| Créer | POST `/stakes/{id}/deprecate` | `POST /commandes/deprecierEnjeu` | deprecierEnjeu |
| Modifier | PATCH `/stakes/{enjeu}/key-results/{resultat}` | `POST /commandes/modifierResultatCle` | modifierResultatCle |
| Geste | POST `/stakes/{enjeu}/key-results/{resultat}/restore` | `POST /commandes/retablirResultatCle` | retablirResultatCle |
| Geste | POST `/stakes/{id}/delete` | `POST /commandes/supprimerEnjeu` | supprimerEnjeu |
| Geste | POST `/stakes/{id}/restore` | `POST /commandes/retablirEnjeu` | retablirEnjeu |

## `/tags` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/tags/transform` | `POST /commandes/transformerTags` | transformerTags |

## `/teams` (4)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/teams` | `POST /commandes/creerEquipe` | creerEquipe |
| Créer | POST `/teams/{equipe}/attach` | `POST /commandes/rattacherEquipe` | rattacherEquipe |
| Modifier | PATCH `/teams/{code}` | `POST /commandes/modifierEquipe` | modifierEquipe |
| Modifier | PATCH `/teams/{code}/daily-rates` | `POST /commandes/definirTjmEquipe` | definirTjmEquipe |

## `/technologies` (9)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/technologies` | `POST /commandes/creerTechnologie` | creerTechnologie |
| Créer | POST `/technologies/{id}/attach` | `POST /commandes/rattacherTechnologie` | rattacherTechnologie |
| Créer | POST `/technologies/{id}/reviewed` | `POST /commandes/marquerRelue` | marquerRelue |
| Créer | POST `/technologies/{id}/versions` | `POST /commandes/enregistrerVersion` | enregistrerVersion |
| Créer | POST `/technologies/{id}/versions/{cycle}/keep-correction` | `POST /commandes/garderCorrection` | garderCorrection |
| Créer | POST `/technologies/synchronize` | `POST /commandes/synchroniserTechnologies` | synchroniserTechnologies |
| Modifier | PATCH `/technologies/{id}` | `POST /commandes/modifierTechnologie` | modifierTechnologie |
| Modifier | PATCH `/technologies/{id}/versions/{cycle}` | `POST /commandes/positionnerVersion` | positionnerVersion |
| Retirer | DELETE `/technologies/{id}/versions/{cycle}` | `POST /commandes/retirerVersion` | retirerVersion |

## `/work-packages` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/work-packages/{lot}/change-status` | `POST /commandes/changerStatutLot` | changerStatutLot |
| Modifier | PATCH `/work-packages/{lot}` | `POST /commandes/modifierLot` | modifierLot |
| Retirer | DELETE `/work-packages/{lot}` | `POST /commandes/supprimerLot` | supprimerLot |

## `/write-batches` (4)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/write-batches` | `POST /commandes/creerLot` | creerLot |
| Créer | POST `/write-batches/{id}/apply` | `POST /commandes/appliquerLot` | appliquerLot |
| Créer | POST `/write-batches/{id}/refuse` | `POST /commandes/refuserLot` | refuserLot |
| Créer | POST `/write-batches/{id}/validate` | `POST /commandes/validerLot` | validerLot |

## Lectures et routes écrites à la main (ancien → nouveau chemin)

Les lectures `GET` et les routes écrites à la main sont aussi en anglais ; les noms d'opérations restent en français. `/sante` (sonde) ne change pas.

| Ancien chemin | Nouveau chemin |
| --- | --- |
| `/adherences/matrice` | `/adherences/matrix` |
| `/adherences/ordre` | `/adherences/order` |
| `/adherences/parametrage` | `/adherences/settings` |
| `/agenda/echeances` | `/agenda/deadlines` |
| `/applications/:id/adequation/fonctionnelle` | `/applications/:id/adequacy/functional` |
| `/applications/:id/adequation/synthese` | `/applications/:id/adequacy/summary` |
| `/applications/:id/adequation/technique` | `/applications/:id/adequacy/technical` |
| `/applications/:id/correspondances-stack` | `/applications/:id/stack-matches` |
| `/applications/:id/notation` | `/applications/:id/rating` |
| `/applications/:id/notation/apercu` | `/applications/:id/rating/preview` |
| `/applications/:id/notation/onglet` | `/applications/:id/rating/tab` |
| `/applications/:id/notation/synthese` | `/applications/:id/rating/summary` |
| `/budget/campagnes/:id/cloture` | `/budget/campaigns/:id/closure` |
| `/budget/campagnes/:id/cout-valeur` | `/budget/campaigns/:id/cost-value` |
| `/budget/campagnes/:id/grille` | `/budget/campaigns/:id/grid` |
| `/budget/campagnes/:id/synthese` | `/budget/campaigns/:id/summary` |
| `/budget/exercices` | `/budget/fiscal-years` |
| `/budget/exercices/:id` | `/budget/fiscal-years/:id` |
| `/budget/exercices/:id/apercu-ouverture` | `/budget/fiscal-years/:id/opening-preview` |
| `/budget/exercices/:id/arbitrages` | `/budget/fiscal-years/:id/arbitrations` |
| `/budget/exercices/:id/campagnes` | `/budget/fiscal-years/:id/campaigns` |
| `/budget/exercices/:id/historique` | `/budget/fiscal-years/:id/history` |
| `/budget/exercices/:id/montants` | `/budget/fiscal-years/:id/amounts` |
| `/budget/exercices/:id/passage` | `/budget/fiscal-years/:id/rollover` |
| `/budget/exercices/:id/reprise-engagees` | `/budget/fiscal-years/:id/committed-carryover` |
| `/budget/exercices/:id/roadmap` | `/budget/fiscal-years/:id/roadmap` |
| `/budget/exercices/:id/roadmap-budget` | `/budget/fiscal-years/:id/budget-roadmap` |
| `/budget/exercices/:id/roadmap-capacitaire` | `/budget/fiscal-years/:id/capacity-roadmap` |
| `/budget/exercices/:id/snapshots` | `/budget/fiscal-years/:id/snapshots` |
| `/budget/exercices/:id/syntheses-campagnes` | `/budget/fiscal-years/:id/campaign-summaries` |
| `/budget/initiatives/:id/apercu-arbitrage` | `/budget/initiatives/:id/arbitration-preview` |
| `/budget/initiatives/:id/fiche-arbitrage` | `/budget/initiatives/:id/arbitration-sheet` |
| `/budget/initiatives/:id/montants` | `/budget/initiatives/:id/amounts` |
| `/budget/initiatives/:id/reste-a-faire` | `/budget/initiatives/:id/remaining-work` |
| `/budget/snapshots/:id/acte` | `/budget/snapshots/:id/record` |
| `/budget/snapshots/:id/comparaison` | `/budget/snapshots/:id/comparison` |
| `/carte-capacites` | `/capability-map` |
| `/chat/conversations/:id/propositions/:proposition/arbitrage.xlsx` | `/chat/conversations/:id/proposals/:proposition/arbitrage.xlsx` |
| `/chat/conversations/:id/propositions/:proposition/lignes` | `/chat/conversations/:id/proposals/:proposition/lines` |
| `/chat/etat` | `/chat/state` |
| `/decisions-en-attente` | `/pending-decisions` |
| `/decisions/:id/alertes` | `/decisions/:id/alerts` |
| `/dependances/non-tenues` | `/dependencies/unmet` |
| `/enjeux-servis` | `/served-stakes` |
| `/enjeux/arbre` | `/stakes/tree` |
| `/equipes` | `/teams` |
| `/equipes/apercu-cout` | `/teams/cost-preview` |
| `/equipes/ecart` | `/teams/gap` |
| `/equipes/ecart/apercu` | `/teams/gap/preview` |
| `/exports/liste` | `/exports/list` |
| `/flash-profil` | `/flash-profile` |
| `/flash-profil/visite` | `/flash-profile/visit` |
| `/gabarits/:gabarit` | `/templates/:gabarit` |
| `/idees` | `/ideas` |
| `/idees/:id` | `/ideas/:id` |
| `/idees/:id/documents` | `/ideas/:id/documents` |
| `/idees/enjeux` | `/ideas/stakes` |
| `/idees/matcher` | `/ideas/matcher` |
| `/idees/mes-matchs` | `/ideas/my-matches` |
| `/import/lots` | `/import/work-packages` |
| `/import/lots/:lot` | `/import/work-packages/:lot` |
| `/initiatives/:id/calendrier/apercu` | `/initiatives/:id/calendar/preview` |
| `/instances/:revue/propositions` | `/instances/:revue/proposals` |
| `/instances/:seance/mises-en-production` | `/instances/:seance/production-releases` |
| `/jurisprudence/:id` | `/case-law/:id` |
| `/licence` | `/license` |
| `/lots` | `/work-packages` |
| `/lots-ecriture` | `/write-batches` |
| `/lots-ecriture/:id` | `/write-batches/:id` |
| `/matrice-gaps` | `/gaps-matrix` |
| `/matrice-time` | `/time-matrix` |
| `/moi` | `/me` |
| `/notation/carte-time` | `/rating/time-map` |
| `/notation/parc` | `/rating/estate` |
| `/notifications/reglages` | `/notifications/settings` |
| `/objets` | `/objects` |
| `/objets/:id` | `/objects/:id` |
| `/objets/:id/alertes` | `/objects/:id/alerts` |
| `/objets/:id/decision/gestes` | `/objects/:id/decision/actions` |
| `/objets/:id/dependances` | `/objects/:id/dependencies` |
| `/objets/:id/documents` | `/objects/:id/documents` |
| `/objets/:id/historique` | `/objects/:id/history` |
| `/objets/:id/lots` | `/objects/:id/work-packages` |
| `/objets/:id/valeur/apercu` | `/objects/:id/value/preview` |
| `/objets/:id/validation` | `/objects/:id/validation` |
| `/objets/:id/versions` | `/objects/:id/versions` |
| `/objets/:initiative/mises-en-production` | `/objects/:initiative/production-releases` |
| `/observabilite/sante` | `/observability/health` |
| `/parametrage/idees` | `/settings/ideas` |
| `/parametrage/notation` | `/settings/rating` |
| `/parametrage/notation/apercu` | `/settings/rating/preview` |
| `/parametrage/notation/ecran` | `/settings/rating/screen` |
| `/parametrage/perimetres` | `/settings/scopes` |
| `/parametrage/perimetres/:utilisateur` | `/settings/scopes/:utilisateur` |
| `/parametrage/personnes` | `/settings/people` |
| `/parametrage/personnes/:id` | `/settings/people/:id` |
| `/parametrage/personnes/acces` | `/settings/people/access` |
| `/personnes/recherche` | `/people/search` |
| `/portefeuilles` | `/portfolios` |
| `/recherche` | `/search` |
| `/roadmap/vues` | `/roadmap/views` |
| `/tags/parc` | `/tags/estate` |
| `/technologies/ecran` | `/technologies/screen` |
| `/technologies/produits` | `/technologies/products` |
| `/technologies/synchronisation` | `/technologies/synchronization` |
| `/transcriptions/fournisseurs` | `/transcriptions/providers` |
