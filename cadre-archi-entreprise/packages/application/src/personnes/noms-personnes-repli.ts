import type { NomsPersonnes, PersonneAffichee } from '../ports/noms-personnes.ts'
import { ID_SYSTEME } from './noms-personnes-annuaire.ts'

/** Un identifiant lisible : au moins deux mots de lettres séparés par `.`, `_` ou `-` (`dr.lacroix`, `jean-marc.petit`). `systeme` et les identifiants opaques n'en sont pas. */
const IDENTIFIANT_NOMINATIF = /^\p{L}+(?:[._-]\p{L}+)+$/u
const majuscule = (mot: string): string => (mot.length === 1 ? `${mot.toUpperCase()}.` : `${mot.charAt(0).toUpperCase()}${mot.slice(1)}`)

/**
 * Nom lisible déduit d'un identifiant de personne (`dr.lacroix` → `Dr Lacroix`, `a.durand` → `A. Durand`) : `undefined` quand l'identifiant n'a pas cette forme.
 * Pur : ne lit rien, n'invente aucune donnée.
 */
export const nomDepuisIdentifiant = (id: string): string | undefined => {
  if (!IDENTIFIANT_NOMINATIF.test(id)) return undefined
  return id.toLowerCase().split(/[._-]/).filter((m) => m !== '').map(majuscule).join(' ')
}

/**
 * Noms des personnes quand aucun annuaire n'est branché (essai local, client sans annuaire) : au lieu de l'identifiant brut, le nom qu'il laisse lire. Un identifiant
 * qui n'est pas nominatif reste absent : l'écran garde alors l'identifiant. Jamais de direction. Remplacé par l'annuaire dès qu'il est actif.
 */
export class NomsPersonnesRepli implements NomsPersonnes {
  async noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    return Object.fromEntries(identifiants.flatMap((id) => {
      if (id === ID_SYSTEME) return [[id, { nom: 'Cadre', direction: null }] as const]
      const nom = nomDepuisIdentifiant(id)
      return nom === undefined ? [] : [[id, { nom, direction: null }] as const]
    }))
  }
}
