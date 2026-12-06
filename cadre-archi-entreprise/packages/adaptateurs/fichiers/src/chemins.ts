import { resolve, sep } from 'node:path'
import { ObjetId, typeDepuisId, type TypeObjet } from '@cadre/domaine'

export const DOSSIER_PAR_TYPE = {
  initiative: 'initiatives',
  decision: 'decisions',
  regle: 'regles',
  gap: 'gaps',
  enjeu: 'enjeux',
  capacite: 'capacites',
  application: 'applications',
  nc: 'nc',
  instance: 'instances',
  scenario: 'scenarios',
  exercice: 'exercices',
  technologie: 'technologies',
  evaluation: 'evaluations',
} as const satisfies Record<TypeObjet, string>

export const sousRacine = (racine: string, ...segments: string[]): string | null => {
  const base = resolve(racine)
  const chemin = resolve(base, ...segments)
  return chemin.startsWith(base + sep) ? chemin : null
}

/** Chemin d'un objet, dérivé d'un ID validé par son motif ; `null` si l'ID est invalide ou sort de la racine. */
export const cheminObjet = (racine: string, id: string): string | null => {
  const type = ObjetId.safeParse(id).success ? typeDepuisId(id) : null
  return type === null ? null : sousRacine(racine, DOSSIER_PAR_TYPE[type], `${id}.md`)
}

export const cheminHistorique = (racine: string, id: string): string | null =>
  ObjetId.safeParse(id).success ? sousRacine(racine, '_historique', id) : null

export const cheminCorbeille = (racine: string, id: string): string | null => {
  const type = ObjetId.safeParse(id).success ? typeDepuisId(id) : null
  return type === null ? null : sousRacine(racine, '_corbeille', DOSSIER_PAR_TYPE[type], `${id}.md`)
}
