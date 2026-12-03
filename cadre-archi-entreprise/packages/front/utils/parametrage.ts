/** Paramétrage des portefeuilles et des origines tel que `GET /portefeuilles` le rend (L4-E01-F01). */
/** `instanceLien` : l'instance du portefeuille résolue en objet par le serveur (ID connu), sinon `null` : le texte `instance` reste affiché. */
export type PortefeuilleApi = { code: string; libelle: string; proprietaire: string | null; instance: string | null; instanceLien?: { id: string; titre: string } | null; plafondP1: number | null; /** Extension Budget : absents tant qu'elle est inactive. */ coutJourSquad?: number | null; enveloppes?: readonly { exercice: number; capex: number | null; opex: number | null }[] }
export type ParametrageApi = { origines: readonly string[]; portefeuilles: readonly PortefeuilleApi[]; erreur: string | null; source: 'fichier' | 'defaut' }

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
