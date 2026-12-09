import { ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

/** Nombre de technologies retenues dans le bloc de la liste des applications. */
export const TECHNOLOGIES_AFFICHEES = 10

export type TechnologieUtilisee = { nom: string; nombre: number }
export type Technologies = {
  /** Technologies distinctes de l'ensemble des applications (hors décommissionnées). */
  distinctes: number
  /** Les plus utilisées, par nombre d'applications décroissant puis nom croissant. */
  principales: readonly TechnologieUtilisee[]
}

/**
 * Technologies de la pile des applications non décommissionnées, comptées par application (une technologie citée deux fois
 * par une même application compte une fois ; la casse est ignorée, la première graphie rencontrée est affichée).
 */
export const technologies =
  (deps: DepsRequete) =>
  async (): Promise<Result<Technologies, ErreurCommande>> => {
    const acces = autoriser(deps, 'technologies')
    if (!acces.ok) return acces
    const comptes = new Map<string, TechnologieUtilisee>()
    const applications = (await tous(deps.index, 'application')).filter((a) => a.statut !== 'decommissionnee').sort((a, b) => a.id.localeCompare(b.id))
    for (const a of applications) {
      for (const cle of new Set(a.stack.map((t) => t.trim().toLowerCase()).filter((t) => t !== ''))) {
        const existant = comptes.get(cle)
        if (existant) existant.nombre += 1
        else comptes.set(cle, { nom: a.stack.find((t) => t.trim().toLowerCase() === cle)?.trim() ?? cle, nombre: 1 })
      }
    }
    const classees = [...comptes.values()].sort((a, b) => b.nombre - a.nombre || a.nom.localeCompare(b.nom))
    return ok({ distinctes: classees.length, principales: classees.slice(0, TECHNOLOGIES_AFFICHEES) })
  }
