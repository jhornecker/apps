import { nomDepuisIdentifiant } from '@cadre/domaine'

// Rejeu du 16 décembre (Q1, Q2, Q4, Q6, Q53) : l'assistant citait « dr.lacroix » ou « h.vidal » là où l'écran dit « Dr Lacroix ». Les lectures donnent les identifiants ET une
// table `noms` (annuaire) ; ici le code remplace l'identifiant par le nom dans les champs de personne, pour que le modèle n'ait jamais à faire la correspondance lui-même.

/** Champs dont la valeur est une personne : désignations, auteurs de gestes, sponsors et participants. */
const CHAMPS_PERSONNE: ReadonlySet<string> = new Set([
  'porteur', 'responsable', 'responsableMetier', 'responsableIt', 'decideur', 'proprietaire', 'sponsor', 'membres', 'participants', 'animateur', 'architecteReferent',
  'par', 'auteur', 'creePar', 'modifiePar', 'cloturePar', 'validePar', 'valideePar', 'complexiteValidePar', 'ajoutePar', 'demandeePar', 'qualifiePar', 'importePar', 'inscritPar', 'decidePar', 'grapheValidePar',
])

type Noms = Readonly<Record<string, { readonly nom?: string }>>

const nommer = (v: unknown, noms: Noms): unknown => {
  if (typeof v === 'string') {
    const un = (m: string): string => { const t = m.trim(); return noms[t]?.nom ?? nomDepuisIdentifiant(t) ?? m }
    const lu = v.split(',').map(un)
    return lu.every((m, k) => m === v.split(',')[k]) ? v : lu.map((m) => m.trim()).join(', ')
  }
  if (Array.isArray(v)) return v.map((x) => nommer(x, noms))
  if (v !== null && typeof v === 'object' && 'annuaire' in v && typeof (v as { annuaire: unknown }).annuaire === 'string') {
    const id = (v as { annuaire: string }).annuaire
    return noms[id]?.nom ?? nomDepuisIdentifiant(id) ?? id
  }
  return v
}

const DATE_ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/g
/** Une date ISO dans un titre (« Design authority du 2026-12-17 ») se dit JJ/MM/AAAA, comme à l'écran (rejeu du 16 décembre, Q5, Q12, Q34, Q35). */
export const titreLisible = (titre: string): string => titre.replace(DATE_ISO, '$3/$2/$1')

/** Remplace, dans une lecture, les identifiants de personne par leur nom affiché (table `noms` de la lecture, à défaut le nom déduit de l'identifiant). Ne touche à rien d'autre. */
export const avecNomsLisibles = (donnee: unknown, noms: Noms = {}): unknown => {
  if (Array.isArray(donnee)) return donnee.map((x) => avecNomsLisibles(x, noms))
  if (donnee === null || typeof donnee !== 'object') return donnee
  const propres = (donnee as { noms?: unknown }).noms
  const table: Noms = propres !== null && typeof propres === 'object' ? { ...noms, ...(propres as Noms) } : noms
  return Object.fromEntries(Object.entries(donnee).map(([cle, v]) => [cle, cle === 'noms' ? v : cle === 'titre' && typeof v === 'string' ? titreLisible(v) : CHAMPS_PERSONNE.has(cle) ? nommer(v, table) : avecNomsLisibles(v, table)]))
}
