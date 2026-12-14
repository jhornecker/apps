# Chemins des commandes par ressource

Généré du catalogue (`pnpm catalogue:api`) : 207 commandes, rangées par ressource cible puis par type (créer, modifier, retirer, geste).
Un geste est le dernier segment du chemin, à l'infinitif. Les anciens chemins `/commandes/<nom>` restent en alias déprécié pendant la migration.

## `/adherences` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/adherences/{a}/{b}/generer-note-arbitrage` | `POST /commandes/genererNoteArbitrage` | genererNoteArbitrage |
| Geste | POST `/adherences/{a}/{b}/proposer-qualification` | `POST /commandes/proposerQualificationAdherence` | proposerQualificationAdherence |
| Geste | POST `/adherences/{a}/{b}/qualifier` | `POST /commandes/qualifierAdherence` | qualifierAdherence |

## `/applications` (20)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/applications` | `POST /commandes/creerApplication` | creerApplication |
| Modifier | PATCH `/applications/{id}` | `POST /commandes/mettreAJourApplication` | mettreAJourApplication |
| Modifier | PATCH `/applications/{id}/criteres` | `POST /commandes/renseignerCriteres` | renseignerCriteres |
| Modifier | PATCH `/applications/{id}/graphe` | `POST /commandes/modifierGrapheApplication` | modifierGrapheApplication |
| Geste | POST `/applications/{id}/adequation/fonctionnelle/apercu` | `POST /commandes/apercuAdequationFonctionnelle` | apercuAdequationFonctionnelle |
| Geste | POST `/applications/{id}/adequation/fonctionnelle/noter` | `POST /commandes/noterAdequationFonctionnelle` | noterAdequationFonctionnelle |
| Geste | POST `/applications/{id}/adequation/technique/apercu` | `POST /commandes/apercuAdequationTechnique` | apercuAdequationTechnique |
| Geste | POST `/applications/{id}/adequation/technique/noter` | `POST /commandes/noterAdequationTechnique` | noterAdequationTechnique |
| Geste | POST `/applications/{id}/ecarter-proposition` | `POST /commandes/ecarterPropositionNotation` | ecarterPropositionNotation |
| Geste | POST `/applications/{id}/graphe/valider` | `POST /commandes/validerGrapheApplication` | validerGrapheApplication |
| Geste | POST `/applications/{id}/marquer-notation-revue` | `POST /commandes/marquerNotationRevue` | marquerNotationRevue |
| Geste | POST `/applications/{id}/noter` | `POST /commandes/noterApplication` | noterApplication |
| Geste | POST `/applications/{id}/retenir-notes` | `POST /commandes/retenirNotes` | retenirNotes |
| Geste | POST `/applications/{id}/retenir-propositions` | `POST /commandes/retenirPropositionsNotation` | retenirPropositionsNotation |
| Geste | POST `/applications/{id}/schema/exporter` | `POST /commandes/exporterSchemaApplication` | exporterSchemaApplication |
| Geste | POST `/applications/{id}/trancher-contradiction` | `POST /commandes/trancherContradictionApplication` | trancherContradictionApplication |
| Geste | POST `/applications/{id}/verdicts/ecarter-proposition` | `POST /commandes/ecarterVerdictProposeApplication` | ecarterVerdictProposeApplication |
| Geste | POST `/applications/{id}/verdicts/ouvrir-nc` | `POST /commandes/ouvrirNcDepuisVerdict` | ouvrirNcDepuisVerdict |
| Geste | POST `/applications/{id}/verdicts/proposer` | `POST /commandes/proposerVerdictsApplication` | proposerVerdictsApplication |
| Geste | POST `/applications/{id}/verdicts/retenir-propositions` | `POST /commandes/retenirVerdictsProposesApplication` | retenirVerdictsProposesApplication |

## `/budget/campagnes` (5)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/campagnes/{campagne}/portefeuilles` | `POST /commandes/ajouterPortefeuilleACampagne` | ajouterPortefeuilleACampagne |
| Modifier | PATCH `/budget/campagnes/{campagne}` | `POST /commandes/modifierCampagne` | modifierCampagne |
| Geste | POST `/budget/campagnes/{campagne}/annuler-ouverture` | `POST /commandes/annulerOuvertureCampagne` | annulerOuvertureCampagne |
| Geste | POST `/budget/campagnes/{campagne}/cloturer` | `POST /commandes/cloturerCampagne` | cloturerCampagne |
| Geste | POST `/budget/campagnes/{campagne}/rouvrir` | `POST /commandes/rouvrirCampagne` | rouvrirCampagne |

## `/budget/exercices` (12)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/budget/exercices` | `POST /commandes/creerExercice` | creerExercice |
| Créer | POST `/budget/exercices/{exercice}/campagnes` | `POST /commandes/ouvrirCampagne` | ouvrirCampagne |
| Créer | POST `/budget/exercices/{exercice}/snapshots` | `POST /commandes/prendreSnapshot` | prendreSnapshot |
| Modifier | PATCH `/budget/exercices/{id}/fonctions-transverses/{code}` | `POST /commandes/definirFonctionTransverse` | definirFonctionTransverse |
| Modifier | PATCH `/budget/exercices/{id}/parametres` | `POST /commandes/definirParametresExercice` | definirParametresExercice |
| Modifier | PATCH `/budget/exercices/{id}/portefeuilles/{portefeuille}` | `POST /commandes/definirParametresPortefeuilleExercice` | definirParametresPortefeuilleExercice |
| Geste | POST `/budget/exercices/{exercice}/appliquer-lissage` | `POST /commandes/appliquerLissageCampagne` | appliquerLissageCampagne |
| Geste | POST `/budget/exercices/{exercice}/arbitrer` | `POST /commandes/arbitrerInitiatives` | arbitrerInitiatives |
| Geste | POST `/budget/exercices/{exercice}/cloturer` | `POST /commandes/cloturerExercice` | cloturerExercice |
| Geste | POST `/budget/exercices/{exercice}/ouvrir-suivant` | `POST /commandes/ouvrirExerciceSuivant` | ouvrirExerciceSuivant |
| Geste | POST `/budget/exercices/{exercice}/proposer-lissage` | `POST /commandes/proposerLissageCampagne` | proposerLissageCampagne |
| Geste | POST `/budget/exercices/{exercice}/reprendre-engagees` | `POST /commandes/reprendreEngagees` | reprendreEngagees |

## `/budget/initiatives` (12)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Modifier | PATCH `/budget/initiatives/{id}/annotation-arbitrage` | `POST /commandes/definirAnnotationArbitrage` | definirAnnotationArbitrage |
| Modifier | PATCH `/budget/initiatives/{id}/demarrage` | `POST /commandes/definirDemarrage` | definirDemarrage |
| Modifier | PATCH `/budget/initiatives/{id}/etalement` | `POST /commandes/definirEtalement` | definirEtalement |
| Modifier | PATCH `/budget/initiatives/{id}/run` | `POST /commandes/definirRunInitiative` | definirRunInitiative |
| Modifier | PATCH `/budget/initiatives/{id}/sous-enveloppes` | `POST /commandes/definirSousEnveloppes` | definirSousEnveloppes |
| Modifier | PATCH `/budget/initiatives/{id}/statut` | `POST /commandes/definirStatutBudget` | definirStatutBudget |
| Modifier | PATCH `/budget/initiatives/{id}/transverses` | `POST /commandes/definirTransversesInitiative` | definirTransversesInitiative |
| Geste | POST `/budget/initiatives/{id}/acter-ajustement` | `POST /commandes/acterAjustement` | acterAjustement |
| Geste | POST `/budget/initiatives/{id}/retenir` | `POST /commandes/retenirInitiative` | retenirInitiative |
| Geste | POST `/budget/initiatives/{id}/retenir-dans-campagne` | `POST /commandes/retenirDansCampagne` | retenirDansCampagne |
| Geste | POST `/budget/initiatives/{id}/retirer-de-campagne` | `POST /commandes/retirerDeCampagne` | retirerDeCampagne |
| Geste | POST `/budget/initiatives/{id}/reviser-reste-a-faire` | `POST /commandes/reviserResteAFaire` | reviserResteAFaire |

## `/budget/snapshots` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/budget/snapshots/{id}/acter` | `POST /commandes/acterSnapshot` | acterSnapshot |

## `/capacites` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/capacites` | `POST /commandes/creerCapacite` | creerCapacite |
| Retirer | DELETE `/capacites/{id}` | `POST /commandes/supprimerCapacite` | supprimerCapacite |
| Geste | POST `/capacites/{id}/rattacher` | `POST /commandes/rattacherCapacite` | rattacherCapacite |

## `/chat/conversations` (11)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/chat/conversations` | `POST /commandes/creerConversation` | creerConversation |
| Modifier | PATCH `/chat/conversations/{conversation}/propositions/{proposition}` | `POST /commandes/modifierProposition` | modifierProposition |
| Retirer | DELETE `/chat/conversations/{conversation}/fichiers/{fichier}` | `POST /commandes/retirerFichierChat` | retirerFichierChat |
| Retirer | DELETE `/chat/conversations/{id}` | `POST /commandes/supprimerConversation` | supprimerConversation |
| Geste | POST `/chat/conversations/{conversation}/propositions/{proposition}/annuler` | `POST /commandes/annulerProposition` | annulerProposition |
| Geste | POST `/chat/conversations/{conversation}/propositions/{proposition}/arreter` | `POST /commandes/arreterMasse` | arreterMasse |
| Geste | POST `/chat/conversations/{conversation}/propositions/{proposition}/confirmer` | `POST /commandes/confirmerProposition` | confirmerProposition |
| Geste | POST `/chat/conversations/{conversation}/propositions/{proposition}/confirmer-commande` | `POST /commandes/confirmerCommande` | confirmerCommande |
| Geste | POST `/chat/conversations/{conversation}/propositions/{proposition}/confirmer-masse` | `POST /commandes/confirmerMasse` | confirmerMasse |
| Geste | POST `/chat/conversations/{conversation}/propositions/{proposition}/confirmer-modification` | `POST /commandes/confirmerModification` | confirmerModification |
| Geste | POST `/chat/conversations/{conversation}/propositions/{proposition}/reprendre` | `POST /commandes/reprendreMasse` | reprendreMasse |

## `/decisions` (12)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Modifier | PATCH `/decisions/committee/{decision}/document` | `POST /commandes/definirDocumentDecision` | definirDocumentDecision |
| Modifier | PATCH `/decisions/committee/{decision}/options` | `POST /commandes/definirOptionsDecision` | definirOptionsDecision |
| Geste | POST `/decisions/{adr}/desinscrire` | `POST /commandes/desinscrireAdr` | desinscrireAdr |
| Geste | POST `/decisions/{id}/decider` | `POST /commandes/deciderAdr` | deciderAdr |
| Geste | POST `/decisions/{id}/generer-pack-revue` | `POST /commandes/genererPackRevue` | genererPackRevue |
| Geste | POST `/decisions/{id}/generer-slide` | `POST /commandes/genererSlideDecision` | genererSlideDecision |
| Geste | POST `/decisions/{id}/inscrire-a-revue` | `POST /commandes/inscrireAdrARevue` | inscrireAdrARevue |
| Geste | POST `/decisions/{id}/remplacer` | `POST /commandes/remplacerAdr` | remplacerAdr |
| Geste | POST `/decisions/{id}/soumettre` | `POST /commandes/soumettreDecision` | soumettreDecision |
| Geste | POST `/decisions/committee/{decision}/render` | `POST /commandes/rendreDecisionRevue` | rendreDecisionRevue |
| Geste | POST `/decisions/proposer-arbitrage` | `POST /commandes/proposerArbitrage` | proposerArbitrage |
| Geste | POST `/decisions/rediger-brouillon` | `POST /commandes/redigerBrouillonDecision` | redigerBrouillonDecision |

## `/enjeux` (4)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/enjeux` | `POST /commandes/creerEnjeu` | creerEnjeu |
| Créer | POST `/enjeux/{enjeu}/resultats-cles` | `POST /commandes/ajouterResultatCle` | ajouterResultatCle |
| Modifier | PATCH `/enjeux/{enjeu}/resultats-cles/{resultat}` | `POST /commandes/modifierResultatCle` | modifierResultatCle |
| Retirer | DELETE `/enjeux/{enjeu}/resultats-cles/{resultat}` | `POST /commandes/retirerResultatCle` | retirerResultatCle |

## `/equipes` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/equipes` | `POST /commandes/creerEquipe` | creerEquipe |
| Modifier | PATCH `/equipes/{code}` | `POST /commandes/modifierEquipe` | modifierEquipe |
| Geste | POST `/equipes/{equipe}/rattacher` | `POST /commandes/rattacherEquipe` | rattacherEquipe |

## `/gaps` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/gaps` | `POST /commandes/creerGap` | creerGap |

## `/idees` (10)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Modifier | PATCH `/idees/parametrage` | `POST /commandes/modifierParametrageIdees` | modifierParametrageIdees |
| Retirer | DELETE `/idees/{id}` | `POST /commandes/supprimerIdee` | supprimerIdee |
| Geste | POST `/idees/{id}/commenter` | `POST /commandes/commenterIdee` | commenterIdee |
| Geste | POST `/idees/{id}/ecarter` | `POST /commandes/ecarterIdee` | ecarterIdee |
| Geste | POST `/idees/{id}/incorporer` | `POST /commandes/incorporerIdee` | incorporerIdee |
| Geste | POST `/idees/{id}/passer` | `POST /commandes/passerIdee` | passerIdee |
| Geste | POST `/idees/{id}/remettre-a-etude` | `POST /commandes/remettreALEtude` | remettreALEtude |
| Geste | POST `/idees/{id}/restaurer` | `POST /commandes/restaurerIdee` | restaurerIdee |
| Geste | POST `/idees/{id}/soutenir` | `POST /commandes/soutenirIdee` | soutenirIdee |
| Geste | POST `/idees/archiver` | `POST /commandes/archiverIdees` | archiverIdees |

## `/imports` (6)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/imports/{lot}/objets/{cle}/arbitrer-par-adr` | `POST /commandes/arbitrerObjetImporteParAdr` | arbitrerObjetImporteParAdr |
| Geste | POST `/imports/{lot}/objets/{cle}/corriger` | `POST /commandes/corrigerObjetImporte` | corrigerObjetImporte |
| Geste | POST `/imports/{lot}/objets/{cle}/fusionner` | `POST /commandes/fusionnerObjetImporte` | fusionnerObjetImporte |
| Geste | POST `/imports/{lot}/objets/{cle}/rejeter` | `POST /commandes/rejeterObjetImporte` | rejeterObjetImporte |
| Geste | POST `/imports/{lot}/objets/{cle}/valider` | `POST /commandes/validerObjetImporte` | validerObjetImporte |
| Geste | POST `/imports/{lot}/valider-objets` | `POST /commandes/validerObjetsImportes` | validerObjetsImportes |

## `/index` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/index/reconstruire` | `POST /commandes/reindexer` | reindexer |

## `/initiatives` (39)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/initiatives` | `POST /commandes/creerInitiative` | creerInitiative |
| Créer | POST `/initiatives/{id}/evaluations-regles` | `POST /commandes/evaluerRegle` | evaluerRegle |
| Créer | POST `/initiatives/{id}/reviews` | `POST /commandes/preparerRevue` | preparerRevue |
| Créer | POST `/initiatives/{id}/reviews/{revue}/expectations/{code}/force` | `POST /commandes/forcerAttendu` | forcerAttendu |
| Créer | POST `/initiatives/{id}/reviews/{revue}/propose-decision` | `POST /commandes/proposerDecisionRevue` | proposerDecisionRevue |
| Créer | POST `/initiatives/{id}/reviews/{revue}/request-opinion` | `POST /commandes/demanderAvisArchitectureRevue` | demanderAvisArchitectureRevue |
| Créer | POST `/initiatives/{id}/reviews/{revue}/withdraw` | `POST /commandes/retirerRevue` | retirerRevue |
| Créer | POST `/initiatives/{initiative}/documents-gouvernance` | `POST /commandes/definirDocumentGouvernance` | definirDocumentGouvernance |
| Créer | POST `/initiatives/{initiative}/lots` | `POST /commandes/ajouterLot` | ajouterLot |
| Créer | POST `/initiatives/{source}/dependances` | `POST /commandes/declarerDependance` | declarerDependance |
| Modifier | PATCH `/initiatives/{id}/calendrier` | `POST /commandes/definirCalendrier` | definirCalendrier |
| Modifier | PATCH `/initiatives/{id}/priorite` | `POST /commandes/definirPriorite` | definirPriorite |
| Modifier | PATCH `/initiatives/{id}/reviews/{revue}` | `POST /commandes/modifierRevue` | modifierRevue |
| Modifier | PATCH `/initiatives/{id}/reviews/{revue}/expectations/{code}` | `POST /commandes/renseignerAttenduRevue` | renseignerAttenduRevue |
| Modifier | PATCH `/initiatives/{id}/valeur` | `POST /commandes/noterValeur` | noterValeur |
| Modifier | PATCH `/initiatives/{id}/wsjf` | `POST /commandes/noterWsjf` | noterWsjf |
| Retirer | DELETE `/initiatives/{source}/dependances/{cible}` | `POST /commandes/retirerDependance` | retirerDependance |
| Geste | POST `/initiatives/{id}/changer-etape` | `POST /commandes/changerEtapeInitiative` | changerEtapeInitiative |
| Geste | POST `/initiatives/{id}/classer` | `POST /commandes/classerInitiative` | classerInitiative |
| Geste | POST `/initiatives/{id}/demander-avis-architecture` | `POST /commandes/demanderAvisArchitecture` | demanderAvisArchitecture |
| Geste | POST `/initiatives/{id}/lier` | `POST /commandes/lierInitiative` | lierInitiative |
| Geste | POST `/initiatives/{id}/marquer-livree` | `POST /commandes/marquerInitiativeLivree` | marquerInitiativeLivree |
| Geste | POST `/initiatives/{id}/portes/{porte}/attendus/{code}/renseigner` | `POST /commandes/renseignerAttendu` | renseignerAttendu |
| Geste | POST `/initiatives/{id}/portes/{porte}/planifier` | `POST /commandes/planifierPorte` | planifierPorte |
| Geste | POST `/initiatives/{id}/portes/{porte}/proposer` | `POST /commandes/proposerPorte` | proposerPorte |
| Geste | POST `/initiatives/{id}/proposer-complexite` | `POST /commandes/proposerComplexite` | proposerComplexite |
| Geste | POST `/initiatives/{id}/rattacher-portefeuille` | `POST /commandes/rattacherInitiative` | rattacherInitiative |
| Geste | POST `/initiatives/{id}/renseigner-valeur` | `POST /commandes/renseignerValeur` | renseignerValeur |
| Geste | POST `/initiatives/{id}/repondre-qualification` | `POST /commandes/repondreQualification` | repondreQualification |
| Geste | POST `/initiatives/{id}/valider-complexite` | `POST /commandes/validerComplexite` | validerComplexite |
| Geste | POST `/initiatives/{initiative}/abandonner` | `POST /commandes/abandonnerInitiative` | abandonnerInitiative |
| Geste | POST `/initiatives/{initiative}/affecter-equipe` | `POST /commandes/affecterEquipeInitiative` | affecterEquipeInitiative |
| Geste | POST `/initiatives/{initiative}/generer-brouillon-adr` | `POST /commandes/genererBrouillonAdr` | genererBrouillonAdr |
| Geste | POST `/initiatives/{initiative}/generer-dossier` | `POST /commandes/genererDossier` | genererDossier |
| Geste | POST `/initiatives/{initiative}/portes/{porte}/preparer-dossier` | `POST /commandes/preparerDossierPorte` | preparerDossierPorte |
| Geste | POST `/initiatives/{initiative}/proposer-decisions-comparables` | `POST /commandes/proposerDecisionsComparables` | proposerDecisionsComparables |
| Geste | POST `/initiatives/{initiative}/reactiver` | `POST /commandes/reactiverInitiative` | reactiverInitiative |
| Geste | POST `/initiatives/{initiative}/schemas/{niveau}/generer` | `POST /commandes/genererSchema` | genererSchema |
| Geste | POST `/initiatives/{initiative}/schemas/{niveau}/regenerer` | `POST /commandes/regenererSchema` | regenererSchema |

## `/lots` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Modifier | PATCH `/lots/{lot}` | `POST /commandes/modifierLot` | modifierLot |
| Retirer | DELETE `/lots/{lot}` | `POST /commandes/supprimerLot` | supprimerLot |
| Geste | POST `/lots/{lot}/changer-statut` | `POST /commandes/changerStatutLot` | changerStatutLot |

## `/lots-ecriture` (4)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/lots-ecriture` | `POST /commandes/creerLot` | creerLot |
| Geste | POST `/lots-ecriture/{id}/appliquer` | `POST /commandes/appliquerLot` | appliquerLot |
| Geste | POST `/lots-ecriture/{id}/refuser` | `POST /commandes/refuserLot` | refuserLot |
| Geste | POST `/lots-ecriture/{id}/valider` | `POST /commandes/validerLot` | validerLot |

## `/nc` (7)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/nc` | `POST /commandes/ouvrirNc` | ouvrirNc |
| Geste | POST `/nc/{nc}/accepter-par-adr` | `POST /commandes/accepterNcParAdr` | accepterNcParAdr |
| Geste | POST `/nc/{nc}/lever` | `POST /commandes/leverNc` | leverNc |
| Geste | POST `/nc/{nc}/lever-comite` | `POST /commandes/leverNcComite` | leverNcComite |
| Geste | POST `/nc/{nc}/rattacher-a-gap` | `POST /commandes/rattacherNcAGap` | rattacherNcAGap |
| Geste | POST `/nc/{nc}/requalifier` | `POST /commandes/requalifierNc` | requalifierNc |
| Geste | POST `/nc/ouvrir-comite` | `POST /commandes/ouvrirNcComite` | ouvrirNcComite |

## `/notation` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Modifier | PATCH `/notation/seuils` | `POST /commandes/modifierSeuilsNotation` | modifierSeuilsNotation |
| Geste | POST `/notation/demander-propositions` | `POST /commandes/demanderPropositionsNotation` | demanderPropositionsNotation |
| Geste | POST `/notation/exporter` | `POST /commandes/exporterNotationParc` | exporterNotationParc |

## `/notifications` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Modifier | PATCH `/notifications/configuration` | `POST /commandes/configurerNotifications` | configurerNotifications |
| Modifier | PATCH `/notifications/preferences` | `POST /commandes/definirPreferencesNotifications` | definirPreferencesNotifications |
| Geste | POST `/notifications/envoyer-alertes` | `POST /commandes/envoyerAlertes` | envoyerAlertes |

## `/objets` (3)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/objets/{id}/commentaires` | `POST /commandes/ajouterCommentaire` | ajouterCommentaire |
| Modifier | PATCH `/objets/{id}` | `POST /commandes/modifierObjet` | modifierObjet |
| Geste | POST `/objets/{id}/changer-statut` | `POST /commandes/changerStatut` | changerStatut |

## `/portefeuilles` (2)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/portefeuilles` | `POST /commandes/creerPortefeuille` | creerPortefeuille |
| Modifier | PATCH `/portefeuilles/{code}` | `POST /commandes/modifierPortefeuille` | modifierPortefeuille |

## `/referentiel` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/referentiel/exporter` | `POST /commandes/exporterReferentiel` | exporterReferentiel |

## `/regles` (2)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/regles` | `POST /commandes/creerRegle` | creerRegle |
| Modifier | PATCH `/regles/{id}` | `POST /commandes/modifierRegle` | modifierRegle |

## `/releases` (6)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/releases` | `POST /commandes/ajouterRelease` | ajouterRelease |
| Modifier | PATCH `/releases/{release}` | `POST /commandes/modifierRelease` | modifierRelease |
| Retirer | DELETE `/releases/{release}` | `POST /commandes/retirerRelease` | retirerRelease |
| Geste | POST `/releases/{release}/decider` | `POST /commandes/deciderRelease` | deciderRelease |
| Geste | POST `/releases/{release}/inscrire` | `POST /commandes/inscrireRelease` | inscrireRelease |
| Geste | POST `/releases/{release}/retirer-inscription` | `POST /commandes/retirerInscription` | retirerInscription |

## `/revues` (8)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/revues` | `POST /commandes/planifierRevue` | planifierRevue |
| Geste | POST `/revues/{revue}/appliquer-issues` | `POST /commandes/appliquerIssuesRetenues` | appliquerIssuesRetenues |
| Geste | POST `/revues/{revue}/clore` | `POST /commandes/cloreRevue` | cloreRevue |
| Geste | POST `/revues/{revue}/proposer-issues` | `POST /commandes/proposerIssuesDepuisTranscription` | proposerIssuesDepuisTranscription |
| Geste | POST `/revues/{revue}/proposer-ordre-du-jour` | `POST /commandes/proposerOrdreDuJour` | proposerOrdreDuJour |
| Geste | POST `/revues/{revue}/rediger-compte-rendu` | `POST /commandes/redigerCompteRendu` | redigerCompteRendu |
| Geste | POST `/revues/{revue}/valider-ordre-du-jour` | `POST /commandes/validerOrdreDuJour` | validerOrdreDuJour |
| Geste | POST `/revues/{revue}/valider-propositions` | `POST /commandes/validerPropositionsRevue` | validerPropositionsRevue |

## `/roadmap` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/roadmap/exporter` | `POST /commandes/exporterRoadmap` | exporterRoadmap |

## `/slides` (13)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/slides/applications/exporter` | `POST /commandes/exporterSlideApplications` | exporterSlideApplications |
| Geste | POST `/slides/budget/exporter` | `POST /commandes/exporterSlideBudget` | exporterSlideBudget |
| Geste | POST `/slides/capacites/exporter` | `POST /commandes/exporterSlideCapacites` | exporterSlideCapacites |
| Geste | POST `/slides/cout-equipes/exporter` | `POST /commandes/exporterSlideCoutEquipes` | exporterSlideCoutEquipes |
| Geste | POST `/slides/decisions/exporter` | `POST /commandes/exporterSlideDecisions` | exporterSlideDecisions |
| Geste | POST `/slides/enjeux/exporter` | `POST /commandes/exporterSlideEnjeux` | exporterSlideEnjeux |
| Geste | POST `/slides/equipes/exporter` | `POST /commandes/exporterSlideEquipes` | exporterSlideEquipes |
| Geste | POST `/slides/gantt/exporter` | `POST /commandes/exporterSlideGantt` | exporterSlideGantt |
| Geste | POST `/slides/gaps/exporter` | `POST /commandes/exporterSlideGaps` | exporterSlideGaps |
| Geste | POST `/slides/instances/exporter` | `POST /commandes/exporterSlideInstance` | exporterSlideInstance |
| Geste | POST `/slides/lots/exporter` | `POST /commandes/exporterSlideLots` | exporterSlideLots |
| Geste | POST `/slides/regles-ecart/exporter` | `POST /commandes/exporterSlideReglesEcart` | exporterSlideReglesEcart |
| Geste | POST `/slides/time/exporter` | `POST /commandes/exporterSlideTime` | exporterSlideTime |

## `/tags` (1)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Geste | POST `/tags/transformer` | `POST /commandes/transformerTags` | transformerTags |

## `/technologies` (7)

| Type | Nouveau chemin | Ancien chemin | Opération |
| --- | --- | --- | --- |
| Créer | POST `/technologies` | `POST /commandes/creerTechnologie` | creerTechnologie |
| Créer | POST `/technologies/{id}/versions` | `POST /commandes/enregistrerVersion` | enregistrerVersion |
| Modifier | PATCH `/technologies/{id}` | `POST /commandes/modifierTechnologie` | modifierTechnologie |
| Modifier | PATCH `/technologies/{id}/versions/{cycle}` | `POST /commandes/positionnerVersion` | positionnerVersion |
| Retirer | DELETE `/technologies/{id}/versions/{cycle}` | `POST /commandes/retirerVersion` | retirerVersion |
| Geste | POST `/technologies/{id}/rattacher` | `POST /commandes/rattacherTechnologie` | rattacherTechnologie |
| Geste | POST `/technologies/synchroniser` | `POST /commandes/synchroniserTechnologies` | synchroniserTechnologies |
