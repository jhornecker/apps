import { creerFauxServeur } from './serveur.ts'

export { creerFauxServeur } from './serveur.ts'

/** Un seul faux serveur par page : son état est celui de la maquette. */
const serveur = creerFauxServeur()
export const porteFetch = serveur.fetcher
export const porteBrut = serveur.brut
export const reinitialiser = serveur.reinitialiser
