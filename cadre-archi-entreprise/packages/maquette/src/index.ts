import { ROLES } from '@cadre/domaine'
import { PERSONNES_MAQUETTE } from './donnees.ts'
import { creerFauxServeur } from './serveur.ts'

export { creerFauxServeur } from './serveur.ts'

const CLE_ROLE = 'cadre-maquette-personne'
const lireRole = (): string | undefined => {
  try {
    return globalThis.sessionStorage?.getItem(CLE_ROLE) ?? undefined
  } catch {
    return undefined
  }
}
const retenirRole = (role: string | null): void => {
  try {
    if (role === null) globalThis.sessionStorage?.removeItem(CLE_ROLE)
    else globalThis.sessionStorage?.setItem(CLE_ROLE, role)
  } catch {
    // Stockage indisponible : le rôle ne survit pas à un rechargement, rien d'autre ne change.
  }
}

/** Un seul faux serveur par page : son état est celui de la maquette. Le rôle choisi survit à un rechargement (session du navigateur). */
const initial = lireRole()
const personneInitiale = PERSONNES_MAQUETTE.find((p) => p.id === initial)
const serveur = creerFauxServeur(personneInitiale?.role ?? 'architecte', personneInitiale?.id)
export const porteFetch = serveur.fetcher
export const porteBrut = serveur.brut
export const reinitialiser = (): void => {
  serveur.reinitialiser()
  retenirRole(null)
}
/** Personnes proposées par le sélecteur du bandeau : chacune avec son rôle. */
export const personnesMaquette: readonly { id: string; role: string | null }[] = PERSONNES_MAQUETTE
export const personneMaquette = (): string => serveur.personneCourante()
export const definirPersonneMaquette = (id: string): void => {
  serveur.definirPersonne(id)
  retenirRole(id)
}
/** Rôles du domaine (compatibilité) : choisir un rôle prend la première personne de ce rôle. */
export const rolesMaquette: readonly string[] = ROLES
export const roleMaquette = (): string => serveur.roleCourant() ?? ''
export const definirRoleMaquette = (role: string): void => {
  serveur.definirRole(role)
  retenirRole(serveur.personneCourante())
}
