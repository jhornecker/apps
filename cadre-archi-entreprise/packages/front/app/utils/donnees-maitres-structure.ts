/**
 * Structure d'une donnée maître (UX-E38) : l'agrégat (la donnée) et ses Value objects, avec les références vers d'autres données maîtres **par ID**.
 * Le serveur la sert et l'enregistre (`structure` de la fiche, `enregistrerStructure`) ; ici, seulement les types d'édition et des fonctions pures.
 */
export type Cardinalite = 'un' | 'un_n' | 'zero_n'
export const CARDINALITES: readonly Cardinalite[] = ['un', 'un_n', 'zero_n']
export type ValueObject = { cle: string; nom: string; cardinalite: Cardinalite; attributs: string[] }
/** Structure en cours d'édition : `references` sont des ID de données maîtres. */
export type Structure = { attributs: string[]; valueObjects: ValueObject[]; references: string[] }

/** Copie éditable de la structure servie (la révision et les titres ne sont pas édités). */
export const depuisServeur = (s: { attributs: readonly string[]; valueObjects: readonly ValueObject[]; references: readonly { id: string }[] }): Structure => ({
  attributs: [...s.attributs], valueObjects: s.valueObjects.map((v) => ({ ...v, attributs: [...v.attributs] })), references: s.references.map((r) => r.id),
})
/** Structure à envoyer : libellés sans espaces autour, attributs laissés vides retirés (le serveur refuse un libellé vide). */
export const pourEnvoi = (s: Structure): Structure => {
  const propres = (l: readonly string[]): string[] => l.map((a) => a.trim()).filter((a) => a !== '')
  return { attributs: propres(s.attributs), valueObjects: s.valueObjects.map((v) => ({ ...v, nom: v.nom.trim(), attributs: propres(v.attributs) })), references: [...s.references] }
}
export const estVide = (s: Structure): boolean => s.attributs.length + s.valueObjects.length + s.references.length === 0

/** Brouillon de départ proposé en édition quand la structure est vide : jamais écrit avant « Enregistrer » (Q3 de la LLD). */
export const structureDepart = (cle: string, statut: string, identite: string): Structure => ({
  attributs: [cle, statut],
  valueObjects: [{ cle: 'identite', nom: identite, cardinalite: 'un', attributs: [] }],
  references: [],
})

/** Clé unique pour un nouveau Value object. */
const cleLibre = (s: Structure, base: string): string => {
  let n = s.valueObjects.length + 1
  while (s.valueObjects.some((v) => v.cle === `${base}_${String(n)}`)) n++
  return `${base}_${String(n)}`
}
export const ajouterValueObject = (s: Structure, nom: string): { structure: Structure; cle: string } => {
  const cle = cleLibre(s, 'vo')
  return { cle, structure: { ...s, valueObjects: [...s.valueObjects, { cle, nom, cardinalite: 'un', attributs: [] }] } }
}
export const modifierValueObject = (s: Structure, cle: string, maj: Partial<Omit<ValueObject, 'cle'>>): Structure => ({ ...s, valueObjects: s.valueObjects.map((v) => (v.cle === cle ? { ...v, ...maj } : v)) })
export const retirerValueObject = (s: Structure, cle: string): Structure => ({ ...s, valueObjects: s.valueObjects.filter((v) => v.cle !== cle) })
export const ajouterReference = (s: Structure, id: string): Structure => (s.references.includes(id) ? s : { ...s, references: [...s.references, id] })
export const retirerReference = (s: Structure, id: string): Structure => ({ ...s, references: s.references.filter((r) => r !== id) })
