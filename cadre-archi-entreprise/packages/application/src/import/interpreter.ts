import {
  Echeance, Objet, schemaIdDuType, type ErreurLigne, type Lien, type TypeImportable,
} from '@cadre/domaine'
import { CODE_FAMILLE } from '../commandes/referentiel.ts'
import { feuilleDeType, type Colonne } from './gabarits.ts'

export type Interprete = {
  readonly id: string
  /** Champs de l'objet fournis (typés), sans les liens ni l'ID. */
  readonly champs: Record<string, unknown>
  readonly liens: readonly Lien[]
  readonly erreurs: readonly ErreurLigne[]
}

const CODE_NEUTRE = /^[a-z][a-z0-9_]*$/
const separer = (v: string): string[] => v.split(';').map((s) => s.trim()).filter((s) => s !== '')

/** Valeur d'une colonne : `undefined` si vide, sinon la valeur typée, ou un code d'erreur. */
const lireColonne = (c: Colonne, texte: string, type: TypeImportable): { valeur?: unknown; erreur?: ErreurLigne['code'] } => {
  switch (c.genre) {
    case 'texte':
      return { valeur: texte }
    case 'entier':
      return /^\d{1,4}$/.test(texte) ? { valeur: Number(texte) } : { erreur: 'nombre_invalide' }
    case 'code':
      return c.valeurs?.includes(texte) === true ? { valeur: texte } : { erreur: 'code_inconnu' }
    case 'codes': {
      const l = separer(texte)
      return l.every((v) => CODE_NEUTRE.test(v)) ? { valeur: l } : { erreur: 'code_inconnu' }
    }
    case 'textes':
      return { valeur: separer(texte) }
    case 'echeance':
      return Echeance.safeParse(texte).success ? { valeur: texte } : { erreur: 'date_invalide' }
    case 'id':
    case 'ids': {
      const schema = schemaIdDuType(c.lien?.cible ?? type)
      const l = c.genre === 'id' ? [texte] : separer(texte)
      return l.every((v) => schema.safeParse(v).success) ? { valeur: l } : { erreur: 'id_invalide' }
    }
  }
}

/** Par défaut du schéma quand la colonne est absente (statut) : posé à la construction, pas ici. */
const DEFAUTS = {
  regle: () => ({ statut: 'active', origine: 'architecte', version: 1 }),
  enjeu: (champs: Record<string, unknown>) => ({ statut: champs['origine'] === 'sdsi' ? 'valide' : 'propose' }),
  gap: () => ({ statut: 'ouvert' }),
  application: () => ({ statut: 'actuelle' }),
  initiative: () => ({ statut: 'brouillon' }),
} as const satisfies Record<TypeImportable, (champs: Record<string, unknown>) => object>

const PLACEHOLDER = { creeLe: '2000-01-01', creePar: 'import', modifieLe: '2000-01-01', modifiePar: 'import' }

/** Objet complet à partir des champs lus ; les dates et auteurs sont posés par l'appelant. */
export const construire = (
  type: TypeImportable,
  id: string,
  champs: Record<string, unknown>,
  liens: readonly Lien[],
  base: { creeLe: string; creePar: string; modifieLe: string; modifiePar: string } = PLACEHOLDER,
): object => ({ ...DEFAUTS[type](champs), ...champs, id, type, liens, ...base })

/** Lit les cellules (texte) d'un objet préparé : erreurs par colonne, champs typés, liens. N'écrit rien et ne lit rien. */
export const interpreter = (type: TypeImportable, brut: Readonly<Record<string, string>>): Interprete => {
  const feuille = feuilleDeType(type)
  const erreurs: ErreurLigne[] = []
  const champs: Record<string, unknown> = {}
  const liens: Lien[] = []
  for (const c of feuille.colonnes) {
    const texte = (brut[c.cle] ?? '').trim()
    if (texte === '') {
      if (c.obligatoire) erreurs.push({ colonne: c.cle, code: 'requis' })
      continue
    }
    const lu = lireColonne(c, texte, type)
    if (lu.erreur !== undefined) {
      erreurs.push({ colonne: c.cle, code: c.cle === 'id' ? 'id_invalide' : lu.erreur })
      continue
    }
    if (c.cle === 'id') continue
    if (c.lien !== undefined) {
      for (const cible of lu.valeur as string[]) liens.push({ type: c.lien.type, cible, ...c.lien.attributs } as Lien)
    } else champs[c.cle] = lu.valeur
  }
  const id = (brut['id'] ?? '').trim()
  // Cohérence de l'ID d'une règle avec sa famille (`REG-DON-01` ↔ `donnees`).
  const famille = champs['famille']
  if (type === 'regle' && typeof famille === 'string' && !erreurs.some((e) => e.colonne === 'id' || e.colonne === 'famille')) {
    const code = CODE_FAMILLE[famille as keyof typeof CODE_FAMILLE]
    if (!id.startsWith(`REG-${code}-`)) erreurs.push({ colonne: 'id', code: 'id_famille_incoherente' })
  }
  // Contrôle d'ensemble par le schéma : bornes (années, notes), cohérences que les colonnes ne couvrent pas.
  const noms = new Set(feuille.colonnes.map((c) => c.cle))
  const complet = Objet.safeParse(construire(type, id, champs, liens))
  if (!complet.success) {
    for (const p of complet.error.issues) {
      const colonne = String(p.path[0] ?? '')
      if (colonne === 'id' || colonne === 'liens' || !noms.has(colonne) || erreurs.some((e) => e.colonne === colonne)) continue
      erreurs.push({ colonne, code: 'valeur_invalide' })
    }
  }
  return { id, champs, liens, erreurs }
}
