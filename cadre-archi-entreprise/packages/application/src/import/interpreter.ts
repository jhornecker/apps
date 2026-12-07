import {
  CodeParametre, DateSouhaitee, Echeance, LotInitiative, MontantSigne, Objet, schemaIdDuType, type ErreurLigne, type Lien, type SaisieWsjf, type TypeObjet, type TypePrepare,
} from '@cadre/domaine'
import { CODE_FAMILLE } from '../commandes/referentiel.ts'
import { composer, type NotationLue } from './collecte.ts'
import { feuilleDeType, type Colonne, type TypeFeuille } from './gabarits.ts'

/** Lien vers un autre objet du même lot (`#ia:3`), résolu à l'intégration vers l'ID alloué à la cible. */
export type RefInterne = {
  readonly colonne: string
  readonly cle: string
  readonly type: Lien['type']
  readonly attributs: Readonly<Record<string, string>>
}

/** Référence interne portée par un champ (le parent d'une capacité) : résolue vers l'ID alloué à la cible. */
export type RefChamp = { readonly colonne: string; readonly cle: string }

export type Interprete = {
  readonly id: string
  /** Champs de l'objet fournis (typés), sans les liens ni l'ID. */
  readonly champs: Record<string, unknown>
  readonly liens: readonly Lien[]
  /** Liens vers des objets du lot (jamais dans `liens` : leur cible n'a pas encore d'ID). */
  readonly refs: readonly RefInterne[]
  /** Références internes portées par un champ (jamais dans `champs` : la cible n'a pas encore d'ID). */
  readonly refsChamps: readonly RefChamp[]
  /** Critères et utilisateurs d'une application (UX-E11-F02) : posés à l'intégration avec leur trace, jamais dans `champs`. */
  readonly notation: NotationLue | null
  /** Notes de valeur fournies (UX-E11-F02) : une fusion ne touche que celles-là. */
  readonly saisieWsjf: SaisieWsjf | null
  readonly erreurs: readonly ErreurLigne[]
}

export const REF_INTERNE = /^#([a-z]+:\d+)$/

const CODE_NEUTRE = /^[a-z][a-z0-9_]*$/
const separer = (v: string): string[] => v.split(';').map((s) => s.trim()).filter((s) => s !== '')

/** Un lot de la feuille `lots` : titre, statut et livrables contrôlés par le schéma du lot (l'ID réel est attribué à l'intégration). */
const validerLot = (champs: Record<string, unknown>) =>
  LotInitiative.safeParse({ id: 'INI-000-L1', titre: champs['titre'], statut: champs['statut'] ?? 'a_planifier', livrables: champs['livrables'] ?? null, liens: [] })

/** Valeur d'une colonne : `undefined` si vide, sinon la valeur typée, ou un code d'erreur. */
const lireColonne = (c: Colonne, texte: string, type: TypeFeuille): { valeur?: unknown; erreur?: ErreurLigne['code'] } => {
  switch (c.genre) {
    case 'texte':
      return { valeur: texte }
    case 'entier':
      return /^\d{1,4}$/.test(texte) ? { valeur: Number(texte) } : { erreur: 'nombre_invalide' }
    case 'montant': {
      // Euros entiers signés (UX-E11-F02, RG-COL-15) : ni décimale, ni séparateur ; bornés par `MontantSigne`.
      const n = /^-?\d{1,13}$/.test(texte) ? MontantSigne.safeParse(Number(texte)) : undefined
      return n?.success === true ? { valeur: n.data } : { erreur: 'nombre_invalide' }
    }
    case 'code':
      return c.valeurs?.includes(texte) === true ? { valeur: texte } : { erreur: 'code_inconnu' }
    case 'codes': {
      const l = separer(texte)
      const connu = (v: string): boolean => (c.valeurs === undefined ? CODE_NEUTRE.test(v) : c.valeurs.includes(v))
      return l.every(connu) ? { valeur: l } : { erreur: 'code_inconnu' }
    }
    case 'textes':
      return { valeur: separer(texte) }
    case 'echeance':
      return Echeance.safeParse(texte).success ? { valeur: texte } : { erreur: 'date_invalide' }
    case 'trimestre':
      return DateSouhaitee.safeParse(texte).success ? { valeur: texte } : { erreur: 'date_invalide' }
    case 'param':
      return CodeParametre.safeParse(texte).success ? { valeur: texte } : { erreur: 'valeur_invalide' }
    case 'ref':
      return type !== 'lot' && type !== 'portefeuille' && schemaIdDuType(type).safeParse(texte).success ? { valeur: texte } : { erreur: 'id_invalide' }
    case 'id':
    case 'ids': {
      const cible: TypeObjet | undefined = c.cible ?? c.lien?.cible ?? (type === 'lot' || type === 'portefeuille' ? undefined : type)
      if (cible === undefined) return { erreur: 'id_invalide' }
      const schema = schemaIdDuType(cible)
      const l = c.genre === 'id' ? [texte] : separer(texte)
      return l.every((v) => schema.safeParse(v).success) ? { valeur: c.cible !== undefined && c.genre === 'id' ? texte : l } : { erreur: 'id_invalide' }
    }
  }
}

/** Par défaut du schéma quand la colonne est absente (statut) : posé à la construction, pas ici. */
const DEFAUTS = {
  regle: () => ({ statut: 'active', origine: 'architecte', version: 1 }),
  enjeu: (champs: Record<string, unknown>) => ({ statut: champs['origine'] === 'sdsi' ? 'valide' : 'propose' }),
  gap: () => ({ statut: 'ouvert' }),
  application: () => ({ statut: 'actuelle' }),
  capacite: () => ({ statut: 'active' }),
  initiative: () => ({ statut: 'brouillon' }),
  lot: () => ({ statut: 'a_planifier' }),
  portefeuille: () => ({}),
} as const satisfies Record<TypeFeuille, (champs: Record<string, unknown>) => object>

const PLACEHOLDER = { creeLe: '2000-01-01', creePar: 'import', modifieLe: '2000-01-01', modifiePar: 'import' }

/** Objet complet à partir des champs lus ; les dates et auteurs sont posés par l'appelant. */
export const construire = (
  type: TypePrepare,
  id: string,
  champs: Record<string, unknown>,
  liens: readonly Lien[],
  base: { creeLe: string; creePar: string; modifieLe: string; modifiePar: string } = PLACEHOLDER,
): object => ({ ...DEFAUTS[type](champs), ...champs, id, type, liens, ...base })

/**
 * Lit les cellules (texte) d'un objet préparé : erreurs par colonne, champs typés, liens. N'écrit rien et ne lit rien.
 * `idAttribue` : l'objet vient de l'assistant et n'a pas d'ID (il le reçoit à l'intégration) : la colonne `id` est ignorée.
 */
export const interpreter = (type: TypeFeuille, brut: Readonly<Record<string, string>>, options: { idAttribue?: boolean } = {}): Interprete => {
  const idAttribue = options.idAttribue === true
  const feuille = feuilleDeType(type)
  const erreurs: ErreurLigne[] = []
  let champs: Record<string, unknown> = {}
  const liens: Lien[] = []
  const refs: RefInterne[] = []
  const refsChamps: RefChamp[] = []
  for (const c of feuille.colonnes) {
    if (idAttribue && c.cle === 'id') continue
    const texte = (brut[c.cle] ?? '').trim()
    if (texte === '') {
      if (c.obligatoire) erreurs.push({ colonne: c.cle, code: 'requis' })
      continue
    }
    if (c.genre === 'ref' && idAttribue) {
      // Parent désigné par la clé d'un autre objet du lot (`#ia:3`) : résolu à l'intégration, après celle de la cible.
      const m = REF_INTERNE.exec(texte)
      if (m?.[1] !== undefined) {
        refsChamps.push({ colonne: c.cle, cle: m[1] })
        continue
      }
    }
    if (c.lien !== undefined && (c.genre === 'id' || c.genre === 'ids')) {
      // Valeurs d'une colonne de lien : ID du référentiel, ou (objets de l'assistant) référence `#cle` vers un objet du lot.
      const valeurs = c.genre === 'id' ? [texte] : separer(texte)
      const schema = schemaIdDuType(c.lien.cible)
      const ids: string[] = []
      let valide = true
      for (const v of valeurs) {
        const m = idAttribue ? REF_INTERNE.exec(v) : null
        if (m?.[1] !== undefined) refs.push({ colonne: c.cle, cle: m[1], type: c.lien.type, attributs: c.lien.attributs })
        else if (schema.safeParse(v).success) ids.push(v)
        else valide = false
      }
      if (valide) for (const cible of ids) liens.push({ type: c.lien.type, cible, ...c.lien.attributs } as Lien)
      else erreurs.push({ colonne: c.cle, code: 'id_invalide' })
      continue
    }
    const lu = lireColonne(c, texte, type)
    if (lu.erreur !== undefined) {
      erreurs.push({ colonne: c.cle, code: c.cle === 'id' ? 'id_invalide' : lu.erreur })
      continue
    }
    if (c.cle === 'id') continue
    if (c.lien === undefined) champs[c.cle] = lu.valeur
    else for (const cible of lu.valeur as string[]) liens.push({ type: c.lien.type, cible, ...c.lien.attributs } as Lien)
  }
  // Colonnes de la collecte (UX-E11-F02) : converties en champs du modèle, contrôlées par les règles du domaine.
  const compose = composer(type, champs)
  for (const e of compose.erreurs) if (!erreurs.some((x) => x.colonne === e.colonne)) erreurs.push(e)
  champs = { ...compose.champs }
  const id = idAttribue ? '' : (brut['id'] ?? '').trim()
  // Cohérence de l'ID d'une règle avec sa famille (`REG-DON-01` ↔ `donnees`).
  const famille = champs['famille']
  if (type === 'regle' && !idAttribue && typeof famille === 'string' && !erreurs.some((e) => e.colonne === 'id' || e.colonne === 'famille')) {
    const code = CODE_FAMILLE[famille as keyof typeof CODE_FAMILLE]
    if (!id.startsWith(`REG-${code}-`)) erreurs.push({ colonne: 'id', code: 'id_famille_incoherente' })
  }
  // Contrôle d'ensemble par le schéma : bornes (années, notes), cohérences que les colonnes ne couvrent pas.
  const noms = new Set(feuille.colonnes.map((c) => c.cle))
  const complet = type === 'lot' ? validerLot(champs) : type === 'portefeuille' ? ({ success: true } as const) : Objet.safeParse(construire(type, id, champs, liens))
  if (!complet.success) {
    for (const p of complet.error.issues) {
      const colonne = String(p.path[0] ?? '')
      if (colonne === 'id' || colonne === 'liens' || !noms.has(colonne) || erreurs.some((e) => e.colonne === colonne)) continue
      erreurs.push({ colonne, code: 'valeur_invalide' })
    }
  }
  // Hiérarchie d'une capacité lisible dans les cellules : une zone n'a pas de parent, les autres niveaux en ont un.
  if (type === 'capacite' && !erreurs.some((e) => e.colonne === 'niveau' || e.colonne === 'parent')) {
    const aParent = typeof champs['parent'] === 'string' || refsChamps.length > 0
    if (champs['niveau'] === 'zone' && aParent) erreurs.push({ colonne: 'parent', code: 'valeur_invalide' })
    if (champs['niveau'] !== undefined && champs['niveau'] !== 'zone' && !aParent) erreurs.push({ colonne: 'parent', code: 'requis' })
  }
  return { id, champs, liens, refs, refsChamps, notation: compose.notation, saisieWsjf: compose.saisieWsjf, erreurs }
}
