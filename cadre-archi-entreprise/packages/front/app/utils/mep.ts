/**
 * Mises en production et comité de mise en production (UX-E16) : types des réponses du serveur (`GET /objets/:id/mises-en-production`,
 * `GET /instances/:seance/mises-en-production`). Le serveur calcule l'état des releases, le blocage et les gestes permis : le front les affiche tels quels.
 */

/** Documents du comité de mise en production. */
export const TYPES_DOCUMENT = ['hld', 'securite', 'conformite'] as const
/** Documents de gouvernance d'une initiative : la note de cadrage (porte B) s'ajoute aux trois du comité. */
export const TYPES_DOCUMENT_GOUVERNANCE = ['cadrage', 'hld', 'securite', 'conformite', 'pv_recette', 'retour_arriere'] as const
/** Décisions proposées dans la fenêtre de décision ; « acceptée sous réserve » s'y ajoute avec les réserves (UX-E37, étape S4). */
export const DECISIONS_COMITE = ['validee', 'rejetee', 'reportee'] as const
export type TypeDocument = (typeof TYPES_DOCUMENT_GOUVERNANCE)[number]
export type DecisionComite = (typeof DECISIONS_COMITE)[number] | 'validee_sous_reserve'
/** État d'une release devant le comité, **calculé par le serveur** (RG-MEP-023). */
export type EtatRelease = 'pas_inscrite' | 'a_valider' | DecisionComite

export type { ReleaseApi, DocumentApi, NcApi, SeanceMepApi, GestesInitiativeMepApi, VueInitiativeMepApi, VueSeanceApi } from '~/api/mep.types'

type Couleur = 'conforme' | 'ecart' | 'attente' | 'brouillon'
const COULEURS: Record<EtatRelease, Couleur> = { pas_inscrite: 'brouillon', a_valider: 'attente', validee: 'conforme', validee_sous_reserve: 'attente', rejetee: 'ecart', reportee: 'attente' }
/** Teinte de la pastille d'un état servi (présentation seulement). */
export const couleurEtatRelease = (etat: EtatRelease): Couleur => COULEURS[etat]
