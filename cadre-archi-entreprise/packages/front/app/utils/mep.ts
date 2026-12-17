/**
 * Mises en production et comité de mise en production (UX-E16) : types des réponses du serveur (`GET /objets/:id/mises-en-production`,
 * `GET /instances/:seance/mises-en-production`). Le serveur calcule l'état des releases, le blocage et les gestes permis : le front les affiche tels quels.
 */

/** Documents du comité de mise en production. */
export const TYPES_DOCUMENT = ['hld', 'securite', 'conformite'] as const
/** Documents de gouvernance d'une initiative : la note de cadrage (porte B) s'ajoute aux trois du comité. */
export const TYPES_DOCUMENT_GOUVERNANCE = ['cadrage', 'hld', 'securite', 'conformite', 'pv_recette', 'retour_arriere'] as const
/** Verdicts du comité (UX-E37) : les quatre boutons du bloc Verdict, dans l'ordre de la maquette. `validee` s'affiche « Acceptée ». */
export const DECISIONS_COMITE = ['validee', 'validee_sous_reserve', 'reportee', 'rejetee'] as const
export type TypeDocument = (typeof TYPES_DOCUMENT_GOUVERNANCE)[number]
export type DecisionComite = (typeof DECISIONS_COMITE)[number]
/** État d'une release devant le comité, **calculé par le serveur** (RG-MEP-023). */
export type EtatRelease = 'pas_inscrite' | 'a_valider' | DecisionComite

export type { FicheApi, LigneFicheApi, ReserveApi, EtatPointApi, RubriqueMepApi, ReleaseApi, DocumentApi, NcApi, SeanceMepApi, GestesInitiativeMepApi, VueInitiativeMepApi, VueSeanceApi } from '~/api/mep.types'

type Couleur = 'conforme' | 'ecart' | 'attente' | 'brouillon'
const COULEURS: Record<EtatRelease, Couleur> = { pas_inscrite: 'brouillon', a_valider: 'attente', validee: 'conforme', validee_sous_reserve: 'attente', rejetee: 'ecart', reportee: 'attente' }
/** Teinte de la pastille d'un état servi (présentation seulement). */
export const couleurEtatRelease = (etat: EtatRelease): Couleur => COULEURS[etat]

/** Les quatre blocs de la fiche (maquette) et les rubriques qu'ils regroupent, dans l'ordre d'affichage. */
export const BLOCS_FICHE = [
  { cle: 'contenu', rubriques: ['contenu'] },
  { cle: 'pret', rubriques: ['pret'] },
  { cle: 'risques', rubriques: ['risques'] },
  { cle: 'retour_exploitation', rubriques: ['retour_arriere', 'exploitation'] },
] as const
export const ETATS_POINT = ['fait', 'manque', 'na'] as const

/** Heure de bascule servie (« 21:00 ») montrée à la française : « 21h », « 21h30 ». Présentation seulement. */
export const heureCourte = (hhmm: string): string => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (m === null) return hhmm
  return `${Number(m[1])}h${m[2] === '00' ? '' : m[2]}`
}
