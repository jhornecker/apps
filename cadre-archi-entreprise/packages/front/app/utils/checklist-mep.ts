import type { PointChecklistApi, RubriqueMepApi } from '~/api/checklist-mep.types'

export type { PointChecklistApi, RubriqueMepApi, QuiRemplitApi, VueChecklistMepApi } from '~/api/checklist-mep.types'

export const RUBRIQUES_MEP = ['contenu', 'pret', 'risques', 'retour_arriere', 'exploitation'] as const satisfies readonly RubriqueMepApi[]
export const QUI_REMPLIT = ['porteur', 'responsable_production', 'architecte'] as const

/** Identifiant d'un point manuel nouveau : le libellé en minuscules sans accents, `_` entre les mots, 40 caractères au plus, unique dans la liste (`_2`, `_3`…). Le serveur revalide. */
export const idPointDepuisLibelle = (libelle: string, existants: readonly string[]): string => {
  const base = libelle.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 34).replace(/_+$/, '') || 'point'
  const pris = new Set(existants)
  // Le préfixe `cadre_` est réservé aux points Cadre, y compris pour les suffixes de doublon.
  const racine = base.startsWith('cadre_') ? `p_${base}`.slice(0, 40) : base
  let id = racine
  for (let n = 2; pris.has(id); n++) id = `${racine.slice(0, 36)}_${n}`
  return id
}

/** Déplace le point d'un rang (−1 monte, +1 descend) ; la liste est rendue telle quelle aux bornes. */
export const deplacer = (points: readonly PointChecklistApi[], index: number, sens: -1 | 1): PointChecklistApi[] => {
  const cible = index + sens
  const copie = [...points]
  const a = copie[index]
  const b = copie[cible]
  if (a === undefined || b === undefined) return copie
  copie[index] = b
  copie[cible] = a
  return copie
}
