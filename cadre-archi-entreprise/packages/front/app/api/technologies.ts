import type { CategorieTechnologie } from '~/utils/technologies'
import type { CyclesSourceApi, EcranTechnologiesApi, LectureTechnologieApi, RechercheProduitsApi } from './technologies.types'
import type { TransportApi } from './transport'

/** Client d'API du référentiel des technologies (UX-E10-L2, L5, L7) : seul endroit où les chemins `technologies/…` et les commandes ci-dessous sont écrits. */
export const PREFIXES = ['technologies/'] as const

/** `requete` : paramètres de l'URL déjà encodés (`a=1&b=2`), rien si vide ; les critères posés partent seuls. */
const avecRequete = (chemin: string, requete: string): string => (requete === '' ? chemin : `${chemin}?${requete}`)

export const creerApiTechnologies = (t: TransportApi) => ({
  lireEcranTechnologies: (e: { requete: string }): Promise<EcranTechnologiesApi> =>
    t.lire<EcranTechnologiesApi>(avecRequete('technologies/ecran', e.requete)),
  lireTechnologie: (e: { id: string }): Promise<LectureTechnologieApi> =>
    t.lire<LectureTechnologieApi>(`technologies/${encodeURIComponent(e.id)}`),
  /** Versions que la source connaît pour une technologie rattachée (architecte). */
  lireCyclesSource: (e: { id: string }): Promise<CyclesSourceApi> =>
    t.lire<CyclesSourceApi>(`technologies/${encodeURIComponent(e.id)}/source-cycles`),
  /** `requete` : `nom=…&q=…`, déjà encodés et bornés. */
  rechercherProduits: (e: { requete: string }): Promise<RechercheProduitsApi> =>
    t.lire<RechercheProduitsApi>(`technologies/produits?${e.requete}`),
  creerTechnologie: (e: { titre: string; categorie: CategorieTechnologie; produitEndoflife: string | null; suiviEndoflife: 'manuel' | null }): Promise<{ id: string }> =>
    t.ecrire<{ id: string }>('commandes/creerTechnologie', 'POST', e),
  rattacherTechnologie: (e: { id: string; produitEndoflife: string | null; suiviEndoflife: 'manuel' | null }): Promise<void> =>
    t.ecrire<undefined>('commandes/rattacherTechnologie', 'POST', e),
  enregistrerVersion: (e: { id: string; cycle: string; ajout?: boolean; dates: Record<string, string | boolean | null>; motif: string | null } | { id: string; cycle: string; suivreSource: true }): Promise<void> =>
    t.ecrire<undefined>('commandes/enregistrerVersion', 'POST', e),
  modifierTechnologie: (e: { id: string; titre?: string; categorie?: CategorieTechnologie }): Promise<void> =>
    t.ecrire<undefined>('commandes/modifierTechnologie', 'POST', e),
  positionnerVersion: (e: { id: string; cycle: string; position: string | null }): Promise<void> =>
    t.ecrire<undefined>('commandes/positionnerVersion', 'POST', e),
  garderCorrection: (e: { id: string; cycle: string }): Promise<void> =>
    t.ecrire<undefined>('commandes/garderCorrection', 'POST', e),
  marquerRelue: (e: { id: string }): Promise<void> =>
    t.ecrire<undefined>('commandes/marquerRelue', 'POST', e),
  /** Sans `id` : toutes les technologies ; avec `id` : une seule (ligne par ligne). */
  synchroniserTechnologies: (id?: string): Promise<{ produits: unknown[] }> =>
    t.ecrire<{ produits: unknown[] }>('commandes/synchroniserTechnologies', 'POST', id === undefined ? {} : { id }),
})
export type ApiTechnologies = ReturnType<typeof creerApiTechnologies>
export const useApiTechnologies = (): ApiTechnologies => creerApiTechnologies(useApi())
