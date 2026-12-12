# Annexe — État des lieux des droits, route par route

**Rattachée à** : [catalogue-api-tools.md](catalogue-api-tools.md) · **Date** : 12 décembre 2026 · **Base** : `epic/UX-E05-refonte-adherences` (commit `50c12d03`)

## Ce qui n'est pas vérifié

- La colonne « Propriété vérifiée » est **déduite du code, fichier par fichier** : elle dit si le fichier du cas d'usage contient un contrôle « le porteur seulement sur ses initiatives ». Quatre lignes ont été **essayées** sur un serveur de test (deux porteurs, une initiative) et le disent. Les autres « oui » n'ont pas été essayés un par un.
- Le serveur MCP de lecture (processus séparé) et les outils du chat ne sont pas des routes : ils sont décrits dans la LLD (§ 1.3 et 1.4), pas ici.
- Les routes montées seulement quand `CADRE_MCP_ECRITURE=actif` (`/mcp`) ne figurent pas dans la liste.

## Comment la liste a été faite

1. **Les routes** : liste réelle de Fastify (`printRoutes`) sur un serveur de test : **335 routes** (115 GET, 217 POST, 1 PUT, 1 PATCH, 1 DELETE). Chaque route a été reliée au cas d'usage qu'elle appelle en lisant `packages/api/src/*.ts`.
2. **L'action contrôlée** : chaque cas d'usage (333) a été appelé avec une personne **connectée mais sans rôle**. Le journal des refus donne l'action contrôlée. Résultat : 296 cas d'usage refusent tout de suite, et l'action contrôlée porte **toujours le nom du cas d'usage**. Les 37 autres contrôlent d'abord le format de l'identifiant (refus `validation`), puis appellent `autoriser` avec leur propre nom (lu dans le code).
3. **Les rôles** : ceux de la matrice `PERMISSIONS` (`packages/application/src/securite/permissions.ts`) pour cette action.

Rôles : **A** architecte, **D** décideur, **P** porteur, **L** lecteur, **R** responsable de la production. « tous » = A D P L R. « connectés » = toute personne connectée, même sans rôle (idéation). Le « directeur hors DSI » n'est pas un rôle : c'est un profil du Flash (un lecteur qui a des directions dans `parametrage/perimetres.yaml`) ; il a les droits d'un lecteur.

## Les contrôles avant la route (pour toutes)

| Contrôle | Où | Effet |
| --- | --- | --- |
| Jeton | `serveur.ts`, hook `onRequest` | Sans jeton ou jeton invalide : **401** `non_authentifie`. Seule `/sante` est publique. Échecs comptés par IP (429 au-delà). |
| Domaine de l'adresse | `serveur.ts` | Adresse hors des domaines du client : **403** `domaine_non_autorise`. |
| Aucun rôle Cadre | `serveur.ts`, `routes-sans-role.ts` | **403** `aucun_role`, sauf `/moi` et les routes de l'idéation. |
| Rôle | chaque cas d'usage, `autoriser()` | **403** `non_autorise` (avec le nom de l'action), refus journalisé. |
| Propriété | certains cas d'usage | Un porteur n'agit que sur ses initiatives (il en est porteur ou créateur) : **403** `non_autorise` sinon. |
| Périmètre de portefeuille | nulle part | **Non codé.** Décision du porteur du 12 décembre (modification et détail filtrés, roadmap complète) : TECH-E02-F05, étape 2. |

## Fichier `packages/api/src/chat.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| GET | `/chat/etat` | `lireEtatChat` | tous |  |
| GET | `/chat/conversations` | `listerConversations` | tous |  |
| GET | `/chat/conversations/:id` | `lireConversation` | tous |  |
| GET | `/chat/conversations/:id/propositions/:proposition/lignes` | `lireLignesMasse` | tous |  |
| GET | `/chat/conversations/:id/propositions/:proposition/arbitrage.xlsx` | `telechargerArbitrage` | tous |  |
| POST | `/commandes/creerConversation` | `creerConversation` | tous |  |
| POST | `/commandes/supprimerConversation` | `supprimerConversation` | tous |  |
| POST | `/commandes/deposerFichierChat` | `deposerFichierChat` | A D P | oui |
| POST | `/commandes/retirerFichierChat` | `retirerFichierChat` | A D P | sa conversation ; chaque commande revérifie |
| POST | `/commandes/confirmerProposition` | `confirmerProposition` | A P | sa conversation ; chaque commande revérifie |
| POST | `/commandes/confirmerModification` | `confirmerModification` | A D P | sa conversation ; chaque commande revérifie |
| POST | `/commandes/confirmerMasse` | `confirmerMasse` | A D P | sa conversation ; chaque commande revérifie |
| POST | `/commandes/reprendreMasse` | `reprendreMasse` | A D P | sa conversation ; chaque commande revérifie |
| POST | `/commandes/arreterMasse` | `arreterMasse` | A D P | sa conversation ; chaque commande revérifie |
| POST | `/commandes/annulerProposition` | `annulerProposition` | tous |  |
| POST | `/commandes/modifierProposition` | `modifierProposition` | A P | sa conversation ; chaque commande revérifie |
| POST | `/chat/messages` | `envoyerMessage` | tous |  |

## Fichier `packages/api/src/routes-budget.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| GET | `/budget/exercices` | `listerExercices` | tous |  |
| GET | `/budget/exercices/:id` | `lireExercice` | tous |  |
| POST | `/commandes/creerExercice` | `creerExercice` | A D |  |
| POST | `/commandes/definirParametresExercice` | `definirParametresExercice` | A D |  |
| POST | `/commandes/definirParametresPortefeuilleExercice` | `definirParametresPortefeuilleExercice` | A D |  |
| POST | `/commandes/definirFonctionTransverse` | `definirFonctionTransverse` | A D |  |
| GET | `/budget/exercices/:id/montants` | `listerMontantsExercice` | tous |  |
| GET | `/budget/initiatives/:id/montants` | `lireMontantsInitiative` | tous |  |
| POST | `/commandes/definirSousEnveloppes` | `definirSousEnveloppes` | A P | oui |
| POST | `/commandes/definirRunInitiative` | `definirRunInitiative` | A P | oui |
| POST | `/commandes/definirDemarrage` | `definirDemarrage` | A P | oui |
| POST | `/commandes/retenirInitiative` | `retenirInitiative` | A D |  |
| POST | `/commandes/definirEtalement` | `definirEtalement` | A D |  |
| POST | `/commandes/acterAjustement` | `acterAjustement` | A D |  |
| POST | `/commandes/definirAnnotationArbitrage` | `definirAnnotationArbitrage` | A D P | oui |
| GET | `/budget/initiatives/:id/apercu-arbitrage` | `previsualiserArbitrage` | tous |  |
| POST | `/commandes/reviserResteAFaire` | `reviserResteAFaire` | A D P | oui |
| GET | `/budget/initiatives/:id/reste-a-faire` | `previsualiserResteAFaire` | tous |  |
| GET | `/budget/initiatives/:id/fiche-arbitrage` | `lireFicheArbitrage` | tous |  |
| POST | `/commandes/definirStatutBudget` | `definirStatutBudget` | A D |  |
| POST | `/commandes/definirTransversesInitiative` | `definirTransversesInitiative` | A P | oui |
| GET | `/budget/exercices/:id/campagnes` | `listerCampagnes` | tous |  |
| GET | `/budget/exercices/:id/reprise-engagees` | `listerRepriseEngagees` | tous |  |
| POST | `/commandes/ouvrirCampagne` | `ouvrirCampagne` | A D |  |
| POST | `/commandes/modifierCampagne` | `modifierCampagne` | A D |  |
| POST | `/commandes/ajouterPortefeuilleACampagne` | `ajouterPortefeuilleACampagne` | A D |  |
| POST | `/commandes/annulerOuvertureCampagne` | `annulerOuvertureCampagne` | A D |  |
| POST | `/commandes/rouvrirCampagne` | `rouvrirCampagne` | A D |  |
| POST | `/commandes/retenirDansCampagne` | `retenirDansCampagne` | A D |  |
| POST | `/commandes/retirerDeCampagne` | `retirerDeCampagne` | A D |  |
| POST | `/commandes/reprendreEngagees` | `reprendreEngagees` | A D |  |
| GET | `/budget/exercices/:id/historique` | `listerHistoriqueExercice` | tous |  |
| GET | `/budget/exercices/:id/snapshots` | `listerSnapshots` | tous |  |
| GET | `/budget/exercices/:id/arbitrages` | `listerArbitragesBudgetaires` | tous |  |
| GET | `/budget/snapshots/:id/comparaison` | `comparerSnapshot` | tous |  |
| GET | `/budget/snapshots/:id/acte` | `previsualiserActe` | tous |  |
| POST | `/commandes/prendreSnapshot` | `prendreSnapshot` | A D P | sans objet (décision porteur : pas de droits fins) |
| POST | `/commandes/acterSnapshot` | `acterSnapshot` | A D P | sans objet (décision porteur : pas de droits fins) |
| GET | `/budget/exercices/:id/syntheses-campagnes` | `listerSynthesesCampagnes` | tous |  |
| GET | `/budget/campagnes/:id/grille` | `lireGrilleCampagne` | tous |  |
| GET | `/budget/campagnes/:id/cout-valeur` | `lireCoutValeurCampagne` | tous |  |
| GET | `/budget/campagnes/:id/synthese` | `lireSyntheseCampagne` | tous |  |
| POST | `/commandes/cloturerCampagne` | `cloturerCampagne` | A D |  |
| POST | `/commandes/cloturerExercice` | `cloturerExercice` | A D |  |
| GET | `/budget/campagnes/:id/cloture` | `previsualiserCloture` | tous |  |
| GET | `/budget/exercices/:id/apercu-ouverture` | `previsualiserOuvertureCampagne` | tous |  |
| POST | `/commandes/arbitrerInitiatives` | `arbitrerInitiatives` | A P | oui |
| GET | `/budget/exercices/:id/roadmap` | `lireRoadmapCampagne` | tous |  |
| GET | `/budget/exercices/:id/roadmap-budget` | `lireRoadmapBudget` | tous |  |
| GET | `/budget/exercices/:id/roadmap-capacitaire` | `lireRoadmapCapacitaire` | tous |  |
| POST | `/commandes/proposerLissageCampagne` | `proposerLissageCampagne` | A |  |
| POST | `/commandes/appliquerLissageCampagne` | `appliquerLissageCampagne` | A |  |
| GET | `/budget/exercices/:id/passage` | `previsualiserPassageExercice` | tous |  |
| POST | `/commandes/ouvrirExerciceSuivant` | `ouvrirExerciceSuivant` | A |  |

## Fichier `packages/api/src/routes-enjeux-tags.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| GET | `/enjeux-servis` | `enjeuxServis` | tous |  |
| GET | `/tags/parc` | `parcTags` | tous |  |
| POST | `/commandes/transformerTags` | `transformerTags` | A |  |
| POST | `/exports/liste` | `exporterListe` | tous |  |

## Fichier `packages/api/src/routes-evaluations.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| POST | `/commandes/noterArchitecture` | `noterArchitecture` | A |  |
| POST | `/commandes/evaluerFamilles` | `evaluerFamilles` | A |  |
| GET | `/applications/:id/architecture` | `lireNoteArchitecture` | tous |  |
| POST | `/commandes/lancerEvaluation` | `lancerEvaluation` | A |  |
| POST | `/commandes/modifierGraphe` | `modifierGraphe` | A |  |
| POST | `/commandes/importerGrapheMarkdown` | `importerGrapheMarkdown` | A |  |
| POST | `/commandes/trancherContradiction` | `trancherContradiction` | A |  |
| POST | `/commandes/validerGraphe` | `validerGraphe` | A |  |
| POST | `/commandes/enregistrerVerdict` | `enregistrerVerdict` | A |  |
| POST | `/commandes/creerNcDepuisEvaluation` | `creerNcDepuisEvaluation` | A |  |
| POST | `/commandes/redigerAdrEvaluation` | `redigerAdrEvaluation` | A |  |
| POST | `/commandes/validerEvaluation` | `validerEvaluation` | A |  |
| POST | `/commandes/telechargerSchemaEvaluation` | `telechargerSchemaEvaluation` | tous |  |
| POST | `/commandes/proposerVerdicts` | `proposerVerdicts` | A |  |
| POST | `/commandes/retenirVerdictsProposes` | `retenirVerdictsProposes` | A |  |
| POST | `/commandes/ecarterVerdictPropose` | `ecarterVerdictPropose` | A |  |
| GET | `/evaluations/:id` | `lireEvaluation` | tous |  |
| GET | `/applications/:id/evaluations/onglet` | `lireOngletEvaluations` | tous |  |
| GET | `/applications/:id/evaluations` | `listerEvaluations` | tous |  |

## Fichier `packages/api/src/routes-idees.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| GET | `/idees` | `listerIdees` | connectés (même sans rôle) |  |
| GET | `/idees/enjeux` | `enjeuxPourIdees` | connectés (même sans rôle) |  |
| GET | `/idees/matcher` | `piocherIdees` | connectés (même sans rôle) |  |
| GET | `/idees/mes-matchs` | `mesMatchs` | connectés (même sans rôle) |  |
| GET | `/idees/:id` | `lireIdee` | connectés (même sans rôle) |  |
| GET | `/idees/:id/documents` | `lireDocumentIdee` | connectés (même sans rôle) |  |
| POST | `/commandes/deposerIdee` | `deposerIdee` | connectés (même sans rôle) |  |
| POST | `/commandes/modifierIdee` | `modifierIdee` | connectés (même sans rôle) |  |
| POST | `/commandes/joindreDocumentIdee` | `joindreDocumentIdee` | connectés (même sans rôle) |  |
| POST | `/commandes/soutenirIdee` | `soutenirIdee` | connectés (même sans rôle) |  |
| POST | `/commandes/passerIdee` | `passerIdee` | connectés (même sans rôle) |  |
| POST | `/commandes/commenterIdee` | `commenterIdee` | connectés (même sans rôle) |  |
| POST | `/commandes/incorporerIdee` | `incorporerIdee` | A D P | oui |
| POST | `/commandes/ecarterIdee` | `ecarterIdee` | A D P | oui |
| POST | `/commandes/remettreALEtude` | `remettreALEtude` | A D P | oui |
| POST | `/commandes/archiverIdees` | `archiverIdees` | A |  |
| POST | `/commandes/restaurerIdee` | `restaurerIdee` | A |  |
| POST | `/commandes/supprimerIdee` | `supprimerIdee` | A |  |
| GET | `/parametrage/idees` | `lireParametrageIdees` | A |  |
| POST | `/commandes/modifierParametrageIdees` | `modifierParametrageIdees` | A |  |

## Fichier `packages/api/src/routes-lots.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| POST | `/commandes/creerLot` | `creerLot` | A P | oui |
| POST | `/commandes/validerLot` | `validerLot` | A P | oui |
| POST | `/commandes/refuserLot` | `refuserLot` | A P | oui |
| POST | `/commandes/appliquerLot` | `appliquerLot` | A P | oui |
| GET | `/lots-ecriture` | `listerLotsEcriture` | A P | oui |
| GET | `/lots-ecriture/:id` | `lireLot` | A P | oui |

## Fichier `packages/api/src/routes-mep.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| GET | `/objets/:initiative/mises-en-production` | `lireMisesEnProduction` | tous |  |
| GET | `/instances/:seance/mises-en-production` | `lireComiteMep` | tous |  |
| POST | `/commandes/definirDocumentGouvernance` | `definirDocumentGouvernance` | A P | oui |
| POST | `/commandes/ajouterRelease` | `ajouterRelease` | A P | oui |
| POST | `/commandes/modifierRelease` | `modifierRelease` | A P | oui |
| POST | `/commandes/retirerRelease` | `retirerRelease` | A P | oui |
| POST | `/commandes/inscrireRelease` | `inscrireRelease` | A R |  |
| POST | `/commandes/retirerInscription` | `retirerInscription` | A R |  |
| POST | `/commandes/deciderRelease` | `deciderRelease` | R |  |
| POST | `/commandes/requalifierNc` | `requalifierNc` | R |  |
| POST | `/commandes/ouvrirNcComite` | `ouvrirNcComite` | R |  |
| POST | `/commandes/leverNcComite` | `leverNcComite` | R |  |

## Fichier `packages/api/src/routes-notation.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| POST | `/commandes/renseignerCriteres` | `renseignerCriteres` | A |  |
| POST | `/commandes/retenirNotes` | `retenirNotes` | A |  |
| POST | `/commandes/noterApplication` | `noterApplication` | A |  |
| POST | `/commandes/marquerNotationRevue` | `marquerNotationRevue` | A |  |
| POST | `/commandes/modifierSeuilsNotation` | `modifierSeuilsNotation` | A |  |
| POST | `/commandes/demanderPropositionsNotation` | `demanderPropositionsNotation` | A |  |
| POST | `/commandes/retenirPropositionsNotation` | `retenirPropositionsNotation` | A |  |
| POST | `/commandes/ecarterPropositionNotation` | `ecarterPropositionNotation` | A |  |
| POST | `/commandes/exporterNotationParc` | `exporterNotationParc` | tous |  |
| POST | `/commandes/previsualiserImportNotation` | `previsualiserImportNotation` | A |  |
| POST | `/commandes/appliquerImportNotation` | `appliquerImportNotation` | A |  |
| GET | `/applications/:id/notation` | `lireNotationApplication` | tous |  |
| GET | `/notation/parc` | `lireNotationParc` | tous |  |
| GET | `/notation/carte-time` | `lireCarteTime` | tous |  |
| GET | `/applications/:id/notation/onglet` | `lireOngletNotation` | tous |  |
| GET | `/applications/:id/notation/synthese` | `lireSyntheseNotation` | tous |  |
| GET | `/applications/:id/notation/apercu` | `apercuNotation` | tous |  |
| GET | `/parametrage/notation` | `lireSeuilsNotation` | tous |  |
| GET | `/parametrage/notation/ecran` | `lireEcranSeuils` | tous |  |
| GET | `/parametrage/notation/apercu` | `apercuSeuilsNotation` | tous |  |

## Fichier `packages/api/src/routes-personnes.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| GET | `/parametrage/personnes/acces` | (accesPersonnes) | — |  |
| GET | `/parametrage/personnes` | `listerPersonnes` | A |  |
| POST | `/parametrage/personnes` | `inviterPersonne` | A |  |
| PATCH | `/parametrage/personnes/:id` | `changerRolePersonne` | A |  |
| DELETE | `/parametrage/personnes/:id` | `retirerAccesPersonne` | A |  |

## Fichier `packages/api/src/routes-technologies.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| POST | `/commandes/creerTechnologie` | `creerTechnologie` | A |  |
| POST | `/commandes/modifierTechnologie` | `modifierTechnologie` | A |  |
| POST | `/commandes/rattacherTechnologie` | `rattacherTechnologie` | A |  |
| POST | `/commandes/enregistrerVersion` | `enregistrerVersion` | A |  |
| POST | `/commandes/positionnerVersion` | `positionnerVersion` | A |  |
| POST | `/commandes/retirerVersion` | `retirerVersion` | A |  |
| POST | `/commandes/synchroniserTechnologies` | `synchroniserTechnologies` | A |  |
| GET | `/technologies/ecran` | `lireEcranTechnologies` | tous |  |
| GET | `/technologies/produits` | `rechercherProduitsEndoflife` | tous |  |
| GET | `/technologies/synchronisation` | `lireSynchronisationTechnologies` | tous |  |
| GET | `/technologies` | `lireCatalogueTechnologies` | tous |  |
| GET | `/technologies/:id` | `lireTechnologie` | tous |  |
| GET | `/applications/:id/correspondances-stack` | `lireCorrespondancesStack` | tous |  |

## Fichier `packages/api/src/routes-valeur.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| POST | `/commandes/noterValeur` | `noterValeur` | A P | oui (essayé : 403 pour un autre porteur) |
| GET | `/objets/:id/valeur/apercu` | `apercuValeur` | tous |  |
| GET | `/objets/:id/decision/gestes` | `lireGestesDecision` | tous |  |

## Fichier `packages/api/src/routes.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| POST | `/commandes/reindexer` | `reindexer` | A |  |
| GET | `/observabilite/sante` | `lireSante` | A |  |
| GET | `/licence` | `lireLicence` | A |  |
| POST | `/commandes/exporterReferentiel` | `exporterReferentiel` | A |  |
| POST | `/commandes/changerStatut` | `changerStatut` | A |  |
| POST | `/commandes/gererLien` | `gererLien` | A P | oui |
| POST | `/commandes/modifierObjet` | `modifierObjet` | A P | oui |
| POST | `/commandes/rattacherInitiative` | `rattacherInitiative` | A P | oui |
| POST | `/commandes/ajouterLot` | `ajouterLot` | A P | oui |
| POST | `/commandes/modifierLot` | `modifierLot` | A P | oui |
| POST | `/commandes/changerStatutLot` | `changerStatutLot` | A P | oui |
| POST | `/commandes/supprimerLot` | `supprimerLot` | A P | oui |
| POST | `/commandes/creerPortefeuille` | `creerPortefeuille` | A |  |
| POST | `/commandes/modifierPortefeuille` | `modifierPortefeuille` | A |  |
| POST | `/commandes/creerEquipe` | `creerEquipe` | A |  |
| POST | `/commandes/modifierEquipe` | `modifierEquipe` | A |  |
| POST | `/commandes/affecterEquipeInitiative` | `affecterEquipeInitiative` | A P | oui |
| POST | `/commandes/rattacherEquipe` | `rattacherEquipe` | A |  |
| GET | `/equipes` | `lireEquipes` | tous |  |
| GET | `/equipes/ecart` | `lireEcartEquipes` | tous |  |
| GET | `/equipes/ecart/apercu` | `apercuEcartEquipes` | tous |  |
| GET | `/equipes/apercu-cout` | `apercuCoutEquipe` | tous |  |
| GET | `/portefeuilles` | `lirePortefeuilles` | tous |  |
| GET | `/objets/:id/alertes` | `alertesInitiative` | tous |  |
| GET | `/objets/:id/lots` | `lireLotsInitiative` | tous |  |
| GET | `/lots` | `listerLots` | tous |  |
| POST | `/commandes/declarerDependance` | `declarerDependance` | A P | oui |
| POST | `/commandes/retirerDependance` | `retirerDependance` | A P | oui |
| GET | `/objets/:id/dependances` | `lireDependancesInitiative` | tous |  |
| GET | `/dependances/non-tenues` | `lireDependancesNonTenues` | tous |  |
| GET | `/objets/:id/validation` | `lireValidation` | tous |  |
| POST | `/commandes/planifierPorte` | `planifierPorte` | A P | oui |
| POST | `/commandes/renseignerAttendu` | `renseignerAttendu` | A P | oui |
| POST | `/commandes/proposerComplexite` | `proposerComplexite` | A P | oui |
| POST | `/commandes/validerComplexite` | `validerComplexite` | A P | oui |
| POST | `/commandes/proposerPorte` | `proposerPorte` | A |  |
| POST | `/commandes/demanderAvisArchitecture` | `demanderAvisArchitecture` | A P | oui |
| POST | `/commandes/preparerDossierPorte` | `preparerDossierPorte` | A P | oui |
| POST | `/commandes/marquerInitiativeLivree` | `marquerInitiativeLivree` | A |  |
| POST | `/commandes/definirPriorite` | `definirPriorite` | A P | oui |
| POST | `/commandes/noterWsjf` | `noterWsjf` | A P | oui |
| POST | `/commandes/qualifierAdherence` | `qualifierAdherence` | A P | oui |
| POST | `/commandes/abandonnerInitiative` | `abandonnerInitiative` | A |  |
| POST | `/commandes/reactiverInitiative` | `reactiverInitiative` | A |  |
| POST | `/commandes/proposerQualificationAdherence` | `proposerQualificationAdherence` | A P | oui |
| POST | `/commandes/genererNoteArbitrage` | `genererNoteArbitrage` | A |  |
| GET | `/adherences/matrice` | `lireMatriceAdherences` | tous |  |
| GET | `/adherences/ordre` | `lireOrdreConstruction` | tous |  |
| GET | `/adherences` | `lireAdherences` | tous |  |
| GET | `/adherences/parametrage` | `lireParametrageAdherences` | tous |  |
| GET | `/roadmap/vues` | `lireRoadmapVues` | tous |  |
| POST | `/commandes/exporterRoadmap` | `exporterRoadmap` | tous |  |
| POST | `/commandes/exporterSlideCoutEquipes` | `exporterSlideCoutEquipes` | tous |  |
| POST | `/commandes/exporterSlideBudget` | `exporterSlideBudget` | tous |  |
| POST | `/commandes/exporterSlideGaps` | `exporterSlideGaps` | tous |  |
| POST | `/commandes/exporterSlideApplications` | `exporterSlideApplications` | tous |  |
| POST | `/commandes/exporterSlideReglesEcart` | `exporterSlideReglesEcart` | tous |  |
| POST | `/commandes/exporterSlideTime` | `exporterSlideTime` | tous |  |
| POST | `/commandes/exporterSlideInstance` | `exporterSlideInstance` | tous |  |
| POST | `/commandes/exporterSlideEquipes` | `exporterSlideEquipes` | tous |  |
| POST | `/commandes/exporterSlideCapacites` | `exporterSlideCapacites` | tous |  |
| POST | `/commandes/exporterSlideLots` | `exporterSlideLots` | tous |  |
| POST | `/commandes/exporterSlideDecisions` | `exporterSlideDecisions` | tous |  |
| POST | `/commandes/exporterSlideGantt` | `exporterSlideGantt` | tous |  |
| POST | `/commandes/exporterSlideEnjeux` | `exporterSlideEnjeux` | tous |  |
| POST | `/commandes/ajouterCommentaire` | `ajouterCommentaire` | A D P | sans objet (ouvert à tous sauf lecteur, voulu) |
| POST | `/commandes/joindreDocument` | `joindreDocument` | A P | **NON** (essayé : 200 pour un autre porteur ; tout objet existant) |
| GET | `/objets/:id/documents` | `telechargerPieceJointe` | tous |  |
| POST | `/commandes/redigerBrouillonDecision` | `redigerBrouillonDecision` | A |  |
| POST | `/commandes/proposerArbitrage` | `proposerArbitrage` | A |  |
| POST | `/commandes/soumettreDecision` | `soumettreDecision` | A |  |
| POST | `/commandes/desinscrireAdr` | `desinscrireAdr` | A |  |
| POST | `/commandes/inscrireAdrARevue` | `inscrireAdrARevue` | A |  |
| POST | `/commandes/deciderAdr` | `deciderAdr` | D |  |
| POST | `/commandes/gererTacheAdr` | `gererTacheAdr` | A D |  |
| POST | `/commandes/genererSlideDecision` | `genererSlideDecision` | A |  |
| POST | `/commandes/genererPackRevue` | `genererPackRevue` | A |  |
| POST | `/commandes/remplacerAdr` | `remplacerAdr` | A |  |
| POST | `/commandes/envoyerAlertes` | `envoyerAlertes` | A |  |
| POST | `/commandes/configurerNotifications` | `configurerNotifications` | A |  |
| POST | `/commandes/definirPreferencesNotifications` | `definirPreferencesNotifications` | tous |  |
| GET | `/notifications/reglages` | `lireReglagesNotifications` | A |  |
| GET | `/notifications/preferences` | `lirePreferencesNotifications` | tous |  |
| GET | `/extensions` | `lireExtensions` | tous |  |
| GET | `/agenda` | `lireAgenda` | tous |  |
| GET | `/agenda/echeances` | `lireEcheancesInstances` | tous |  |
| GET | `/decisions/:id/alertes` | `lireAlertesDecision` | tous |  |
| POST | `/commandes/planifierRevue` | `planifierRevue` | A |  |
| POST | `/commandes/proposerOrdreDuJour` | `proposerOrdreDuJour` | A |  |
| POST | `/commandes/validerOrdreDuJour` | `validerOrdreDuJour` | A |  |
| POST | `/commandes/cloreRevue` | `cloreRevue` | A |  |
| POST | `/commandes/gererActionRevue` | `gererActionRevue` | A |  |
| POST | `/commandes/redigerCompteRendu` | `redigerCompteRendu` | A |  |
| POST | `/commandes/ouvrirNc` | `ouvrirNc` | A |  |
| POST | `/commandes/accepterNcParAdr` | `accepterNcParAdr` | D |  |
| POST | `/commandes/rattacherNcAGap` | `rattacherNcAGap` | A |  |
| POST | `/commandes/leverNc` | `leverNc` | A |  |
| POST | `/commandes/creerRegle` | `creerRegle` | A |  |
| POST | `/commandes/modifierRegle` | `modifierRegle` | A |  |
| POST | `/commandes/creerGap` | `creerGap` | A |  |
| POST | `/commandes/creerApplication` | `creerApplication` | A |  |
| POST | `/commandes/creerEnjeu` | `creerEnjeu` | A |  |
| POST | `/commandes/ajouterResultatCle` | `ajouterResultatCle` | A |  |
| POST | `/commandes/modifierResultatCle` | `modifierResultatCle` | A |  |
| POST | `/commandes/retirerResultatCle` | `retirerResultatCle` | A |  |
| POST | `/commandes/creerCapacite` | `creerCapacite` | A |  |
| POST | `/commandes/supprimerCapacite` | `supprimerCapacite` | A |  |
| POST | `/commandes/rattacherCapacite` | `rattacherCapacite` | A |  |
| POST | `/commandes/mettreAJourApplication` | `mettreAJourApplication` | A |  |
| GET | `/objets/:id/versions` | `listerVersions` | tous |  |
| GET | `/objets/:id/historique` | `lireHistoriqueObjet` | tous |  |
| GET | `/objets/:id` | `lireFiche` | tous |  |
| GET | `/objets` | `listerObjets` | tous |  |
| GET | `/enjeux/arbre` | `lireArbreEnjeux` | tous |  |
| GET | `/flash` | `flash` | tous |  |
| GET | `/flash-profil` | `flashProfil` | tous |  |
| POST | `/flash-profil/visite` | `noterVisite` | tous |  |
| GET | `/carte-capacites` | `carteCapacites` | tous |  |
| GET | `/matrice-time` | `matriceTime` | tous |  |
| GET | `/matrice-gaps` | `matriceGaps` | tous |  |
| GET | `/decisions-en-attente` | `decisionsEnAttente` | tous |  |
| GET | `/references` | `chercherReferences` | tous |  |
| GET | `/recherche` | `rechercher` | tous |  |
| POST | `/commandes/creerInitiative` | `creerInitiative` | A P | sans objet (création) |
| POST | `/commandes/repondreQualification` | `repondreQualification` | A P | **NON** (essayé : 200 pour un autre porteur) |
| POST | `/commandes/lierInitiative` | `lierInitiative` | A |  |
| POST | `/commandes/evaluerRegle` | `evaluerRegle` | A |  |
| POST | `/commandes/classerInitiative` | `classerInitiative` | A |  |
| POST | `/commandes/changerEtapeInitiative` | `changerEtapeInitiative` | A |  |
| POST | `/commandes/renseignerValeur` | `renseignerValeur` | A P | **NON** (essayé : 200 pour un autre porteur) |
| POST | `/commandes/importerDocuments` | `importerDocuments` | A |  |
| POST | `/commandes/qualifierDepuisEdb` | `qualifierDepuisEdb` | A P | **NON** (lu dans le code, non essayé) |
| POST | `/commandes/genererBrouillonAdr` | `genererBrouillonAdr` | A |  |
| POST | `/commandes/extraireDepuisDocuments` | `extraireDepuisDocuments` | A |  |
| POST | `/commandes/genererSchema` | `genererSchema` | A |  |
| POST | `/commandes/regenererSchema` | `regenererSchema` | A |  |
| GET | `/schemas/:initiative/:niveau` | `lireSchema` | tous |  |
| POST | `/commandes/genererDossier` | `genererDossier` | A |  |
| POST | `/commandes/importerTranscription` | `importerTranscription` | A |  |
| GET | `/instances/:revue/transcription` | `lireTranscriptionRevue` | A D |  |
| GET | `/instances/:revue/invitation` | `lireInvitationRevue` | A |  |
| GET | `/transcriptions/fournisseurs` | `lireFournisseursTranscription` | A |  |
| POST | `/commandes/proposerIssuesDepuisTranscription` | `proposerIssuesDepuisTranscription` | A |  |
| POST | `/commandes/validerPropositionsRevue` | `validerPropositionsRevue` | A |  |
| POST | `/commandes/appliquerIssuesRetenues` | `appliquerIssuesRetenues` | D |  |
| GET | `/instances/:revue/propositions` | `lirePropositionsRevue` | A D |  |
| POST | `/commandes/importerCommentaires` | `importerCommentaires` | A |  |
| GET | `/jurisprudence/:id` | `lireJurisprudence` | tous |  |
| POST | `/commandes/proposerDecisionsComparables` | `proposerDecisionsComparables` | A |  |
| POST | `/commandes/corrigerObjetImporte` | `corrigerObjetImporte` | A |  |
| POST | `/commandes/validerObjetImporte` | `validerObjetImporte` | A |  |
| POST | `/commandes/validerObjetsImportes` | `validerObjetsImportes` | A |  |
| POST | `/commandes/rejeterObjetImporte` | `rejeterObjetImporte` | A |  |
| POST | `/commandes/arbitrerObjetImporteParAdr` | `arbitrerObjetImporteParAdr` | A |  |
| POST | `/commandes/fusionnerObjetImporte` | `fusionnerObjetImporte` | A |  |
| GET | `/import/lots` | `listerLotsImport` | A |  |
| GET | `/import/lots/:lot` | `lireLotImport` | A |  |
| GET | `/gabarits/:gabarit` | `obtenirGabarit` | A |  |
| GET | `/parametrage/perimetres` | `lirePerimetres` | A |  |
| PUT | `/parametrage/perimetres/:utilisateur` | `definirPerimetre` | A |  |

## Fichier `packages/api/src/serveur.ts`

| Méthode | Chemin | Action contrôlée | Rôles | Propriété vérifiée |
| --- | --- | --- | --- | --- |
| GET | `/sante` | (aucun : sonde publique) | — |  |
| GET | `/moi` | (identité de l'appelant) | — |  |