/**
 * Mises en production et comité de mise en production (UX-E16) : types des réponses du serveur (`GET /objets/:id/mises-en-production`,
 * `GET /instances/:seance/mises-en-production`). Le serveur calcule l'état des releases, le blocage et les gestes permis : le front les affiche tels quels.
 */

export const TYPES_DOCUMENT = ['hld', 'securite', 'conformite'] as const
export const DECISIONS_COMITE = ['validee', 'rejetee', 'reportee'] as const
export type TypeDocument = (typeof TYPES_DOCUMENT)[number]
export type DecisionComite = (typeof DECISIONS_COMITE)[number]
/** État d'une release devant le comité, **calculé par le serveur** (RG-MEP-023). */
export type EtatRelease = 'pas_inscrite' | 'a_valider' | DecisionComite

export type ReleaseApi = {
  id: string; initiative: string; titreInitiative: string; lot: string | null; titreLot: string | null; version: string
  prevue: string | null; reelle: string | null; seance: string | null; dateSeance: string | null; decision: DecisionComite | null
  commentaire: string; documents: { type: TypeDocument; fourni: boolean }[]; nc: string | null
  /** Servis par le serveur : le front ne les déduit pas. */
  etat: EtatRelease; inscriptible: boolean; decidable: boolean; retirable: boolean; passages: number
}
export type DocumentApi = { type: TypeDocument; lien: { url: string; libelle: string; par: string; le: string } | null }
export type NcApi = { id: string; initiative: string; release: string | null; intitule: string; description: string; bloquante: boolean; levee: boolean }
export type SeanceMepApi = { id: string; date: string; statut?: string }
export type GestesInitiativeMepApi = { documents: boolean; releases: boolean; inscrire: boolean; ncs: boolean }
export type VueInitiativeMepApi = {
  documents: DocumentApi[]; releases: ReleaseApi[]; ncs: NcApi[]; lots: { id: string; titre: string }[]; seances: SeanceMepApi[]
  /** Non-conformité bloquante qui refuse toute inscription de l'initiative (RG-MEP-042), ou `null`. */
  bloqueePar: string | null
  /** Alertes non bloquantes (Q4) : un des trois documents manque. */
  alertes: 'documents_gouvernance_manquants'[]
  gestes: GestesInitiativeMepApi
}
export type VueSeanceApi = { seance: SeanceMepApi; releases: ReleaseApi[]; inscriptibles: ReleaseApi[]; gestes: { inscrire: boolean; decider: boolean } }

type Couleur = 'conforme' | 'ecart' | 'attente' | 'brouillon'
const COULEURS: Record<EtatRelease, Couleur> = { pas_inscrite: 'brouillon', a_valider: 'attente', validee: 'conforme', rejetee: 'ecart', reportee: 'attente' }
/** Teinte de la pastille d'un état servi (présentation seulement). */
export const couleurEtatRelease = (etat: EtatRelease): Couleur => COULEURS[etat]
