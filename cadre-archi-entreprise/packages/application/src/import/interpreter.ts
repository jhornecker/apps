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

type LectureColonne = { valeur?: unknown; erreur?: ErreurLigne['code'] }
type LecteurColonne = (c: Colonne, texte: string, type: TypeFeuille) => LectureColonne

const siValide = (valide: boolean, valeur: unknown, erreur: ErreurLigne['code']): LectureColonne => (valide ? { valeur } : { erreur })

/** Euros entiers signés (UX-E11-F02, RG-COL-15) : ni décimale, ni séparateur ; bornés par `MontantSigne`. */
const lireMontant: LecteurColonne = (_c, texte) => {
  const n = /^-?\d{1,13}$/.test(texte) ? MontantSigne.safeParse(Number(texte)) : undefined
  return n?.success === true ? { valeur: n.data } : { erreur: 'nombre_invalide' }
}

const lireCodes: LecteurColonne = (c, texte) => {
  const l = separer(texte)
  const connu = (v: string): boolean => (c.valeurs === undefined ? CODE_NEUTRE.test(v) : c.valeurs.includes(v))
  return siValide(l.every(connu), l, 'code_inconnu')
}

const sansIdPropre = (type: TypeFeuille): boolean => type === 'lot' || type === 'portefeuille'

const lireIds: LecteurColonne = (c, texte, type) => {
  const cible: TypeObjet | undefined = c.cible ?? c.lien?.cible ?? (sansIdPropre(type) ? undefined : (type as TypeObjet))
  if (cible === undefined) return { erreur: 'id_invalide' }
  const schema = schemaIdDuType(cible)
  const l = c.genre === 'id' ? [texte] : separer(texte)
  return siValide(l.every((v) => schema.safeParse(v).success), c.cible !== undefined && c.genre === 'id' ? texte : l, 'id_invalide')
}

/** Un lecteur par genre de colonne : la valeur typée, ou un code d'erreur. */
const LECTEURS: Record<Colonne['genre'], LecteurColonne> = {
  texte: (_c, texte) => ({ valeur: texte }),
  entier: (_c, texte) => siValide(/^\d{1,4}$/.test(texte), Number(texte), 'nombre_invalide'),
  montant: lireMontant,
  code: (c, texte) => siValide(c.valeurs?.includes(texte) === true, texte, 'code_inconnu'),
  codes: lireCodes,
  textes: (_c, texte) => ({ valeur: separer(texte) }),
  echeance: (_c, texte) => siValide(Echeance.safeParse(texte).success, texte, 'date_invalide'),
  trimestre: (_c, texte) => siValide(DateSouhaitee.safeParse(texte).success, texte, 'date_invalide'),
  param: (_c, texte) => siValide(CodeParametre.safeParse(texte).success, texte, 'valeur_invalide'),
  ref: (_c, texte, type) => siValide(!sansIdPropre(type) && schemaIdDuType(type as TypeObjet).safeParse(texte).success, texte, 'id_invalide'),
  id: lireIds,
  ids: lireIds,
}

/** Valeur d'une colonne : `undefined` si vide, sinon la valeur typée, ou un code d'erreur. */
const lireColonne = (c: Colonne, texte: string, type: TypeFeuille): LectureColonne => LECTEURS[c.genre](c, texte, type)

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

type Lecture = {
  readonly erreurs: ErreurLigne[]
  readonly champs: Record<string, unknown>
  readonly liens: Lien[]
  readonly refs: RefInterne[]
  readonly refsChamps: RefChamp[]
}

type LienDeColonne = NonNullable<Colonne['lien']>

/** Parent désigné par la clé d'un autre objet du lot (`#ia:3`) : résolu à l'intégration, après celle de la cible. */
const lireRefChamp = (c: Colonne, texte: string, idAttribue: boolean, lecture: Lecture): boolean => {
  if (c.genre !== 'ref' || !idAttribue) return false
  const cle = REF_INTERNE.exec(texte)?.[1]
  if (cle === undefined) return false
  lecture.refsChamps.push({ colonne: c.cle, cle })
  return true
}

/** Valeurs d'une colonne de lien : ID du référentiel, ou (objets de l'assistant) référence `#cle` vers un objet du lot. */
const lireColonneLien = (c: Colonne, lien: LienDeColonne, texte: string, idAttribue: boolean, lecture: Lecture): void => {
  const valeurs = c.genre === 'id' ? [texte] : separer(texte)
  const schema = schemaIdDuType(lien.cible)
  const ids: string[] = []
  let valide = true
  for (const v of valeurs) {
    const cle = idAttribue ? REF_INTERNE.exec(v)?.[1] : undefined
    if (cle !== undefined) lecture.refs.push({ colonne: c.cle, cle, type: lien.type, attributs: lien.attributs })
    else if (schema.safeParse(v).success) ids.push(v)
    else valide = false
  }
  if (!valide) lecture.erreurs.push({ colonne: c.cle, code: 'id_invalide' })
  else for (const cible of ids) lecture.liens.push({ type: lien.type, cible, ...lien.attributs } as Lien)
}

const lireColonneSimple = (c: Colonne, texte: string, type: TypeFeuille, lecture: Lecture): void => {
  const lu = lireColonne(c, texte, type)
  if (lu.erreur !== undefined) {
    lecture.erreurs.push({ colonne: c.cle, code: c.cle === 'id' ? 'id_invalide' : lu.erreur })
    return
  }
  if (c.cle === 'id') return
  if (c.lien === undefined) lecture.champs[c.cle] = lu.valeur
  else for (const cible of lu.valeur as string[]) lecture.liens.push({ type: c.lien.type, cible, ...c.lien.attributs } as Lien)
}

const lireCellule = (c: Colonne, brut: Readonly<Record<string, string>>, type: TypeFeuille, idAttribue: boolean, lecture: Lecture): void => {
  if (idAttribue && c.cle === 'id') return
  const texte = (brut[c.cle] ?? '').trim()
  if (texte === '') {
    if (c.obligatoire) lecture.erreurs.push({ colonne: c.cle, code: 'requis' })
    return
  }
  if (lireRefChamp(c, texte, idAttribue, lecture)) return
  if (c.lien !== undefined && (c.genre === 'id' || c.genre === 'ids')) lireColonneLien(c, c.lien, texte, idAttribue, lecture)
  else lireColonneSimple(c, texte, type, lecture)
}

/** Cohérence de l'ID d'une règle avec sa famille (`REG-DON-01` ↔ `donnees`). */
const controlerFamilleRegle = (type: TypeFeuille, id: string, idAttribue: boolean, champs: Record<string, unknown>, erreurs: ErreurLigne[]): void => {
  const famille = champs['famille']
  if (type !== 'regle' || idAttribue || typeof famille !== 'string' || erreurs.some((e) => e.colonne === 'id' || e.colonne === 'famille')) return
  const code = CODE_FAMILLE[famille as keyof typeof CODE_FAMILLE]
  if (!id.startsWith(`REG-${code}-`)) erreurs.push({ colonne: 'id', code: 'id_famille_incoherente' })
}

/** Contrôle d'ensemble par le schéma : bornes (années, notes), cohérences que les colonnes ne couvrent pas. */
const controlerSchema = (type: TypeFeuille, id: string, champs: Record<string, unknown>, liens: readonly Lien[], erreurs: ErreurLigne[]): void => {
  const noms = new Set(feuilleDeType(type).colonnes.map((c) => c.cle))
  const complet = type === 'lot' ? validerLot(champs) : type === 'portefeuille' ? ({ success: true } as const) : Objet.safeParse(construire(type, id, champs, liens))
  if (complet.success) return
  for (const p of complet.error.issues) {
    const colonne = String(p.path[0] ?? '')
    if (colonne === 'id' || colonne === 'liens' || !noms.has(colonne) || erreurs.some((e) => e.colonne === colonne)) continue
    erreurs.push({ colonne, code: 'valeur_invalide' })
  }
}

/** Hiérarchie d'une capacité lisible dans les cellules : une zone n'a pas de parent, les autres niveaux en ont un. */
const controlerHierarchieCapacite = (type: TypeFeuille, champs: Record<string, unknown>, refsChamps: readonly RefChamp[], erreurs: ErreurLigne[]): void => {
  if (type !== 'capacite' || erreurs.some((e) => e.colonne === 'niveau' || e.colonne === 'parent')) return
  const aParent = typeof champs['parent'] === 'string' || refsChamps.length > 0
  const niveau = champs['niveau']
  if (niveau === 'zone' && aParent) erreurs.push({ colonne: 'parent', code: 'valeur_invalide' })
  if (niveau !== undefined && niveau !== 'zone' && !aParent) erreurs.push({ colonne: 'parent', code: 'requis' })
}

/**
 * Lit les cellules (texte) d'un objet préparé : erreurs par colonne, champs typés, liens. N'écrit rien et ne lit rien.
 * `idAttribue` : l'objet vient de l'assistant et n'a pas d'ID (il le reçoit à l'intégration) : la colonne `id` est ignorée.
 */
export const interpreter = (type: TypeFeuille, brut: Readonly<Record<string, string>>, options: { idAttribue?: boolean } = {}): Interprete => {
  const idAttribue = options.idAttribue === true
  const lecture: Lecture = { erreurs: [], champs: {}, liens: [], refs: [], refsChamps: [] }
  for (const c of feuilleDeType(type).colonnes) lireCellule(c, brut, type, idAttribue, lecture)
  const { erreurs, liens, refs, refsChamps } = lecture
  // Colonnes de la collecte (UX-E11-F02) : converties en champs du modèle, contrôlées par les règles du domaine.
  const compose = composer(type, lecture.champs)
  for (const e of compose.erreurs) if (!erreurs.some((x) => x.colonne === e.colonne)) erreurs.push(e)
  const champs: Record<string, unknown> = { ...compose.champs }
  const id = idAttribue ? '' : (brut['id'] ?? '').trim()
  controlerFamilleRegle(type, id, idAttribue, champs, erreurs)
  controlerSchema(type, id, champs, liens, erreurs)
  controlerHierarchieCapacite(type, champs, refsChamps, erreurs)
  return { id, champs, liens, refs, refsChamps, notation: compose.notation, saisieWsjf: compose.saisieWsjf, erreurs }
}
