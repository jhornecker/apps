import { ROLES } from '@cadre/domaine'
import { creerFauxServeur } from './serveur.ts'

export { creerFauxServeur } from './serveur.ts'

const CLE_ROLE = 'cadre-maquette-role'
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
const serveur = creerFauxServeur((ROLES as readonly string[]).includes(initial ?? '') ? (initial as (typeof ROLES)[number]) : 'architecte')
export const porteFetch = serveur.fetcher
export const porteBrut = serveur.brut
export const reinitialiser = (): void => {
  serveur.reinitialiser()
  retenirRole(null)
}
/** Rôles proposés par le sélecteur du bandeau : ceux du domaine. */
export const rolesMaquette: readonly string[] = ROLES
export const roleMaquette = (): string => serveur.roleCourant()
export const definirRoleMaquette = (role: string): void => {
  serveur.definirRole(role)
  retenirRole(role)
}
