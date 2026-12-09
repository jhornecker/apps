import { err, erreurParent, NiveauCapacite, ok, type Capacite, type ErreurMetier, type ObjetPrepare, type ParametragePortefeuilles, type Result, type TypeObjet, type TypePrepare } from '@cadre/domaine'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { Cellule, Classeur } from '../ports/import.ts'
import { FEUILLES_XLSX, feuilleDeType, type FeuilleGabarit } from './gabarits.ts'
import { interpreter } from './interpreter.ts'

export const MAX_LIGNES = 5000

/** Titre comparable : sans casse, accents ni ponctuation. */
export const normaliser = (titre: string): string =>
  titre.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(/[^a-z0-9]+/g, '')

/** Objets du référentiel qui servent à repérer doublons et cibles de liens. */
export type Existants = ReadonlyMap<string, { readonly type: TypeObjet; readonly titre: string; readonly norme: string }>

export const lireExistants = async (depot: DepotObjets): Promise<Existants> => {
  const m = new Map<string, { type: TypeObjet; titre: string; norme: string }>()
  for (const type of ['regle', 'enjeu', 'gap', 'application', 'initiative', 'capacite'] as const) {
    for (const o of await depot.lister(type)) m.set(o.id, { type: o.type, titre: o.titre, norme: normaliser(o.titre) })
  }
  return m
}

const enTexte = (c: Cellule | undefined): string => {
  if (c === null || c === undefined) return ''
  if (typeof c === 'string') return c.trim()
  return String(c)
}

/** Index du lot (ID et titres normalisés) : évite de comparer chaque ligne à toutes les autres. */
export type ContexteLot = {
  /** Clés des objets du lot : cibles possibles des références internes (`#ia:3`). */
  readonly cles: ReadonlySet<string>
  /** Niveau (cellule) des capacités du lot, par clé : contrôle de l'arborescence avant intégration. */
  readonly niveaux: ReadonlyMap<string, string>
  readonly parId: ReadonlyMap<string, readonly string[]>
  readonly parTitre: ReadonlyMap<string, ReadonlyArray<{ cle: string; type: TypePrepare; id: string }>>
}

export const contexteLot = (objets: ReadonlyArray<Pick<ObjetPrepare, 'cle' | 'type' | 'brut'>>): ContexteLot => {
  const parId = new Map<string, string[]>()
  const parTitre = new Map<string, Array<{ cle: string; type: TypePrepare; id: string }>>()
  for (const o of objets) {
    const id = (o.brut['id'] ?? '').trim()
    if (id !== '') parId.set(id, [...(parId.get(id) ?? []), o.cle])
    const t = normaliser(o.brut['titre'] ?? '')
    if (t !== '') parTitre.set(t, [...(parTitre.get(t) ?? []), { cle: o.cle, type: o.type, id }])
  }
  const niveaux = new Map(objets.filter((o) => o.type === 'capacite').map((o) => [o.cle, (o.brut['niveau'] ?? '').trim()] as const))
  return { cles: new Set(objets.map((o) => o.cle)), niveaux, parId, parTitre }
}

/**
 * Évalue un objet préparé : erreurs de cellules, liens vers des objets inconnus, doublons. Le contexte du lot contient
 * aussi l'objet évalué (`cle`), que l'on écarte.
 */
export const evaluer = (
  cle: string,
  type: TypePrepare,
  brut: Readonly<Record<string, string>>,
  lot: ContexteLot,
  existants: Existants,
  origine: ObjetPrepare['origine'] = 'gabarit',
  parametrage?: ParametragePortefeuilles,
  budget = true,
): Pick<ObjetPrepare, 'id' | 'erreurs' | 'doublons' | 'avertissements'> => {
  // Colonnes d'une extension inactive (UX-E11-F02, RG-COL-12) : lues, ignorées à l'intégration, signalées sans bloquer.
  const avertissements: ObjetPrepare['avertissements'] = budget
    ? []
    : feuilleDeType(type).colonnes.filter((c) => c.extension === 'budget' && (brut[c.cle] ?? '').trim() !== '').map((c) => ({ colonne: c.cle, code: 'extension_inactive' as const }))
  const lu = interpreter(type, brut, { idAttribue: origine === 'assistant' })
  const erreurs = [...lu.erreurs]
  // Référence interne : l'objet visé doit exister dans le lot (et ne pas être l'objet lui-même).
  for (const ref of lu.refs) {
    if ((!lot.cles.has(ref.cle) || ref.cle === cle) && !erreurs.some((e) => e.colonne === ref.colonne)) erreurs.push({ colonne: ref.colonne, code: 'lien_cible_inconnue' })
  }
  for (const ref of lu.refsChamps) {
    if ((!lot.cles.has(ref.cle) || ref.cle === cle) && !erreurs.some((e) => e.colonne === ref.colonne)) erreurs.push({ colonne: ref.colonne, code: 'lien_cible_inconnue' })
  }
  // Parent désigné dans le lot : son niveau doit convenir (même règle pure que `creerCapacite`), avant toute validation.
  const niveau = NiveauCapacite.safeParse(lu.champs['niveau'])
  for (const ref of lu.refsChamps) {
    const niveauParent = NiveauCapacite.safeParse(lot.niveaux.get(ref.cle))
    if (niveau.success && niveauParent.success && !erreurs.some((e) => e.colonne === ref.colonne)) {
      const parentFictif = { id: 'CAP-00' as Capacite['id'], niveau: niveauParent.data, statut: 'active' as const }
      if (erreurParent(niveau.data, parentFictif) !== null) erreurs.push({ colonne: ref.colonne, code: 'valeur_invalide' })
    }
  }
  // Parent d'une capacité donné par son ID : il doit exister dans le référentiel (ou dans le lot, objet de gabarit).
  const parent = lu.champs['parent']
  if (typeof parent === 'string' && !existants.has(parent) && !lot.parId.has(parent) && !erreurs.some((e) => e.colonne === 'parent')) {
    erreurs.push({ colonne: 'parent', code: 'lien_cible_inconnue' })
  }
  for (const lien of lu.liens) {
    const attributs: Readonly<Record<string, unknown>> = lien
    const colonne = feuilleDeType(type).colonnes.find((c) => c.lien?.type === lien.type && Object.entries(c.lien.attributs).every(([k, v]) => attributs[k] === v))?.cle ?? ''
    if (!existants.has(lien.cible) && !lot.parId.has(lien.cible) && !erreurs.some((e) => e.colonne === colonne)) {
      erreurs.push({ colonne, code: 'lien_cible_inconnue' })
    }
  }
  // Portefeuille et origine : un code absent du paramétrage est signalé à la revue (cette ligne seulement), jamais ignoré en silence.
  if (parametrage !== undefined) {
    for (const c of feuilleDeType(type).colonnes) {
      const valeur = lu.champs[c.cle]
      if (c.genre !== 'param' || typeof valeur !== 'string' || erreurs.some((e) => e.colonne === c.cle)) continue
      const connus = c.parametre === 'portefeuilles' ? parametrage.portefeuilles.map((p) => p.code) : parametrage.origines
      if (!connus.includes(valeur)) erreurs.push({ colonne: c.cle, code: 'code_inconnu' })
    }
  }
  // Lot : son initiative, les initiatives dont il dépend et les applications qu'il touche existent (référentiel, ou feuilles du fichier :
  // une application du même fichier est acceptée comme une initiative, UX-E11-F01 RG-COL-06).
  if (type === 'lot') {
    const feuilles: Partial<Record<TypeObjet, string>> = { initiative: 'initiatives:', application: 'applications:' }
    const controle = (colonne: string, ids: readonly string[], type: TypeObjet): void => {
      const dansLeFichier = (id: string): boolean => (lot.parId.get(id) ?? []).some((k) => k.startsWith(feuilles[type] ?? '#'))
      const connue = (id: string): boolean => existants.get(id)?.type === type || dansLeFichier(id)
      if (ids.some((id) => !connue(id)) && !erreurs.some((e) => e.colonne === colonne)) erreurs.push({ colonne, code: 'lien_cible_inconnue' })
    }
    const ini = lu.champs['initiative']
    if (typeof ini === 'string') controle('initiative', [ini], 'initiative')
    controle('dependDe', Array.isArray(lu.champs['dependDe']) ? (lu.champs['dependDe'] as string[]) : [], 'initiative')
    controle('applications', Array.isArray(lu.champs['applications']) ? (lu.champs['applications'] as string[]) : [], 'application')
    if (typeof ini === 'string' && Array.isArray(lu.champs['dependDe']) && (lu.champs['dependDe'] as string[]).includes(ini) && !erreurs.some((e) => e.colonne === 'dependDe')) {
      erreurs.push({ colonne: 'dependDe', code: 'valeur_invalide' })
    }
    return { id: '', erreurs, doublons: [], avertissements }
  }
  const doublons: ObjetPrepare['doublons'] = []
  if (lu.id !== '') {
    for (const autre of lot.parId.get(lu.id) ?? []) if (autre !== cle) doublons.push({ nature: 'id_fichier', avec: autre })
    if (existants.has(lu.id)) doublons.push({ nature: 'id_referentiel', avec: lu.id })
  }
  const titre = normaliser(brut['titre'] ?? '')
  if (titre !== '') {
    for (const a of lot.parTitre.get(titre) ?? []) if (a.cle !== cle && a.type === type && (a.id !== lu.id || lu.id === '')) doublons.push({ nature: 'titre_proche', avec: a.cle })
    for (const [id, o] of existants) if (o.type === type && id !== lu.id && o.norme === titre) doublons.push({ nature: 'titre_proche', avec: id })
  }
  return { id: lu.id, erreurs, doublons, avertissements }
}

/** Lignes de données d'une feuille : en-têtes (ligne 1), libellés (ligne 2, ignorés), données dès la ligne 3. */
export const lireFeuille = (
  feuille: FeuilleGabarit,
  lignes: ReadonlyArray<readonly Cellule[]>,
  nom: string,
): Result<Array<{ ligne: number; brut: Record<string, string> }>, ErreurMetier> => {
  const entetes = (lignes[0] ?? []).map(enTexte)
  const connues = new Set(feuille.colonnes.map((c) => c.cle))
  for (const e of entetes) if (e !== '' && !connues.has(e)) return err({ code: 'import_refuse', raison: 'colonne_inconnue', feuille: nom, colonne: e.slice(0, 64) })
  if (new Set(entetes.filter((e) => e !== '')).size !== entetes.filter((e) => e !== '').length) return err({ code: 'import_refuse', raison: 'structure', feuille: nom })
  for (const c of feuille.colonnes) {
    if (c.obligatoire && !entetes.includes(c.cle)) return err({ code: 'import_refuse', raison: 'colonne_manquante', feuille: nom, colonne: c.cle })
  }
  const donnees: Array<{ ligne: number; brut: Record<string, string> }> = []
  for (let i = 2; i < lignes.length; i++) {
    const cellules = lignes[i] ?? []
    const brut: Record<string, string> = {}
    entetes.forEach((e, j) => {
      if (e !== '') brut[e] = enTexte(cellules[j])
    })
    if (Object.values(brut).every((v) => v === '')) continue
    donnees.push({ ligne: i + 1, brut })
  }
  if (donnees.length > MAX_LIGNES) return err({ code: 'import_refuse', raison: 'taille', feuille: nom })
  return ok(donnees)
}

/** Prépare les objets d'un classeur : rien n'est écrit, tout est évalué (erreurs, doublons, liens). */
export const preparerObjets = (classeur: Classeur, existants: Existants, parametrage?: ParametragePortefeuilles, budget = true): Result<ObjetPrepare[], ErreurMetier> => {
  const objets: ObjetPrepare[] = []
  let connue = false
  for (const feuille of FEUILLES_XLSX) {
    const trouvee = classeur.feuilles.find((f) => f.nom === feuille.nom)
    if (trouvee === undefined) continue
    connue = true
    const lues = lireFeuille(feuille, trouvee.lignes, feuille.nom)
    if (!lues.ok) return lues
    for (const { ligne, brut } of lues.valeur) {
      objets.push({
        cle: `${feuille.nom}:${String(ligne)}`, type: feuille.type, feuille: feuille.nom, ligne, id: (brut['id'] ?? '').trim(),
        statut: 'a_revoir', brut, erreurs: [], doublons: [], avertissements: [], integreAvec: null,
        origine: 'gabarit', source: null, signaux: [], adr: null,
      })
    }
  }
  if (!connue) return err({ code: 'import_refuse', raison: 'gabarit_inconnu' })
  const lot = contexteLot(objets)
  return ok(objets.map((o) => ({ ...o, ...evaluer(o.cle, o.type, o.brut, lot, existants, 'gabarit', parametrage, budget) })))
}
