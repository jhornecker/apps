# Chemins des commandes par ressource

Généré du catalogue (`pnpm catalogue:api`) : 203 commandes, rangées par ressource cible puis par type (créer, modifier, retirer, geste).
Chemins en anglais (les noms d'opérations restent en français : dernière colonne). Un geste est le dernier segment du chemin, à l'infinitif ; les ADR sont sous `/decisions/adr/{id}/…`. Les anciens chemins `/commandes/<nom>` (colonne « Ancien chemin ») sont retirés ; seules restent sur `/commandes/` les commandes de fichiers et de gros volumes.

**Lire les paramètres de chemin** : `{id}` est l'objet visé ; sinon le nom dit le rôle (`{source}`/`{cible}` d'une dépendance, `{exercice}`, `{campagne}`…). Exception : `{a}`/`{b}` des adhérences sont les DEUX initiatives de la paire, sans ordre (le lien est rangé sous le plus petit identifiant) ; le sens d'une dépendance est un champ du corps (`sens` : `a_depend_de_b` ou `b_depend_de_a`).

## `/adherences` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/adherences/{a}/{b}/generate-arbitration-note` | `POST /commandes/genererNoteArbitrage` | genererNoteArbitrage |
| Créer | POST `/adherences/{a}/{b}/propose-qualification` | `POST /commandes/proposerQualificationAdherence` | proposerQualificationAdherence |
| Créer | POST `/adherences/{a}/{b}/qualify` | `POST /commandes/qualifierAdherence` | qualifierAdherence |

## `/applications` (20)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/applications` | `POST /commandes/creerApplication` | creerApplication |
| Créer | POST `/applications/{id}/adequacy/functional/preview` | `POST /commandes/apercuAdequationFonctionnelle` | apercuAdequationFonctionnelle |
| Créer | POST `/applications/{id}/adequacy/functional/rate` | `POST /commandes/noterAdequationFonctionnelle` | noterAdequationFonctionnelle |
| Créer | POST `/applications/{id}/adequacy/technical/preview` | `POST /commandes/apercuAdequationTechnique` | apercuAdequationTechnique |
| Créer | POST `/applications/{id}/adequacy/technical/rate` | `POST /commandes/noterAdequationTechnique` | noterAdequationTechnique |
| Créer | POST `/applications/{id}/dismiss-proposal` | `POST /commandes/ecarterPropositionNotation` | ecarterPropositionNotation |
| Créer | POST `/applications/{id}/graph/validate` | `POST /commandes/validerGrapheApplication` | validerGrapheApplication |
| Créer | POST `/applications/{id}/mark-rating-reviewed` | `POST /commandes/marquerNotationRevue` | marquerNotationRevue |
| Créer | POST `/applications/{id}/rate` | `POST /commandes/noterApplication` | noterApplication |
| Créer | POST `/applications/{id}/resolve-contradiction` | `POST /commandes/trancherContradictionApplication` | trancherContradictionApplication |
| Créer | POST `/applications/{id}/schema/export` | `POST /commandes/exporterSchemaApplication` | exporterSchemaApplication |
| Créer | POST `/applications/{id}/select-proposals` | `POST /commandes/retenirPropositionsNotation` | retenirPropositionsNotation |
| Créer | POST `/applications/{id}/select-ratings` | `POST /commandes/retenirNotes` | retenirNotes |
| Créer | POST `/applications/{id}/verdicts/dismiss-proposal` | `POST /commandes/ecarterVerdictProposeApplication` | ecarterVerdictProposeApplication |
| Créer | POST `/applications/{id}/verdicts/open-non-conformity` | `POST /commandes/ouvrirNcDepuisVerdict` | ouvrirNcDepuisVerdict |
| Créer | POST `/applications/{id}/verdicts/propose` | `POST /commandes/proposerVerdictsApplication` | proposerVerdictsApplication |
| Créer | POST `/applications/{id}/verdicts/select-proposals` | `POST /commandes/retenirVerdictsProposesApplication` | retenirVerdictsProposesApplication |
| Modifier | PATCH `/applications/{id}` | `POST /commandes/mettreAJourApplication` | mettreAJourApplication |
| Modifier | PATCH `/applications/{id}/criteria` | `POST /commandes/renseignerCriteres` | renseignerCriteres |
| Modifier | PATCH `/applications/{id}/graph` | `POST /commandes/modifierGrapheApplication` | modifierGrapheApplication |

## `/budget/campaigns` (5)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/campaigns/{campagne}/cancel-opening` | `POST /commandes/annulerOuvertureCampagne` | annulerOuvertureCampagne |
| Créer | POST `/budget/campaigns/{campagne}/close` | `POST /commandes/cloturerCampagne` | cloturerCampagne |
| Créer | POST `/budget/campaigns/{campagne}/portfolios` | `POST /commandes/ajouterPortefeuilleACampagne` | ajouterPortefeuilleACampagne |
| Créer | POST `/budget/campaigns/{campagne}/reopen` | `POST /commandes/rouvrirCampagne` | rouvrirCampagne |
| Modifier | PATCH `/budget/campaigns/{campagne}` | `POST /commandes/modifierCampagne` | modifierCampagne |

## `/budget/fiscal-years` (12)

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
| Modifier | PATCH `/budget/fiscal-years/{id}/cross-functions/{code}` | `POST /commandes/definirFonctionTransverse` | definirFonctionTransverse |
| Modifier | PATCH `/budget/fiscal-years/{id}/parameters` | `POST /commandes/definirParametresExercice` | definirParametresExercice |
| Modifier | PATCH `/budget/fiscal-years/{id}/portfolios/{portefeuille}` | `POST /commandes/definirParametresPortefeuilleExercice` | definirParametresPortefeuilleExercice |

## `/budget/initiatives` (12)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/initiatives/{id}/record-adjustment` | `POST /commandes/acterAjustement` | acterAjustement |
| Créer | POST `/budget/initiatives/{id}/remove-from-campaign` | `POST /commandes/retirerDeCampagne` | retirerDeCampagne |
| Créer | POST `/budget/initiatives/{id}/revise-remaining-work` | `POST /commandes/reviserResteAFaire` | reviserResteAFaire |
| Créer | POST `/budget/initiatives/{id}/select` | `POST /commandes/retenirInitiative` | retenirInitiative |
| Créer | POST `/budget/initiatives/{id}/select-in-campaign` | `POST /commandes/retenirDansCampagne` | retenirDansCampagne |
| Modifier | PATCH `/budget/initiatives/{id}/arbitration-note` | `POST /commandes/definirAnnotationArbitrage` | definirAnnotationArbitrage |
| Modifier | PATCH `/budget/initiatives/{id}/cross-cutting` | `POST /commandes/definirTransversesInitiative` | definirTransversesInitiative |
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

## `/decisions` (12)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/decisions/adr/{id}/decide` | `POST /commandes/deciderAdr` | deciderAdr |
| Créer | POST `/decisions/adr/{id}/generate-review-pack` | `POST /commandes/genererPackRevue` | genererPackRevue |
| Créer | POST `/decisions/adr/{id}/generate-slide` | `POST /commandes/genererSlideDecision` | genererSlideDecision |
| Créer | POST `/decisions/adr/{id}/replace` | `POST /commandes/remplacerAdr` | remplacerAdr |
| Créer | POST `/decisions/adr/{id}/submit` | `POST /commandes/soumettreDecision` | soumettreDecision |
| Créer | POST `/decisions/adr/draft` | `POST /commandes/redigerBrouillonDecision` | redigerBrouillonDecision |
| Créer | POST `/decisions/adr/propose-arbitration` | `POST /commandes/proposerArbitrage` | proposerArbitrage |
| Modifier | PATCH `/decisions/committee/{decision}/document` | `POST /commandes/definirDocumentDecision` | definirDocumentDecision |
| Modifier | PATCH `/decisions/committee/{decision}/options` | `POST /commandes/definirOptionsDecision` | definirOptionsDecision |
| Geste | POST `/decisions/adr/{id}/register-for-review` | `POST /commandes/inscrireAdrARevue` | inscrireAdrARevue |
| Geste | POST `/decisions/adr/{id}/unregister` | `POST /commandes/desinscrireAdr` | desinscrireAdr |
| Geste | POST `/decisions/committee/{decision}/render` | `POST /commandes/rendreDecisionRevue` | rendreDecisionRevue |

## `/gaps` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/gaps` | `POST /commandes/creerGap` | creerGap |

## `/ideas` (10)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/ideas/{id}/comment` | `POST /commandes/commenterIdee` | commenterIdee |
| Créer | POST `/ideas/{id}/dismiss` | `POST /commandes/ecarterIdee` | ecarterIdee |
| Créer | POST `/ideas/{id}/incorporate` | `POST /commandes/incorporerIdee` | incorporerIdee |
| Créer | POST `/ideas/{id}/pass` | `POST /commandes/passerIdee` | passerIdee |
| Créer | POST `/ideas/{id}/return-to-study` | `POST /commandes/remettreALEtude` | remettreALEtude |
| Créer | POST `/ideas/{id}/support` | `POST /commandes/soutenirIdee` | soutenirIdee |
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

## `/initiatives` (35)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/initiatives` | `POST /commandes/creerInitiative` | creerInitiative |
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
| Créer | POST `/initiatives/{id}/validate-complexity` | `POST /commandes/validerComplexite` | validerComplexite |
| Créer | POST `/initiatives/{initiative}/abandon` | `POST /commandes/abandonnerInitiative` | abandonnerInitiative |
| Créer | POST `/initiatives/{initiative}/assign-team` | `POST /commandes/affecterEquipeInitiative` | affecterEquipeInitiative |
| Créer | POST `/initiatives/{initiative}/generate-adr-draft` | `POST /commandes/genererBrouillonAdr` | genererBrouillonAdr |
| Créer | POST `/initiatives/{initiative}/generate-file` | `POST /commandes/genererDossier` | genererDossier |
| Créer | POST `/initiatives/{initiative}/governance-documents` | `POST /commandes/definirDocumentGouvernance` | definirDocumentGouvernance |
| Créer | POST `/initiatives/{initiative}/propose-comparable-decisions` | `POST /commandes/proposerDecisionsComparables` | proposerDecisionsComparables |
| Créer | POST `/initiatives/{initiative}/reactivate` | `POST /commandes/reactiverInitiative` | reactiverInitiative |
| Créer | POST `/initiatives/{initiative}/schemas/{niveau}/generate` | `POST /commandes/genererSchema` | genererSchema |
| Créer | POST `/initiatives/{initiative}/schemas/{niveau}/regenerate` | `POST /commandes/regenererSchema` | regenererSchema |
| Créer | POST `/initiatives/{initiative}/work-packages` | `POST /commandes/ajouterLot` | ajouterLot |
| Créer | POST `/initiatives/{source}/dependencies` | `POST /commandes/declarerDependance` | declarerDependance |
| Modifier | PATCH `/initiatives/{id}/calendrier` | `POST /commandes/definirCalendrier` | definirCalendrier |
| Modifier | PATCH `/initiatives/{id}/priority` | `POST /commandes/definirPriorite` | definirPriorite |
| Modifier | PATCH `/initiatives/{id}/reviews/{revue}` | `POST /commandes/modifierRevue` | modifierRevue |
| Modifier | PATCH `/initiatives/{id}/reviews/{revue}/expectations/{code}` | `POST /commandes/renseignerAttenduRevue` | renseignerAttenduRevue |
| Modifier | PATCH `/initiatives/{id}/value` | `POST /commandes/noterValeur` | noterValeur |
| Modifier | PATCH `/initiatives/{id}/wsjf` | `POST /commandes/noterWsjf` | noterWsjf |
| Retirer | DELETE `/initiatives/{source}/dependencies/{cible}` | `POST /commandes/retirerDependance` | retirerDependance |
| Geste | POST `/initiatives/{id}/answer-qualification` | `POST /commandes/repondreQualification` | repondreQualification |
| Geste | POST `/initiatives/{id}/reviews/{revue}/prepare-file` | `POST /commandes/preparerDossierRevue` | preparerDossierRevue |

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

## `/portfolios` (2)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/portfolios` | `POST /commandes/creerPortefeuille` | creerPortefeuille |
| Modifier | PATCH `/portfolios/{code}` | `POST /commandes/modifierPortefeuille` | modifierPortefeuille |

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

## `/releases` (6)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/releases` | `POST /commandes/ajouterRelease` | ajouterRelease |
| Créer | POST `/releases/{release}/cancel-registration` | `POST /commandes/retirerInscription` | retirerInscription |
| Créer | POST `/releases/{release}/decide` | `POST /commandes/deciderRelease` | deciderRelease |
| Modifier | PATCH `/releases/{release}` | `POST /commandes/modifierRelease` | modifierRelease |
| Retirer | DELETE `/releases/{release}` | `POST /commandes/retirerRelease` | retirerRelease |
| Geste | POST `/releases/{release}/register` | `POST /commandes/inscrireRelease` | inscrireRelease |

## `/reviews` (8)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/reviews` | `POST /commandes/planifierRevue` | planifierRevue |
| Créer | POST `/reviews/{revue}/apply-issues` | `POST /commandes/appliquerIssuesRetenues` | appliquerIssuesRetenues |
| Créer | POST `/reviews/{revue}/close` | `POST /commandes/cloreRevue` | cloreRevue |
| Créer | POST `/reviews/{revue}/draft-minutes` | `POST /commandes/redigerCompteRendu` | redigerCompteRendu |
| Créer | POST `/reviews/{revue}/propose-agenda` | `POST /commandes/proposerOrdreDuJour` | proposerOrdreDuJour |
| Créer | POST `/reviews/{revue}/propose-issues` | `POST /commandes/proposerIssuesDepuisTranscription` | proposerIssuesDepuisTranscription |
| Créer | POST `/reviews/{revue}/validate-agenda` | `POST /commandes/validerOrdreDuJour` | validerOrdreDuJour |
| Créer | POST `/reviews/{revue}/validate-proposals` | `POST /commandes/validerPropositionsRevue` | validerPropositionsRevue |

## `/roadmap` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/roadmap/export` | `POST /commandes/exporterRoadmap` | exporterRoadmap |

## `/rules` (2)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/rules` | `POST /commandes/creerRegle` | creerRegle |
| Modifier | PATCH `/rules/{id}` | `POST /commandes/modifierRegle` | modifierRegle |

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

## `/stakes` (4)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/stakes` | `POST /commandes/creerEnjeu` | creerEnjeu |
| Créer | POST `/stakes/{enjeu}/key-results` | `POST /commandes/ajouterResultatCle` | ajouterResultatCle |
| Modifier | PATCH `/stakes/{enjeu}/key-results/{resultat}` | `POST /commandes/modifierResultatCle` | modifierResultatCle |
| Retirer | DELETE `/stakes/{enjeu}/key-results/{resultat}` | `POST /commandes/retirerResultatCle` | retirerResultatCle |

## `/tags` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/tags/transform` | `POST /commandes/transformerTags` | transformerTags |

## `/teams` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/teams` | `POST /commandes/creerEquipe` | creerEquipe |
| Créer | POST `/teams/{equipe}/attach` | `POST /commandes/rattacherEquipe` | rattacherEquipe |
| Modifier | PATCH `/teams/{code}` | `POST /commandes/modifierEquipe` | modifierEquipe |

## `/technologies` (7)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/technologies` | `POST /commandes/creerTechnologie` | creerTechnologie |
| Créer | POST `/technologies/{id}/attach` | `POST /commandes/rattacherTechnologie` | rattacherTechnologie |
| Créer | POST `/technologies/{id}/versions` | `POST /commandes/enregistrerVersion` | enregistrerVersion |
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
