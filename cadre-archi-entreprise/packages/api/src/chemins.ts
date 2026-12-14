/**
 * Chemins par ressource des commandes (UX-E18-F11, LLD `catalogue-api-tools` § 2.5) : le chemin nomme la ressource, plus de `/commandes/<nom>` qui la masque.
 * `PATCH` pour modifier, `POST /<ressource>/{id}/<geste>` pour un geste métier (verbe à l'infinitif en dernier segment), `DELETE` pour retirer.
 * Les noms de paramètres du chemin sont ceux des champs de l'entrée : la valeur du chemin est reversée dans l'entrée (elle l'emporte sur le corps), puis validée comme avant.
 * Une commande absente de cette table garde son chemin `/commandes/<nom>` ; une commande présente garde AUSSI cet ancien chemin en alias déprécié.
 */
export type MethodeCommande = 'POST' | 'PATCH' | 'DELETE'
export type CheminCommande = { readonly methode: MethodeCommande; readonly chemin: string }

const P = (chemin: string): CheminCommande => ({ methode: 'POST', chemin })
const M = (chemin: string): CheminCommande => ({ methode: 'PATCH', chemin })
const D = (chemin: string): CheminCommande => ({ methode: 'DELETE', chemin })

/**
 * Restent sur `/commandes/<nom>` (pas dans la table) : les dépôts de fichiers et de jeux de données (plafonds de corps propres au chemin dans `serveur.ts`), `gererLien` et
 * `gererTacheAdr` (entrées en union), `joindreDocument*`, `deposerIdee` et `modifierIdee` (le BFF relève leur plafond de corps par chemin) et les imports de notation (corps volumineux). Ils migrent avec leur plafond, dans une étape à part.
 */
export const CHEMINS: Readonly<Record<string, CheminCommande>> = {
  // Lots d'une initiative : l'identifiant d'un lot (`INI-001-L1`) contient celui de l'initiative, le lot a donc son propre chemin.
  ajouterLot: P('/initiatives/:initiative/lots'),
  modifierLot: M('/lots/:lot'),
  changerStatutLot: P('/lots/:lot/changer-statut'),
  supprimerLot: D('/lots/:lot'),

  // Initiatives
  creerInitiative: P('/initiatives'),
  changerEtapeInitiative: P('/initiatives/:id/changer-etape'),
  classerInitiative: P('/initiatives/:id/classer'),
  evaluerRegle: P('/initiatives/:id/evaluations-regles'),
  lierInitiative: P('/initiatives/:id/lier'),
  renseignerValeur: P('/initiatives/:id/renseigner-valeur'),
  repondreQualification: P('/initiatives/:id/repondre-qualification'),
  abandonnerInitiative: P('/initiatives/:initiative/abandonner'),
  reactiverInitiative: P('/initiatives/:initiative/reactiver'),
  noterValeur: M('/initiatives/:id/valeur'),
  definirPriorite: M('/initiatives/:id/priorite'),
  definirCalendrier: M('/initiatives/:id/calendrier'),
  noterWsjf: M('/initiatives/:id/wsjf'),
  marquerInitiativeLivree: P('/initiatives/:id/marquer-livree'),
  proposerComplexite: P('/initiatives/:id/proposer-complexite'),
  validerComplexite: P('/initiatives/:id/valider-complexite'),
  demanderAvisArchitecture: P('/initiatives/:id/demander-avis-architecture'),
  preparerDossierPorte: P('/initiatives/:initiative/portes/:porte/preparer-dossier'),
  planifierPorte: P('/initiatives/:id/portes/:porte/planifier'),
  proposerPorte: P('/initiatives/:id/portes/:porte/proposer'),
  renseignerAttendu: P('/initiatives/:id/portes/:porte/attendus/:code/renseigner'),
  declarerDependance: P('/initiatives/:source/dependances'),
  retirerDependance: D('/initiatives/:source/dependances/:cible'),
  rattacherInitiative: P('/initiatives/:id/rattacher-portefeuille'),
  affecterEquipeInitiative: P('/initiatives/:initiative/affecter-equipe'),

  // Adhérences
  qualifierAdherence: P('/adherences/:a/:b/qualifier'),
  proposerQualificationAdherence: P('/adherences/:a/:b/proposer-qualification'),
  genererNoteArbitrage: P('/adherences/:a/:b/generer-note-arbitrage'),

  // Objets (commandes génériques) et index
  modifierObjet: M('/objets/:id'),
  changerStatut: P('/objets/:id/changer-statut'),
  reindexer: P('/index/reconstruire'),
  exporterReferentiel: P('/referentiel/exporter'),
  ajouterCommentaire: P('/objets/:id/commentaires'),
  transformerTags: P('/tags/transformer'),

  // Budget
  creerExercice: P('/budget/exercices'),
  ouvrirExerciceSuivant: P('/budget/exercices/:exercice/ouvrir-suivant'),
  cloturerExercice: P('/budget/exercices/:exercice/cloturer'),
  definirParametresExercice: M('/budget/exercices/:id/parametres'),
  definirParametresPortefeuilleExercice: M('/budget/exercices/:id/portefeuilles/:portefeuille'),
  definirFonctionTransverse: M('/budget/exercices/:id/fonctions-transverses/:code'),
  prendreSnapshot: P('/budget/exercices/:exercice/snapshots'),
  acterSnapshot: P('/budget/snapshots/:id/acter'),
  reprendreEngagees: P('/budget/exercices/:exercice/reprendre-engagees'),
  arbitrerInitiatives: P('/budget/exercices/:exercice/arbitrer'),
  proposerLissageCampagne: P('/budget/exercices/:exercice/proposer-lissage'),
  appliquerLissageCampagne: P('/budget/exercices/:exercice/appliquer-lissage'),
  ouvrirCampagne: P('/budget/exercices/:exercice/campagnes'),
  modifierCampagne: M('/budget/campagnes/:campagne'),
  ajouterPortefeuilleACampagne: P('/budget/campagnes/:campagne/portefeuilles'),
  annulerOuvertureCampagne: P('/budget/campagnes/:campagne/annuler-ouverture'),
  rouvrirCampagne: P('/budget/campagnes/:campagne/rouvrir'),
  cloturerCampagne: P('/budget/campagnes/:campagne/cloturer'),
  retenirDansCampagne: P('/budget/initiatives/:id/retenir-dans-campagne'),
  retirerDeCampagne: P('/budget/initiatives/:id/retirer-de-campagne'),
  retenirInitiative: P('/budget/initiatives/:id/retenir'),
  definirSousEnveloppes: M('/budget/initiatives/:id/sous-enveloppes'),
  definirRunInitiative: M('/budget/initiatives/:id/run'),
  definirDemarrage: M('/budget/initiatives/:id/demarrage'),
  definirEtalement: M('/budget/initiatives/:id/etalement'),
  acterAjustement: P('/budget/initiatives/:id/acter-ajustement'),
  definirAnnotationArbitrage: M('/budget/initiatives/:id/annotation-arbitrage'),
  reviserResteAFaire: P('/budget/initiatives/:id/reviser-reste-a-faire'),
  definirStatutBudget: M('/budget/initiatives/:id/statut'),
  definirTransversesInitiative: M('/budget/initiatives/:id/transverses'),

  // Décisions
  deciderAdr: P('/decisions/:id/decider'),
  soumettreDecision: P('/decisions/:id/soumettre'),
  remplacerAdr: P('/decisions/:id/remplacer'),
  inscrireAdrARevue: P('/decisions/:id/inscrire-a-revue'),
  desinscrireAdr: P('/decisions/:adr/desinscrire'),
  proposerArbitrage: P('/decisions/proposer-arbitrage'),
  redigerBrouillonDecision: P('/decisions/rediger-brouillon'),
  genererPackRevue: P('/decisions/:id/generer-pack-revue'),
  genererSlideDecision: P('/decisions/:id/generer-slide'),

  // Instances et revues
  planifierRevue: P('/revues'),
  cloreRevue: P('/revues/:revue/clore'),
  proposerOrdreDuJour: P('/revues/:revue/proposer-ordre-du-jour'),
  validerOrdreDuJour: P('/revues/:revue/valider-ordre-du-jour'),
  redigerCompteRendu: P('/revues/:revue/rediger-compte-rendu'),
  configurerNotifications: M('/notifications/configuration'),
  definirPreferencesNotifications: M('/notifications/preferences'),
  envoyerAlertes: P('/notifications/envoyer-alertes'),

  // Lots d'écriture (assistant)
  creerLot: P('/lots-ecriture'),
  validerLot: P('/lots-ecriture/:id/valider'),
  refuserLot: P('/lots-ecriture/:id/refuser'),
  appliquerLot: P('/lots-ecriture/:id/appliquer'),

  // Mises en production
  ajouterRelease: P('/releases'),
  modifierRelease: M('/releases/:release'),
  retirerRelease: D('/releases/:release'),
  inscrireRelease: P('/releases/:release/inscrire'),
  retirerInscription: P('/releases/:release/retirer-inscription'),
  deciderRelease: P('/releases/:release/decider'),
  definirDocumentGouvernance: P('/initiatives/:initiative/documents-gouvernance'),
  ouvrirNcComite: P('/nc/ouvrir-comite'),
  requalifierNc: P('/nc/:nc/requalifier'),
  leverNcComite: P('/nc/:nc/lever-comite'),

  // Notation des applications
  noterApplication: P('/applications/:id/noter'),
  renseignerCriteres: M('/applications/:id/criteres'),
  retenirNotes: P('/applications/:id/retenir-notes'),
  retenirPropositionsNotation: P('/applications/:id/retenir-propositions'),
  ecarterPropositionNotation: P('/applications/:id/ecarter-proposition'),
  marquerNotationRevue: P('/applications/:id/marquer-notation-revue'),
  demanderPropositionsNotation: P('/notation/demander-propositions'),
  modifierSeuilsNotation: M('/notation/seuils'),
  exporterNotationParc: P('/notation/exporter'),

  // Portefeuilles et équipes
  creerPortefeuille: P('/portefeuilles'),
  modifierPortefeuille: M('/portefeuilles/:code'),
  creerEquipe: P('/equipes'),
  modifierEquipe: M('/equipes/:code'),
  rattacherEquipe: P('/equipes/:equipe/rattacher'),

  // Référentiel
  creerApplication: P('/applications'),
  mettreAJourApplication: M('/applications/:id'),
  creerCapacite: P('/capacites'),
  rattacherCapacite: P('/capacites/:id/rattacher'),
  supprimerCapacite: D('/capacites/:id'),
  creerEnjeu: P('/enjeux'),
  ajouterResultatCle: P('/enjeux/:enjeu/resultats-cles'),
  modifierResultatCle: M('/enjeux/:enjeu/resultats-cles/:resultat'),
  retirerResultatCle: D('/enjeux/:enjeu/resultats-cles/:resultat'),
  creerGap: P('/gaps'),
  creerRegle: P('/regles'),
  modifierRegle: M('/regles/:id'),
  ouvrirNc: P('/nc'),
  accepterNcParAdr: P('/nc/:nc/accepter-par-adr'),
  rattacherNcAGap: P('/nc/:nc/rattacher-a-gap'),
  leverNc: P('/nc/:nc/lever'),

  // Technologies
  creerTechnologie: P('/technologies'),
  modifierTechnologie: M('/technologies/:id'),
  rattacherTechnologie: P('/technologies/:id/rattacher'),
  enregistrerVersion: P('/technologies/:id/versions'),
  positionnerVersion: M('/technologies/:id/versions/:cycle'),
  retirerVersion: D('/technologies/:id/versions/:cycle'),
  synchroniserTechnologies: P('/technologies/synchroniser'),

  // Adéquation d'une application (a remplacé les évaluations d'architecture)
  noterAdequationFonctionnelle: P('/applications/:id/adequation/fonctionnelle/noter'),
  noterAdequationTechnique: P('/applications/:id/adequation/technique/noter'),
  apercuAdequationFonctionnelle: P('/applications/:id/adequation/fonctionnelle/apercu'),
  apercuAdequationTechnique: P('/applications/:id/adequation/technique/apercu'),
  modifierGrapheApplication: M('/applications/:id/graphe'),
  validerGrapheApplication: P('/applications/:id/graphe/valider'),
  trancherContradictionApplication: P('/applications/:id/trancher-contradiction'),
  proposerVerdictsApplication: P('/applications/:id/verdicts/proposer'),
  retenirVerdictsProposesApplication: P('/applications/:id/verdicts/retenir-propositions'),
  ecarterVerdictProposeApplication: P('/applications/:id/verdicts/ecarter-proposition'),
  ouvrirNcDepuisVerdict: P('/applications/:id/verdicts/ouvrir-nc'),
  exporterSchemaApplication: P('/applications/:id/schema/exporter'),

  // Idéation
  supprimerIdee: D('/idees/:id'),
  archiverIdees: P('/idees/archiver'),
  commenterIdee: P('/idees/:id/commenter'),
  ecarterIdee: P('/idees/:id/ecarter'),
  incorporerIdee: P('/idees/:id/incorporer'),
  passerIdee: P('/idees/:id/passer'),
  remettreALEtude: P('/idees/:id/remettre-a-etude'),
  restaurerIdee: P('/idees/:id/restaurer'),
  soutenirIdee: P('/idees/:id/soutenir'),
  modifierParametrageIdees: M('/idees/parametrage'),

  // Import d'objets (revue d'un lot importé)
  arbitrerObjetImporteParAdr: P('/imports/:lot/objets/:cle/arbitrer-par-adr'),
  corrigerObjetImporte: P('/imports/:lot/objets/:cle/corriger'),
  fusionnerObjetImporte: P('/imports/:lot/objets/:cle/fusionner'),
  rejeterObjetImporte: P('/imports/:lot/objets/:cle/rejeter'),
  validerObjetImporte: P('/imports/:lot/objets/:cle/valider'),
  validerObjetsImportes: P('/imports/:lot/valider-objets'),
  genererBrouillonAdr: P('/initiatives/:initiative/generer-brouillon-adr'),

  // Transcriptions de revue
  appliquerIssuesRetenues: P('/revues/:revue/appliquer-issues'),
  proposerIssuesDepuisTranscription: P('/revues/:revue/proposer-issues'),
  validerPropositionsRevue: P('/revues/:revue/valider-propositions'),
  proposerDecisionsComparables: P('/initiatives/:initiative/proposer-decisions-comparables'),

  // Schémas et dossiers
  genererSchema: P('/initiatives/:initiative/schemas/:niveau/generer'),
  regenererSchema: P('/initiatives/:initiative/schemas/:niveau/regenerer'),
  genererDossier: P('/initiatives/:initiative/generer-dossier'),

  // Slides et exports en lecture (corps = paramètres)
  exporterRoadmap: P('/roadmap/exporter'),
  exporterSlideApplications: P('/slides/applications/exporter'),
  exporterSlideBudget: P('/slides/budget/exporter'),
  exporterSlideCapacites: P('/slides/capacites/exporter'),
  exporterSlideCoutEquipes: P('/slides/cout-equipes/exporter'),
  exporterSlideDecisions: P('/slides/decisions/exporter'),
  exporterSlideEnjeux: P('/slides/enjeux/exporter'),
  exporterSlideEquipes: P('/slides/equipes/exporter'),
  exporterSlideGantt: P('/slides/gantt/exporter'),
  exporterSlideGaps: P('/slides/gaps/exporter'),
  exporterSlideInstance: P('/slides/instances/exporter'),
  exporterSlideLots: P('/slides/lots/exporter'),
  exporterSlideReglesEcart: P('/slides/regles-ecart/exporter'),
  exporterSlideTime: P('/slides/time/exporter'),

  // Chat : conversations et propositions de l'assistant
  creerConversation: P('/chat/conversations'),
  supprimerConversation: D('/chat/conversations/:id'),
  annulerProposition: P('/chat/conversations/:conversation/propositions/:proposition/annuler'),
  arreterMasse: P('/chat/conversations/:conversation/propositions/:proposition/arreter'),
  reprendreMasse: P('/chat/conversations/:conversation/propositions/:proposition/reprendre'),
  confirmerCommande: P('/chat/conversations/:conversation/propositions/:proposition/confirmer-commande'),
  confirmerMasse: P('/chat/conversations/:conversation/propositions/:proposition/confirmer-masse'),
  confirmerModification: P('/chat/conversations/:conversation/propositions/:proposition/confirmer-modification'),
  confirmerProposition: P('/chat/conversations/:conversation/propositions/:proposition/confirmer'),
  modifierProposition: M('/chat/conversations/:conversation/propositions/:proposition'),
  retirerFichierChat: D('/chat/conversations/:conversation/fichiers/:fichier'),

  // Revues d'engagement (UX-E21-R4) : chemins en anglais, gestes à l'infinitif en dernier segment
  preparerRevue: P('/initiatives/:id/reviews'),
  modifierRevue: M('/initiatives/:id/reviews/:revue'),
  retirerRevue: P('/initiatives/:id/reviews/:revue/withdraw'),
  renseignerAttenduRevue: M('/initiatives/:id/reviews/:revue/expectations/:code'),
  forcerAttendu: P('/initiatives/:id/reviews/:revue/expectations/:code/force'),
  demanderAvisArchitectureRevue: P('/initiatives/:id/reviews/:revue/request-opinion'),
  proposerDecisionRevue: P('/initiatives/:id/reviews/:revue/propose-decision'),
  definirOptionsDecision: M('/decisions/committee/:decision/options'),
  definirDocumentDecision: M('/decisions/committee/:decision/document'),
  rendreDecisionRevue: P('/decisions/committee/:decision/render'),
}

/** Ancien chemin d'une commande. */
export const cheminAlias = (nom: string): string => `/commandes/${nom}`

/** Noms des paramètres d'un chemin du catalogue. */
export const parametresDe = (chemin: string): string[] => [...chemin.matchAll(/:([A-Za-z_]+)/g)].map((m) => m[1] ?? '')
