declare const __MAQUETTE__: boolean | undefined

/**
 * Mises en production et comité de mise en production : écrans présents **en maquette seulement** (le serveur n'existe pas encore, il est simulé par
 * `packages/maquette/src/simule-mep.ts`). Seule la construction maquette les montre (`__MAQUETTE__` vrai ; absent sous test, donc masqués). La production ne les montre pas tant que la LLD et le serveur ne sont pas livrés.
 */
export const mepDisponible = (): boolean => typeof __MAQUETTE__ !== 'undefined' && __MAQUETTE__

export const TYPES_DOCUMENT = ['hld', 'securite', 'conformite'] as const
export type TypeDocument = (typeof TYPES_DOCUMENT)[number]
export type DecisionComite = 'validee' | 'rejetee' | 'reportee'

export type ReleaseApi = {
  id: string; initiative: string; titreInitiative: string; lot: string | null; titreLot: string | null; version: string
  prevue: string | null; reelle: string | null; seance: string | null; dateSeance: string | null; decision: DecisionComite | null
  commentaire: string; documents: { type: TypeDocument; fourni: boolean }[]; nc: string | null
}
export type DocumentApi = { type: TypeDocument; lien: { url: string; libelle: string; par: string; le: string } | null }
export type NcApi = { id: string; initiative: string; release: string; intitule: string; description: string; bloquante: boolean; levee: boolean }
export type SeanceApi = { id: string; date: string }
export type VueInitiativeMepApi = { documents: DocumentApi[]; releases: ReleaseApi[]; ncs: NcApi[]; lots: { id: string; titre: string }[]; seances: SeanceApi[] }
export type VueSeanceApi = { seance: SeanceApi; releases: ReleaseApi[]; inscriptibles: ReleaseApi[] }

export const couleurDecision = (d: DecisionComite | null): 'conforme' | 'ecart' | 'attente' | 'brouillon' =>
  d === 'validee' ? 'conforme' : d === 'rejetee' ? 'ecart' : d === 'reportee' ? 'attente' : 'brouillon'

/** Clé de l'état d'une release devant le comité : `pas_inscrite`, `a_valider`, ou la décision. */
export const etatRelease = (r: Pick<ReleaseApi, 'seance' | 'decision'>): string => r.decision ?? (r.seance === null ? 'pas_inscrite' : 'a_valider')
export const couleurEtat = (r: Pick<ReleaseApi, 'seance' | 'decision'>): 'conforme' | 'ecart' | 'attente' | 'brouillon' =>
  r.decision === null ? (r.seance === null ? 'brouillon' : 'attente') : couleurDecision(r.decision)
