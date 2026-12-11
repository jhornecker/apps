declare const __MAQUETTE__: boolean | undefined

/**
 * Mises en production et comité de mise en production : écrans présents **en maquette seulement** (le serveur n'existe pas encore, il est simulé par
 * `packages/maquette/src/simule-mep.ts`). Seule la construction maquette les montre (`__MAQUETTE__` vrai ; vrai aussi sous Vitest, voir `vitest.config.ts`).
 * La production (`__MAQUETTE__` faux) ne les montre pas tant que la LLD et le serveur ne sont pas livrés.
 */
export const mepDisponible = (): boolean => typeof __MAQUETTE__ !== 'undefined' && __MAQUETTE__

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
  etat: EtatRelease; inscriptible: boolean; decidable: boolean
}
export type DocumentApi = { type: TypeDocument; lien: { url: string; libelle: string; par: string; le: string } | null }
export type NcApi = { id: string; initiative: string; release: string; intitule: string; description: string; bloquante: boolean; levee: boolean }
export type SeanceApi = { id: string; date: string }
export type GestesInitiativeMepApi = { documents: boolean; releases: boolean; inscrire: boolean; ncs: boolean }
export type VueInitiativeMepApi = {
  documents: DocumentApi[]; releases: ReleaseApi[]; ncs: NcApi[]; lots: { id: string; titre: string }[]; seances: SeanceApi[]
  /** Non-conformité bloquante qui refuse toute inscription de l'initiative (RG-MEP-042), ou `null`. */
  bloqueePar: string | null
  gestes: GestesInitiativeMepApi
}
export type VueSeanceApi = { seance: SeanceApi; releases: ReleaseApi[]; inscriptibles: ReleaseApi[]; gestes: { inscrire: boolean; decider: boolean } }
export type ListeSeancesApi = { seances: (SeanceApi & { nombre: number })[]; courante: string | null }

type Couleur = 'conforme' | 'ecart' | 'attente' | 'brouillon'
const COULEURS: Record<EtatRelease, Couleur> = { pas_inscrite: 'brouillon', a_valider: 'attente', validee: 'conforme', rejetee: 'ecart', reportee: 'attente' }
/** Teinte de la pastille d'un état servi (présentation seulement). */
export const couleurEtat = (etat: EtatRelease): Couleur => COULEURS[etat]
