import { etatQualificationApplication, nombreCriteresSaisis, ok, quadrantTime, type EtatQualification, type AppId, type Application, type ClassementTime, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

/** Une application placée sur le 2x2 (ou listée parmi les non classées). */
export type PointTime = {
  id: AppId
  titre: string
  adequationFonctionnelle: number | null
  santeTechnique: number | null
  /** Les deux notes sont renseignées et leur quadrant diffère du classement enregistré (signalé, jamais corrigé). */
  ecart: boolean
  /** État de qualification, LA définition du Flash et de la fiche d'adéquation (deux notes retenues : qualifiée). */
  etat: EtatQualification
}

export type MatriceTime = {
  /** Applications affichées (placées ou non classées, hors décommissionnées). */
  total: number
  quadrants: Readonly<Record<ClassementTime, readonly PointTime[]>>
  nonClassees: readonly PointTime[]
}

const point = (a: Application): PointTime => ({
  id: a.id,
  titre: a.titre,
  adequationFonctionnelle: a.adequationFonctionnelle,
  santeTechnique: a.santeTechnique,
  etat: etatQualificationApplication({ criteresSaisis: nombreCriteresSaisis(a.criteres), adequationFonctionnelle: a.adequationFonctionnelle, santeTechnique: a.santeTechnique }),
  ecart: a.time !== null && a.adequationFonctionnelle !== null && a.santeTechnique !== null && quadrantTime(a.adequationFonctionnelle, a.santeTechnique) !== a.time,
})

/**
 * Matrice TIME 2x2 (spec, Écrans › 10) : chaque application non décommissionnée dans le quadrant de son classement enregistré,
 * les applications sans classement à part. Calculée à la demande depuis l'index, triée par ID.
 */
export const matriceTime =
  (deps: DepsRequete) =>
  async (): Promise<Result<MatriceTime, ErreurCommande>> => {
    const acces = autoriser(deps, 'matriceTime')
    if (!acces.ok) return acces
    const applications = (await tous(deps.index, 'application')).filter((a) => a.statut !== 'decommissionnee').sort((a, b) => a.id.localeCompare(b.id))
    const quadrants: Record<ClassementTime, PointTime[]> = { migrate: [], invest: [], eliminate: [], tolerate: [] }
    const nonClassees: PointTime[] = []
    for (const a of applications) (a.time === null ? nonClassees : quadrants[a.time]).push(point(a))
    return ok({ total: applications.length, quadrants, nonClassees })
  }
