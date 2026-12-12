import type { ParametrageApi } from '~/api/parametrage.types'
export type { PortefeuilleApi, ParametrageApi } from '~/api/parametrage.types'

export const PARAMETRAGE_VIDE: ParametrageApi = { origines: [], portefeuilles: [], erreur: null, source: 'defaut' }

/** Libellé du portefeuille (fichier de paramétrage) ; le code lui-même s'il n'y figure plus : un code inconnu reste lisible, jamais caché. */
export const libellePortefeuille = (p: ParametrageApi, code: string): string => p.portefeuilles.find((x) => x.code === code)?.libelle ?? code

/** Nombre de teintes d'origine définies par le thème (`--origine-1` à `--origine-N`) ; `--origine-0` est la teinte neutre. */
export const NB_TEINTES_ORIGINE = 6

/** Teinte d'une origine : son rang dans la liste paramétrée (stable), repli sur le neutre (0) pour une origine absente ou inconnue. */
export const teinteOrigine = (origines: readonly string[], code: string | null | undefined): number => {
  const rang = code === null || code === undefined ? -1 : origines.indexOf(code)
  return rang < 0 ? 0 : (rang % NB_TEINTES_ORIGINE) + 1
}
