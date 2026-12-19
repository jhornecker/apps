/**
 * Chemins par ressource des commandes (UX-E18-F11, LLD `catalogue-api-tools` § 2.5) : le chemin nomme la ressource, plus de `/commandes/<nom>` qui la masque.
 * `PATCH` pour modifier, `POST /<ressource>/{id}/<geste>` pour un geste métier (verbe à l'infinitif en dernier segment), `DELETE` pour retirer.
 * Les noms de paramètres du chemin sont ceux des champs de l'entrée : la valeur du chemin est reversée dans l'entrée (elle l'emporte sur le corps), puis validée comme avant.
 * Une commande absente de cette table garde son chemin `/commandes/<nom>` ; une commande présente garde AUSSI cet ancien chemin en alias déprécié.
 */
export type MethodeCommande = 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type CheminCommande = { readonly methode: MethodeCommande; readonly chemin: string }

const P = (chemin: string): CheminCommande => ({ methode: 'POST', chemin })
const M = (chemin: string): CheminCommande => ({ methode: 'PATCH', chemin })
const U = (chemin: string): CheminCommande => ({ methode: 'PUT', chemin })
const D = (chemin: string): CheminCommande => ({ methode: 'DELETE', chemin })

/**
 * Restent sur `/commandes/<nom>` (pas dans la table) : les dépôts de fichiers et de jeux de données (plafonds de corps propres au chemin dans `serveur.ts`), `gererLien` et
 * `gererTacheAdr` (entrées en union), `joindreDocument*`, `deposerDossierPresente` (UX-E35), `deposerIdee` et `modifierIdee` (le BFF relève leur plafond de corps par chemin) et les imports de notation (corps volumineux). Ils migrent avec leur plafond, dans une étape à part.
 */
export const CHEMINS: Readonly<Record<string, CheminCommande>> = {
  // Lots d'une initiative : l'identifiant d'un lot (`INI-001-L1`) contient celui de l'initiative, le lot a donc son propre chemin.
  ajouterLot: P('/initiatives/:initiative/work-packages'),
  modifierLot: M('/work-packages/:lot'),
  changerStatutLot: P('/work-packages/:lot/change-status'),
  supprimerLot: D('/work-packages/:lot'),

  // Initiatives
  creerInitiative: P('/initiatives'),
  previsualiserCreation: P('/initiatives/creation-preview'),
  changerEtapeInitiative: P('/initiatives/:id/change-stage'),
  classerInitiative: P('/initiatives/:id/classify'),
  evaluerRegle: P('/initiatives/:id/rule-evaluations'),
  lierInitiative: P('/initiatives/:id/link'),
  renseignerValeur: P('/initiatives/:id/fill-in-value'),
  repondreQualification: P('/initiatives/:id/answer-qualification'),
  abandonnerInitiative: P('/initiatives/:initiative/abandon'),
  reactiverInitiative: P('/initiatives/:initiative/reactivate'),
  noterValeur: M('/initiatives/:id/value'),
  definirPriorite: M('/initiatives/:id/priority'),
  definirCalendrier: M('/initiatives/:id/calendrier'),
  noterWsjf: M('/initiatives/:id/wsjf'),
  marquerInitiativeLivree: P('/initiatives/:id/mark-delivered'),
  proposerComplexite: P('/initiatives/:id/propose-complexity'),
  validerComplexite: P('/initiatives/:id/validate-complexity'),
  declarerDependance: P('/initiatives/:source/dependencies'),
  retirerDependance: D('/initiatives/:source/dependencies/:cible'),
  rattacherInitiative: P('/initiatives/:id/attach-portfolio'),
  affecterEquipeInitiative: P('/initiatives/:initiative/assign-team'),

  // Rapprochement des doublons (UX-E24, LLD § 4.2 et 4.3)
  separerIdees: P('/ideas/:a/similar/:b/mark-distinct'),
  lierIdees: P('/ideas/:a/similar/:b/link'),
  fusionnerIdees: P('/ideas/:gardee/merge'),
  annulerFusionIdee: P('/ideas/:id/unmerge'),
  separerInitiatives: P('/initiatives/:a/similar/:b/mark-distinct'),
  lierInitiatives: P('/initiatives/:a/similar/:b/link'),
  fusionnerInitiatives: P('/initiatives/:gardee/merge'),
  annulerFusionInitiative: P('/initiatives/:id/unmerge'),

  // Adhérences
  qualifierAdherence: P('/adherences/:a/:b/qualify'),
  proposerQualificationAdherence: P('/adherences/:a/:b/propose-qualification'),
  genererNoteArbitrage: P('/adherences/:a/:b/generate-arbitration-note'),

  // Objets (commandes génériques) et index
  modifierObjet: M('/objects/:id'),
  changerStatut: P('/objects/:id/change-status'),
  reindexer: P('/index/rebuild'),
  exporterReferentiel: P('/reference-data/export'),
  ajouterCommentaire: P('/objects/:id/comments'),
  transformerTags: P('/tags/transform'),

  // Budget
  creerExercice: P('/budget/fiscal-years'),
  ouvrirExerciceSuivant: P('/budget/fiscal-years/:exercice/open-next'),
  cloturerExercice: P('/budget/fiscal-years/:exercice/close'),
  definirParametresExercice: M('/budget/fiscal-years/:id/parameters'),
  definirParametresPortefeuilleExercice: M('/budget/fiscal-years/:id/portfolios/:portefeuille'),
  heriterTjmExercice: P('/budget/fiscal-years/:id/inherit-daily-rates'),
  definirFonctionTransverse: M('/budget/fiscal-years/:id/cross-functions/:code'),
  prendreSnapshot: P('/budget/fiscal-years/:exercice/snapshots'),
  acterSnapshot: P('/budget/snapshots/:id/record'),
  reprendreEngagees: P('/budget/fiscal-years/:exercice/resume-committed'),
  arbitrerInitiatives: P('/budget/fiscal-years/:exercice/arbitrate'),
  proposerLissageCampagne: P('/budget/fiscal-years/:exercice/propose-smoothing'),
  appliquerLissageCampagne: P('/budget/fiscal-years/:exercice/apply-smoothing'),
  ouvrirCampagne: P('/budget/fiscal-years/:exercice/campaigns'),
  modifierCampagne: M('/budget/campaigns/:campagne'),
  ajouterPortefeuilleACampagne: P('/budget/campaigns/:campagne/portfolios'),
  annulerOuvertureCampagne: P('/budget/campaigns/:campagne/cancel-opening'),
  rouvrirCampagne: P('/budget/campaigns/:campagne/reopen'),
  cloturerCampagne: P('/budget/campaigns/:campagne/close'),
  retenirDansCampagne: P('/budget/initiatives/:id/select-in-campaign'),
  retirerDeCampagne: P('/budget/initiatives/:id/remove-from-campaign'),
  retenirInitiative: P('/budget/initiatives/:id/select'),
  definirSousEnveloppes: M('/budget/initiatives/:id/sub-envelopes'),
  definirRunInitiative: M('/budget/initiatives/:id/run'),
  definirDemarrage: M('/budget/initiatives/:id/start'),
  definirEtalement: M('/budget/initiatives/:id/spreading'),
  acterAjustement: P('/budget/initiatives/:id/record-adjustment'),
  definirAnnotationArbitrage: M('/budget/initiatives/:id/arbitration-note'),
  reviserResteAFaire: P('/budget/initiatives/:id/revise-remaining-work'),
  releverConsomme: P('/budget/initiatives/:id/record-actuals'),
  modulerTrimestres: P('/budget/initiatives/:id/modulate-quarters'),
  demanderRallonge: P('/budget/initiatives/:id/request-extension'),
  declarerDepassement: P('/budget/initiatives/:id/overrun'),
  retirerDemande: P('/decisions/:decision/withdraw-request'),
  demanderBudget: P('/budget/initiatives/:id/request-budget'),
  desinscrireDecision: P('/reviews/:revue/unregister-decision'),
  reporterPoint: P('/reviews/:revue/postpone-point'),
  definirStatutBudget: M('/budget/initiatives/:id/status'),
  definirTransversesInitiative: M('/budget/initiatives/:id/cross-cutting'),

  // Décisions
  deciderAdr: P('/decisions/adr/:id/decide'),
  rendreDecision: P('/decisions/:id/render'),
  comprendreOptionDecision: P('/decisions/:id/assistant/understand-option'),
  proposerOptionsDecision: P('/decisions/:id/assistant/propose-options'),
  lireActionDecision: P('/decisions/:id/assistant/read-action'),
  proposerSuitesDecision: P('/decisions/:id/assistant/propose-follow-ups'),
  demarrerSeance: P('/reviews/:revue/start'),
  reglerPointSeance: P('/reviews/:revue/points/:decision'),
  inscrireDecision: P('/reviews/:revue/register-decision'),
  replanifierPoint: P('/decisions/:decision/reschedule'),
  proposerScenariosDossier: P('/decisions/:decision/propose-scenarios'),
  soumettreDecision: P('/decisions/adr/:id/submit'),
  remplacerAdr: P('/decisions/adr/:id/replace'),
  inscrireAdrARevue: P('/decisions/adr/:id/register-for-review'),
  desinscrireAdr: P('/decisions/adr/:id/unregister'),
  proposerArbitrage: P('/decisions/adr/propose-arbitration'),
  redigerBrouillonDecision: P('/decisions/adr/draft'),
  genererPackRevue: P('/decisions/adr/:id/generate-review-pack'),
  genererSlideDecision: P('/decisions/adr/:id/generate-slide'),
  exporterSlideDecision: P('/decisions/adr/:id/export-slide'),

  // Instances et revues
  planifierRevue: P('/reviews'),
  cloreRevue: P('/reviews/:revue/close'),
  proposerOrdreDuJour: P('/reviews/:revue/propose-agenda'),
  validerOrdreDuJour: P('/reviews/:revue/validate-agenda'),
  redigerCompteRendu: P('/reviews/:revue/draft-minutes'),
  configurerNotifications: M('/notifications/configuration'),
  definirPreferencesNotifications: M('/notifications/preferences'),
  envoyerAlertes: P('/notifications/send-alerts'),

  // Lots d'écriture (assistant)
  creerLot: P('/write-batches'),
  validerLot: P('/write-batches/:id/validate'),
  refuserLot: P('/write-batches/:id/refuse'),
  appliquerLot: P('/write-batches/:id/apply'),

  // Mises en production
  ajouterRelease: P('/releases'),
  modifierRelease: M('/releases/:release'),
  retirerRelease: D('/releases/:release'),
  inscrireRelease: P('/releases/:release/register'),
  retirerInscription: P('/releases/:release/cancel-registration'),
  deciderRelease: P('/releases/:release/decide'),
  definirDocumentGouvernance: P('/initiatives/:initiative/governance-documents'),
  ouvrirNcComite: P('/non-conformities/open-committee'),
  requalifierNc: P('/non-conformities/:nc/requalify'),
  leverNcComite: P('/non-conformities/:nc/lift-committee'),
  modifierChecklistMep: M('/settings/production-checklist'),
  reinitialiserChecklistMep: P('/settings/production-checklist/reset'),
  marquerPointPassage: P('/releases/:release/checklist/mark'),
  ajouterEntreePassage: P('/releases/:release/checklist/entries'),
  retirerEntreePassage: P('/releases/:release/checklist/entries/remove'),

  // Notation des applications
  noterApplication: P('/applications/:id/rate'),
  renseignerCriteres: M('/applications/:id/criteria'),
  retenirNotes: P('/applications/:id/select-ratings'),
  retenirPropositionsNotation: P('/applications/:id/select-proposals'),
  ecarterPropositionNotation: P('/applications/:id/dismiss-proposal'),
  marquerNotationRevue: P('/applications/:id/mark-rating-reviewed'),
  demanderPropositionsNotation: P('/rating/request-proposals'),
  modifierSeuilsNotation: M('/rating/thresholds'),
  exporterNotationParc: P('/rating/export'),

  // Portefeuilles et équipes
  creerPortefeuille: P('/portfolios'),
  modifierPortefeuille: M('/portfolios/:code'),
  creerEquipe: P('/teams'),
  modifierEquipe: M('/teams/:code'),
  rattacherEquipe: P('/teams/:equipe/attach'),
  // TJM interne et externe du Paramétrage (UX-E34) : hors `/settings/`, la valorisation reste visible des tools
  definirTjmGlobal: M('/daily-rates'),
  definirTjmPortefeuille: M('/portfolios/:code/daily-rates'),
  definirTjmEquipe: M('/teams/:code/daily-rates'),

  // Référentiel
  creerApplication: P('/applications'),
  mettreAJourApplication: M('/applications/:id'),
  creerCapacite: P('/capabilities'),
  rattacherCapacite: P('/capabilities/:id/attach'),
  supprimerCapacite: D('/capabilities/:id'),
  creerEnjeu: P('/stakes'),
  ajouterResultatCle: P('/stakes/:enjeu/key-results'),
  modifierResultatCle: M('/stakes/:enjeu/key-results/:resultat'),
  deprecierResultatCle: P('/stakes/:enjeu/key-results/:resultat/deprecate'),
  retablirResultatCle: P('/stakes/:enjeu/key-results/:resultat/restore'),
  deprecierEnjeu: P('/stakes/:id/deprecate'),
  retablirEnjeu: P('/stakes/:id/restore'),
  supprimerEnjeu: P('/stakes/:id/delete'),
  creerGap: P('/gaps'),
  creerRegle: P('/rules'),
  modifierRegle: M('/rules/:id'),
  ouvrirNc: P('/non-conformities'),
  accepterNcParAdr: P('/non-conformities/:nc/accept-by-adr'),
  rattacherNcAGap: P('/non-conformities/:nc/attach-to-gap'),
  leverNc: P('/non-conformities/:nc/lift'),

  // Technologies
  creerTechnologie: P('/technologies'),
  modifierTechnologie: M('/technologies/:id'),
  rattacherTechnologie: P('/technologies/:id/attach'),
  enregistrerVersion: P('/technologies/:id/versions'),
  positionnerVersion: M('/technologies/:id/versions/:cycle'),
  garderCorrection: P('/technologies/:id/versions/:cycle/keep-correction'),
  marquerRelue: P('/technologies/:id/reviewed'),
  retirerVersion: D('/technologies/:id/versions/:cycle'),
  synchroniserTechnologies: P('/technologies/synchronize'),

  // Adéquation d'une application (a remplacé les évaluations d'architecture)
  noterAdequationFonctionnelle: P('/applications/:id/adequacy/functional/rate'),
  noterAdequationTechnique: P('/applications/:id/adequacy/technical/rate'),
  marquerAdequationRevue: P('/applications/:id/adequacy/mark-reviewed'),
  apercuAdequationFonctionnelle: P('/applications/:id/adequacy/functional/preview'),
  apercuAdequationTechnique: P('/applications/:id/adequacy/technical/preview'),
  modifierGrapheApplication: M('/applications/:id/graph'),
  validerGrapheApplication: P('/applications/:id/graph/validate'),
  trancherContradictionApplication: P('/applications/:id/resolve-contradiction'),
  proposerVerdictsApplication: P('/applications/:id/verdicts/propose'),
  retenirVerdictsProposesApplication: P('/applications/:id/verdicts/select-proposals'),
  ecarterVerdictProposeApplication: P('/applications/:id/verdicts/dismiss-proposal'),
  ouvrirNcDepuisVerdict: P('/applications/:id/verdicts/open-non-conformity'),
  exporterSchemaApplication: P('/applications/:id/schema/export'),
  enregistrerSchemaApplication: M('/applications/:id/schemas/:niveau'),
  proposerMiseEnPageSchemaApplication: P('/applications/:id/schemas/:niveau/propose-layout'),
  reconstruireSchemaApplicationDepuisFichier: P('/applications/:id/schemas/:niveau/rebuild-from-file'),

  // Idéation
  supprimerIdee: P('/ideas/:id/delete'),
  archiverIdees: P('/ideas/archive'),
  commenterIdee: P('/ideas/:id/comment'),
  ecarterIdee: P('/ideas/:id/dismiss'),
  incorporerIdee: P('/ideas/:id/incorporate'),
  passerIdee: P('/ideas/:id/pass'),
  remettreALEtude: P('/ideas/:id/return-to-study'),
  restaurerIdee: P('/ideas/:id/restore'),
  soutenirIdee: P('/ideas/:id/support'),
  modifierParametrageIdees: M('/ideas/settings'),

  // Import d'objets (revue d'un lot importé)
  arbitrerObjetImporteParAdr: P('/imports/:lot/objects/:cle/arbitrate-by-adr'),
  corrigerObjetImporte: P('/imports/:lot/objects/:cle/correct'),
  fusionnerObjetImporte: P('/imports/:lot/objects/:cle/merge'),
  rejeterObjetImporte: P('/imports/:lot/objects/:cle/reject'),
  validerObjetImporte: P('/imports/:lot/objects/:cle/validate'),
  validerObjetsImportes: P('/imports/:lot/validate-objects'),
  genererBrouillonAdr: P('/initiatives/:initiative/generate-adr-draft'),

  // Transcriptions de revue
  appliquerIssuesRetenues: P('/reviews/:revue/apply-issues'),
  proposerIssuesDepuisTranscription: P('/reviews/:revue/propose-issues'),
  validerPropositionsRevue: P('/reviews/:revue/validate-proposals'),
  retenirCompteRendu: P('/reviews/:revue/retain-minutes'),
  proposerDecisionsComparables: P('/initiatives/:initiative/propose-comparable-decisions'),

  // Schémas et dossiers
  genererSchema: P('/initiatives/:initiative/schemas/:niveau/generate'),
  regenererSchema: P('/initiatives/:initiative/schemas/:niveau/regenerate'),
  enregistrerSchema: M('/initiatives/:initiative/schemas/:niveau'),
  proposerMiseEnPageSchema: P('/initiatives/:initiative/schemas/:niveau/propose-layout'),
  reconstruireSchemaDepuisFichier: P('/initiatives/:initiative/schemas/:niveau/rebuild-from-file'),
  retirerCibleSchema: D('/initiatives/:initiative/schemas/:niveau/target'),
  genererDossier: P('/initiatives/:initiative/generate-file'),
  previsualiserChargeEquipes: P('/initiatives/:id/work-packages/load-preview'),
  definirDirections: U('/settings/directions'),
  definirPlanning: U('/settings/planning'),
  enregistrerLots: U('/initiatives/:id/work-packages'),
  chiffrerInitiative: M('/budget/initiatives/:id/estimate'),
  redigerNoteCadrage: M('/initiatives/:id/scoping-note'),
  proposerNoteCadrage: P('/initiatives/:id/scoping-note/propose'),
  definirChargeTransverse: M('/budget/initiatives/:id/cross-functional-load'),
  completerOpportunite: M('/initiatives/:id/opportunity'),

  // Slides et exports en lecture (corps = paramètres)
  exporterRoadmap: P('/roadmap/export'),
  exporterSlideApplications: P('/slides/applications/export'),
  exporterSlideBudget: P('/slides/budget/export'),
  exporterSlideCapacites: P('/slides/capabilities/export'),
  exporterSlideCoutEquipes: P('/slides/team-costs/export'),
  exporterSlideDecisions: P('/slides/decisions/export'),
  exporterSlideEnjeux: P('/slides/stakes/export'),
  exporterSlideEquipes: P('/slides/teams/export'),
  exporterSlideGantt: P('/slides/gantt/export'),
  exporterSlideGaps: P('/slides/gaps/export'),
  exporterSlideInstance: P('/slides/instances/export'),
  exporterSlideLots: P('/slides/work-packages/export'),
  exporterSlideReglesEcart: P('/slides/rule-gaps/export'),
  exporterSlideTime: P('/slides/time/export'),

  // Chat : conversations et propositions de l'assistant
  creerConversation: P('/chat/conversations'),
  supprimerConversation: D('/chat/conversations/:id'),
  annulerProposition: P('/chat/conversations/:conversation/proposals/:proposition/cancel'),
  arreterMasse: P('/chat/conversations/:conversation/proposals/:proposition/stop'),
  reprendreMasse: P('/chat/conversations/:conversation/proposals/:proposition/resume'),
  confirmerCommande: P('/chat/conversations/:conversation/proposals/:proposition/confirm-command'),
  confirmerMasse: P('/chat/conversations/:conversation/proposals/:proposition/confirm-bulk'),
  confirmerModification: P('/chat/conversations/:conversation/proposals/:proposition/confirm-change'),
  confirmerProposition: P('/chat/conversations/:conversation/proposals/:proposition/confirm'),
  modifierProposition: M('/chat/conversations/:conversation/proposals/:proposition'),
  retirerFichierChat: D('/chat/conversations/:conversation/files/:fichier'),

  // Données maîtres (UX-E23-F03) : chemins en anglais, gestes à l'infinitif en dernier segment
  creerDonneeMaitre: P('/master-data'),
  modifierDonneeMaitre: M('/master-data/:id'),
  enregistrerCirculation: M('/master-data/:id/circulation'),
  enregistrerStructure: M('/master-data/:id/structure'),
  retirerCibleCirculation: D('/master-data/:id/circulation/target'),
  proposerMiseEnPageCirculation: P('/master-data/:id/circulation/propose-layout'),
  reconstruireCirculationDepuisFichier: P('/master-data/:id/circulation/import'),
  retirerDonneeMaitre: P('/master-data/:id/retire'),
  restaurerDonneeMaitre: P('/master-data/:id/restore'),

  // Revues d'engagement (UX-E21-R4) : chemins en anglais, gestes à l'infinitif en dernier segment
  preparerRevue: P('/initiatives/:id/reviews'),
  modifierRevue: M('/initiatives/:id/reviews/:revue'),
  retirerRevue: P('/initiatives/:id/reviews/:revue/withdraw'),
  renseignerAttenduRevue: M('/initiatives/:id/reviews/:revue/expectations/:code'),
  forcerAttendu: P('/initiatives/:id/reviews/:revue/expectations/:code/force'),
  demanderAvisArchitectureRevue: P('/initiatives/:id/reviews/:revue/request-opinion'),
  proposerDecisionRevue: P('/initiatives/:id/reviews/:revue/propose-decision'),
  preparerDossierRevue: P('/initiatives/:id/reviews/:revue/prepare-file'),
  definirOptionsDecision: M('/decisions/committee/:decision/options'),
  definirCriteresDecision: M('/decisions/committee/:decision/criteria'),
  rattacherDecisionRevue: M('/decisions/committee/:decision/attach-review'),
  definirDocumentDecision: M('/decisions/committee/:decision/document'),
  rendreDecisionRevue: P('/decisions/committee/:decision/render'),
  rouvrirPorte: P('/decisions/committee/:decision/reopen'),
  rouvrirDecision: P('/decisions/committee/:decision/reopen-decision'),
}

/** Ancien chemin d'une commande. */
/** Une commande a un chemin par ressource (sinon elle reste sur `POST /commandes/<nom>`). */
export const estMigree = (operation: string): boolean => operation in CHEMINS

export const cheminAlias = (nom: string): string => `/commandes/${nom}`

/** Noms des paramètres d'un chemin du catalogue. */
export const parametresDe = (chemin: string): string[] => [...chemin.matchAll(/:([A-Za-z_]+)/g)].map((m) => m[1] ?? '')

/**
 * Requête HTTP d'une commande appelée par son nom d'opération : chemin par ressource (valeurs des paramètres prises dans le corps),
 * ou `POST /commandes/<nom>` pour les commandes restées sur ce chemin. Sert aux scénarios de la maquette et aux tests, qui parlent par nom de commande.
 */
export const requeteDeCommande = (nom: string, corps: unknown): { readonly methode: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; readonly url: string; readonly corps?: unknown } => {
  const cible = CHEMINS[nom]
  if (cible === undefined) return { methode: 'POST', url: cheminAlias(nom), corps }
  const valeurs = (typeof corps === 'object' && corps !== null ? corps : {}) as Record<string, unknown>
  const url = cible.chemin.replaceAll(/:([A-Za-z_]+)/g, (_, p: string) => encodeURIComponent(String(valeurs[p] ?? '')))
  return cible.methode === 'DELETE' ? { methode: 'DELETE', url } : { methode: cible.methode, url, corps }
}
