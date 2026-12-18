import type { CommandesCatalogue } from '@cadre/application'
import type { FastifyInstance } from 'fastify'
import { catalogueDe, type EntreeCatalogue } from './catalogue.ts'
import { estMigree } from './chemins.ts'

// UX-E18-F08 : les commandes du catalogue que l'assistant de Cadre peut proposer (carte puis confirmation). Rempli depuis le catalogue d'API : le nom, le schéma
// d'entrée de la route et la nature viennent du code des routes, jamais d'une liste à part ; seules deux listes sont écrites ici et figées par un test.

/** Commandes jamais proposées : dépôts de fichiers (l'assistant ne dépose pas de fichier) et chargement ou restauration du référentiel entier. */
export const COMMANDES_JAMAIS_PROPOSEES: readonly string[] = [
  'joindreDocument', 'importerDocuments', 'extraireDepuisDocuments', 'deposerFichierChat', 'retirerFichierChat', 'importerTranscription', 'importerCommentaires',
  'chargerJeuDonnees', 'analyserJeuDonnees', 'reindexer',
  // Dossier présenté d'une décision (UX-E35) : un dépôt de fichier, geste de l'écran.
  'deposerDossierPresente',
  // Document de gouvernance déposé en fichier (UX-E40) : geste d'écran.
  'deposerDocumentGouvernance',
  // Scénarios d'un dossier proposés par l'assistant (UX-E35) : une lecture, qui n'écrit rien ; la personne valide à l'écran, puis le code écrit.
  'proposerScenariosDossier',
  // Rendre la décision d'une revue d'engagement : le droit de trancher est celui du décideur, jamais celui d'un assistant (UX-E21).
  'rendreDecisionRevue',
  // Rouvrir une porte tranchée : geste d'écran, avec son motif saisi par la personne (UX-E35).
  'rouvrirPorte',
  // Accès et rôles : la gestion des droits n'est pas une affaire de l'assistant.
  'inviterPersonne', 'retirerAccesPersonne', 'changerRolePersonne', 'definirPerimetre', 'definirCalendrier',
  // Éditeur de schéma C1/C2 (UX-E22) : gestes de l'écran (enregistrer les positions et la source, retirer la cible, demander une mise en page à l'IA), jamais ceux de l'assistant.
  'enregistrerSchema', 'retirerCibleSchema', 'proposerMiseEnPageSchema', 'reconstruireSchemaDepuisFichier',
  // Schéma propre à une application (UX-E22-F08) : gestes de l'écran, jamais ceux de l'assistant.
  'enregistrerSchemaApplication', 'proposerMiseEnPageSchemaApplication', 'reconstruireSchemaApplicationDepuisFichier',
  // Éditeur de circulation des données maîtres (UX-E23) : mêmes gestes de l'écran que l'éditeur de schéma.
  'enregistrerCirculation', 'enregistrerStructure', 'retirerCibleCirculation', 'proposerMiseEnPageCirculation', 'reconstruireCirculationDepuisFichier',
  // Geste de décision (UX-E29) : rendre une décision est le droit du décideur (ou de l'animateur en séance), jamais celui d'un assistant ; les lectures et propositions de l'écran n'écrivent rien.
  'rendreDecision', 'comprendreOptionDecision', 'proposerOptionsDecision', 'proposerSuitesDecision', 'lireActionDecision',
]

/**
 * Domaines dont aucune commande n'est proposée : la conversation elle-même (confirmer, déposer, annuler), les périmètres, et les lots d'écriture : un lot se
 * valide sur sa page de Cadre (`moyen: 'page_cadre'` posé par la route, jamais par l'appelant), et la confirmation d'une carte rejoue le use case sans cette
 * route (le lot serait créé sous le canal `mcp` et validé sans moyen).
 */
export const DOMAINES_COMMANDES_FERMES: readonly string[] = ['chat', 'perimetres', 'lots']

/** Commandes qui ont un effet hors du dépôt d'objets : pas d'aperçu possible, la carte énonce ces phrases (Q5). */
export const EFFETS_COMMANDES: Readonly<Record<string, readonly string[]>> = {
  envoyerAlertes: ['Des notifications partiront aux personnes concernées.'],
  genererBrouillonAdr: ['Le modèle rédigera un brouillon de décision.'],
  genererSchema: ['Le modèle générera un schéma d’architecture.'],
  regenererSchema: ['Le modèle regénérera un schéma d’architecture.'],
  genererDossier: ['Le modèle générera un dossier.'],
  qualifierDepuisEdb: ['Le modèle analysera l’expression de besoin.'],
  proposerQualification: ['Le modèle proposera les réponses de qualification.'],
  redigerCompteRendu: ['Le modèle rédigera le compte rendu.'],
  proposerIssuesDepuisTranscription: ['Le modèle analysera la transcription.'],
  proposerDepuisTranscription: ['Le modèle analysera la transcription.'],
  proposerOrdreDuJour: ['Le modèle proposera un ordre du jour.'],
  redigerBrouillonDecision: ['Le modèle rédigera un brouillon de décision.'],
  proposerArbitrage: ['Le modèle proposera un arbitrage.'],
  demanderPropositionsNotation: ['Le modèle proposera des notes pour les applications.'],
  proposerComplexite: ['Le modèle évaluera la complexité.'],
  proposerLissageCampagne: ['Le modèle proposera un lissage de la campagne.'],
  proposerQualificationAdherence: ['Le modèle proposera une qualification de l’adhérence.'],
  proposerVerdictsApplication: ['Le modèle proposera des verdicts pour l’application.'],
  proposerDecisionsComparables: ['Le modèle cherchera des décisions comparables.'],
  preparerDossierRevue: ['Le modèle préparera le dossier de la revue.'],
  // Interroge la source publique des cycles de vie : rien ne doit partir vers l'extérieur avant le clic de l'utilisateur.
  synchroniserTechnologies: ['Cadre interrogera la source publique des cycles de vie des technologies.'],
}

const proposable = (e: EntreeCatalogue): boolean =>
  e.nature === 'commande' && (estMigree(e.operation) || (e.methode === 'POST' && e.chemin.startsWith('/commandes/'))) && e.entree !== undefined &&
  !DOMAINES_COMMANDES_FERMES.includes(e.domaine) && !COMMANDES_JAMAIS_PROPOSEES.includes(e.operation)

export const commandesProposables = (serveur: FastifyInstance): readonly EntreeCatalogue[] => catalogueDe(serveur).filter(proposable)

export const creerCommandesCatalogue = (serveur: FastifyInstance): CommandesCatalogue => {
  const trouver = (nom: string): EntreeCatalogue | undefined => catalogueDe(serveur).find((e) => proposable(e) && e.operation === nom)
  return {
    propose: (nom) => trouver(nom) !== undefined,
    valider: (nom, brut) => {
      const e = trouver(nom)
      if (e?.entree === undefined) return { ok: false, chemin: '', code: 'commande_inconnue' }
      const lu = e.entree.safeParse(brut)
      if (lu.success) return { ok: true, entree: lu.data as Record<string, unknown> }
      const [p] = lu.error.issues
      return { ok: false, chemin: (p?.path ?? []).join('.').slice(0, 80), code: (p?.message ?? 'invalide').slice(0, 60) }
    },
    effets: (nom) => EFFETS_COMMANDES[nom] ?? [],
    resume: (nom) => trouver(nom)?.resume ?? nom,
  }
}
