import { DECISIONS_ARBITRAGE, RANG_SOURCE_MAX, type CodeProbleme, type DecisionArbitrage, type LigneAProbleme, type SourceMasse, type ValeurNormalisee } from '@cadre/domaine'
import type { Cellule, Classeur, MiseEnForme } from '../../ports/import.ts'
import { TEXTES_ARBITRAGE_FR, type TextesArbitrage } from './textes-arbitrage.ts'

/**
 * Le fichier d'arbitrage (UX-E13-L5, § 6.1 et maquette `docs/maquettes/assistant-arbitrage/arbitrage.html`) : **seulement** les lignes à problème d'une source et les lignes sans objet (jamais une
 * colonne non utilisée, jamais un objet invisible : `aProbleme` ne les porte pas). Trois feuilles :
 * - `arbitrage_<type>` : ligne 1 les clés (`ligne`, `id`, `titre`, un champ par colonne retenue, `probleme`, `decision`), ligne 2 les libellés, puis une ligne par problème (par rang), puis les lignes
 *   sans objet (décision `ignorer` d'office). La cellule en cause est surlignée : l'`id` pour un problème d'identité, la valeur pour un problème de valeur ;
 * - `listes` : les décisions permises, les valeurs permises de chaque champ à liste, puis les candidats ;
 * - `lisez-moi` : la source, la date, les comptes, le mode d'emploi, et l'identifiant de lecture qui fait reconnaître le redépôt.
 * Les valeurs sont **au format Cadre** (codes, euros entiers, dates ISO) : aucun `JSON.stringify`. Les cellules texte qui commencent par `=`, `+`, `-` ou `@` sont protégées par l'écrivain xlsx.
 */

const ENTETE_LECTURE = 'lecture'
const LIGNE_CLES = 1
const PREMIERE_LIGNE = 3

const lettre = (n: number): string => {
  let r = ''
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) r = String.fromCharCode(65 + ((i - 1) % 26)) + r
  return r
}

/** Contexte du fichier, lu par le serveur au moment du téléchargement (jamais rangé dans la proposition). */
export type ContexteArbitrage = {
  /** Titre dans Cadre des objets visibles (clé : identifiant) ; un objet absent garde le libellé de la source. */
  readonly titres: ReadonlyMap<string, string>
  /** Par clé de champ : son libellé et ses valeurs permises (codes) quand il en a une liste. */
  readonly champs: ReadonlyMap<string, { readonly libelle: string; readonly permises: readonly string[] }>
  /** Date du jour `AAAA-MM-JJ`. */
  readonly aujourdhui: string
}

/** Clé d'une colonne de sous-enveloppe : `capex_interne`, `opex_externe`… */
const CLE_SOUS = /^(capex|opex)_(interne|externe)$/

type Cle = { readonly cle: string; readonly champ: string; readonly libelle: string }

const sousEnveloppes = (v: ValeurNormalisee): readonly { montant: number; nature: string; source: string }[] | null => {
  if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'object')) return v as { montant: number; nature: string; source: string }[]
  if (typeof v === 'object' && v !== null && !Array.isArray(v) && 'lignes' in v) return v.lignes
  return null
}

/** Cellules d'une valeur normalisée : une cellule par clé de colonne (une valeur de sous-enveloppes en donne une par nature et source). */
const cellulesDeValeur = (champ: string, v: ValeurNormalisee | null): readonly (readonly [string, Cellule])[] => {
  if (v === null) return []
  const sous = sousEnveloppes(v)
  if (sous !== null) return sous.map((l) => [`${l.nature}_${l.source}`, l.montant] as const)
  if (Array.isArray(v)) return [[champ, (v as string[]).join(' ; ')]]
  if (typeof v === 'object') return 'annuel' in v ? [[champ, v.annuel]] : []
  return [[champ, v]]
}

const gabarit = (texte: string, jetons: Readonly<Record<string, string>>): string => texte.replaceAll(/\{(\w+)\}/g, (_, k: string) => jetons[k] ?? '')

const texteProbleme = (l: LigneAProbleme, textes: TextesArbitrage, nbValeurInconnue: ReadonlyMap<string, number>, lignesDouble: ReadonlyMap<string, string>): string => {
  if (l.probleme === null) return textes.sansCorrespondance
  return gabarit(textes.problemes[l.probleme as CodeProbleme], {
    brut: l.brut ?? '', n: String(nbValeurInconnue.get(`${l.champ ?? ''}\u0000${(l.brut ?? '').toLowerCase()}`) ?? 1),
    candidats: l.candidats.map((c) => c.id).join(', '), lignes: lignesDouble.get(l.cible ?? '') ?? '',
  })
}

export const construireArbitrage = (source: SourceMasse, textes: TextesArbitrage = TEXTES_ARBITRAGE_FR, contexte?: ContexteArbitrage): { classeur: Classeur; mise: MiseEnForme } => {
  const parRang = (a: LigneAProbleme, b: LigneAProbleme): number => a.rang - b.rang
  const ordre = [...source.aProbleme.filter((l) => l.probleme !== null).toSorted(parRang), ...source.aProbleme.filter((l) => l.probleme === null).toSorted(parRang)]
  const nomFeuille = `arbitrage_${source.type}`
  const champs = contexte?.champs ?? new Map<string, { libelle: string; permises: readonly string[] }>()
  const libelleDe = (champ: string): string => champs.get(champ)?.libelle ?? champ

  // --- Colonnes : une par champ, une par nature et source pour les sous-enveloppes ---
  const colonnesSous = source.colonnes.filter((c) => c.role === 'champ' && c.champ === 'sousEnveloppes')
  const cles: Cle[] = []
  const ajouter = (cle: string, champ: string, libelle: string): void => { if (!cles.some((c) => c.cle === cle)) cles.push({ cle, champ, libelle }) }
  const libelleSous = (cle: string): string => `${cle.startsWith('capex') ? 'Capex' : 'Opex'} ${cle.endsWith('interne') ? 'interne' : 'externe'} (€)`
  for (const l of ordre) {
    for (const v of l.valeurs) for (const [cle] of cellulesDeValeur(v.champ, v.valeur)) ajouter(cle, v.champ, CLE_SOUS.test(cle) ? libelleSous(cle) : libelleDe(v.champ))
  }
  const cleDuBrut = (l: LigneAProbleme): string | null => {
    if (l.champ === null) return null
    if (l.champ !== 'sousEnveloppes') return l.champ
    // Une valeur de sous-enveloppes illisible : la colonne d'origine dit nature et source, si elle est seule ; sinon la cellule ne peut pas être rendue sans deviner.
    const nature = colonnesSous.length === 1 ? /\b(capex|opex)\b/i.exec(colonnesSous[0]?.entete.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '') ?? '')?.[1]?.toLowerCase() : undefined
    const origine = colonnesSous.length === 1 ? /\b(interne|externe|regie|forfait)\b/i.exec(colonnesSous[0]?.entete ?? '')?.[1]?.toLowerCase() : undefined
    return nature === undefined || origine === undefined ? null : `${nature}_${origine === 'externe' || origine === 'forfait' ? 'externe' : 'interne'}`
  }
  for (const l of ordre) {
    const c = cleDuBrut(l)
    if (c !== null && l.brut !== null && l.champ !== null) ajouter(c, l.champ, CLE_SOUS.test(c) ? libelleSous(c) : libelleDe(l.champ))
  }

  // L'ordre des colonnes de champs est celui du tableau d'origine.
  const rangDe = (champ: string): number => source.colonnes.find((c) => c.champ === champ)?.rang ?? Number.MAX_SAFE_INTEGER
  cles.sort((a, b) => rangDe(a.champ) - rangDe(b.champ))
  const entetes: Cellule[] = ['ligne', 'id', 'titre', ...cles.map((c) => c.cle), 'probleme', 'decision']
  const libelles: Cellule[] = [textes.entetes.ligne, textes.entetes.id, textes.entetes.titre, ...cles.map((c) => c.libelle), textes.entetes.probleme, textes.entetes.decision]
  const colDecision = entetes.length
  const colId = 2
  const premiereCle = 4

  const nbValeurInconnue = new Map<string, number>()
  for (const l of ordre) if (l.probleme === 'valeur_inconnue') { const k = `${l.champ ?? ''}\u0000${(l.brut ?? '').toLowerCase()}`; nbValeurInconnue.set(k, (nbValeurInconnue.get(k) ?? 0) + 1) }
  const doubles = new Map<string, number[]>()
  for (const l of ordre) if (l.probleme === 'double_dans_source' && l.cible !== null) doubles.set(l.cible, [...(doubles.get(l.cible) ?? []), l.rang])
  const lignesDouble = new Map([...doubles].map(([id, rangs]) => [id, rangs.join(' et ')] as const))

  const lignes: Cellule[][] = [entetes, libelles]
  const surlignees: MiseEnForme['surlignees'][number][] = []
  ordre.forEach((l, i) => {
    const n = PREMIERE_LIGNE + i
    const cellules = new Map<string, Cellule>()
    for (const v of l.valeurs) for (const [cle, valeur] of cellulesDeValeur(v.champ, v.valeur)) cellules.set(cle, valeur)
    const cleBrut = cleDuBrut(l)
    if (cleBrut !== null && l.brut !== null) cellules.set(cleBrut, l.brut)
    // Un candidat unique (nom proche, identifiant incohérent) est proposé ; un nom ambigu laisse l'identifiant à saisir (les candidats sont dans `listes`).
    const id = l.cible ?? (l.probleme === 'nom_proche' || l.probleme === 'id_nom_incoherents' ? (l.candidats[0]?.id ?? '') : '')
    const titre = (l.cible !== null ? contexte?.titres.get(l.cible) : undefined) ?? l.libelle
    lignes.push([
      l.rang, id, titre, ...cles.map((c) => cellules.get(c.cle) ?? null), texteProbleme(l, textes, nbValeurInconnue, lignesDouble), l.probleme === null ? 'ignorer' : (l.decision ?? ''),
    ])
    // La cellule en cause : l'identifiant pour un problème d'identité, la valeur pour un problème de valeur, les valeurs d'un double.
    if (l.probleme === 'nom_ambigu' || l.probleme === 'nom_proche' || l.probleme === 'id_nom_incoherents') surlignees.push({ feuille: nomFeuille, ligne: n, colonne: colId })
    else if (l.probleme === 'valeur_inconnue' || l.probleme === 'valeur_illisible') {
      const k = cleBrut === null ? -1 : cles.findIndex((c) => c.cle === cleBrut)
      if (k >= 0) surlignees.push({ feuille: nomFeuille, ligne: n, colonne: premiereCle + k })
    } else if (l.probleme === 'double_dans_source') cles.forEach((_, k) => surlignees.push({ feuille: nomFeuille, ligne: n, colonne: premiereCle + k }))
    if (l.probleme !== null) surlignees.push({ feuille: nomFeuille, ligne: n, colonne: colDecision })
  })

  // --- Feuille `listes` : décisions, valeurs permises, candidats ---
  const listes: MiseEnForme['listes'][number][] = []
  const colonnesListes: { entete: string; valeurs: readonly string[] }[] = [{ entete: textes.listes.decision, valeurs: DECISIONS_ARBITRAGE }]
  const derniere = Math.max(PREMIERE_LIGNE, PREMIERE_LIGNE + ordre.length - 1)
  const plage = (col: number): string => `${lettre(col)}${String(PREMIERE_LIGNE)}:${lettre(col)}${String(derniere)}`
  const sourceListe = (col: number, n: number): string => `${textes.feuilleListes}!$${lettre(col)}$2:$${lettre(col)}$${String(n + 1)}`
  listes.push({ feuille: nomFeuille, plage: plage(colDecision), source: sourceListe(1, DECISIONS_ARBITRAGE.length) })
  cles.forEach((c, k) => {
    const permises = champs.get(c.champ)?.permises ?? []
    if (CLE_SOUS.test(c.cle) || permises.length === 0 || permises.length > 200) return
    colonnesListes.push({ entete: c.cle, valeurs: permises })
    listes.push({ feuille: nomFeuille, plage: plage(premiereCle + k), source: sourceListe(colonnesListes.length, permises.length) })
  })
  const candidats = ordre.flatMap((l) => l.candidats.map((c) => [l.rang, c.id, c.titre] as const))
  const hauteur = Math.max(DECISIONS_ARBITRAGE.length, ...colonnesListes.map((c) => c.valeurs.length), candidats.length)
  const feuilleListes: Cellule[][] = [[...colonnesListes.map((c) => c.entete), null, 'ligne', 'id', 'titre']]
  for (let i = 0; i < hauteur; i++) {
    const c = candidats[i]
    feuilleListes.push([...colonnesListes.map((col) => col.valeurs[i] ?? null), null, c?.[0] ?? null, c?.[1] ?? null, c?.[2] ?? null])
  }

  // --- Feuille `lisez-moi` ---
  const t = textes.lisezMoi
  const [a, m, j] = (contexte?.aujourdhui ?? '').split('-')
  const date = a === undefined || m === undefined || j === undefined || textes.mois[Number(m) - 1] === undefined ? '' : `${j === '01' ? '1er' : String(Number(j))} ${textes.mois[Number(m) - 1] ?? ''} ${a}`
  const c = source.comptes
  const lisezMoi: Cellule[][] = [
    [t.titre], [],
    [t.source, source.nom ?? ''], [t.prepare, date], [t.sures, c.sures], [t.aArbitrer, `${String(c.problemes)} (${nomFeuille})`], [t.nonModifiables, c.nonModifiables], [t.sansObjet, c.sansCorrespondance], [],
    [t.modeEmploi], ...t.etapes.map((e) => [e]), [t.formats], [],
    [ENTETE_LECTURE, source.lecture],
  ]

  const mise: MiseEnForme = {
    surlignees,
    listes,
    largeurs: [
      { feuille: nomFeuille, colonne: 3, largeur: 30 }, { feuille: nomFeuille, colonne: colDecision - 1, largeur: 50 }, { feuille: nomFeuille, colonne: colDecision, largeur: 22 },
      { feuille: textes.feuilleLisezMoi, colonne: 1, largeur: 70 }, { feuille: textes.feuilleLisezMoi, colonne: 2, largeur: 40 },
    ],
  }
  return { classeur: { feuilles: [{ nom: nomFeuille, lignes }, { nom: textes.feuilleListes, lignes: feuilleListes }, { nom: textes.feuilleLisezMoi, lignes: lisezMoi }] }, mise }
}

/** Une ligne du fichier redéposé : son rang, la décision et l'identifiant saisis, et les cellules des colonnes (par clé). */
export type LigneArbitrage = { readonly rang: number; readonly decision: DecisionArbitrage | null; readonly id: string | null; readonly cellules: ReadonlyMap<string, Cellule> }
export type ArbitrageLu = { readonly lecture: string; readonly type: string; readonly cles: readonly string[]; readonly lignes: readonly LigneArbitrage[] }

const CLES_FIXES: ReadonlySet<string> = new Set(['ligne', 'id', 'titre', 'probleme', 'decision'])
const texte = (c: Cellule | undefined): string => (c === null || c === undefined ? '' : String(c).trim())

/**
 * Relit un classeur d'arbitrage redéposé : l'identifiant de lecture, le type (nom de la feuille), les clés des colonnes de champs et, par ligne, le rang, la décision, l'identifiant
 * saisi et les cellules. `null` si ce n'en est pas un. Les rangs sont ceux de la colonne `ligne` ; une ligne **ajoutée** sans rang valide (vide, hors bornes ou en double) reçoit un
 * nouveau rang à la suite : elle n'a aucun repère dans le tableau d'origine, seul son `id` la désigne.
 */
export const lireArbitrage = (classeur: Classeur): ArbitrageLu | null => {
  const feuille = classeur.feuilles.find((f) => /^arbitrage_/.test(f.nom))
  const lisez = classeur.feuilles.find((f) => f.nom === 'lisez-moi')
  const lecture = lisez?.lignes.find((l) => l[0] === ENTETE_LECTURE)?.[1]
  if (feuille === undefined || typeof lecture !== 'string' || !/^TAB-\d{1,2}$/.test(lecture)) return null
  const entete = (feuille.lignes[LIGNE_CLES - 1] ?? []).map((c) => (typeof c === 'string' ? c.trim() : ''))
  const [iLigne, iId, iDecision] = [entete.indexOf('ligne'), entete.indexOf('id'), entete.indexOf('decision')]
  if (iLigne < 0 || iDecision < 0) return null
  const cles = entete.filter((c) => c !== '' && !CLES_FIXES.has(c))
  const lignes: { rang: number | null; decision: DecisionArbitrage | null; id: string | null; cellules: Map<string, Cellule> }[] = []
  const vus = new Set<number>()
  for (const [i, l] of feuille.lignes.slice(LIGNE_CLES).entries()) {
    if (l.every((c) => texte(c) === '')) continue
    const n = typeof l[iLigne] === 'number' ? l[iLigne] : Number(texte(l[iLigne]))
    // La ligne de libellés (ligne 2, sous les clés) n'a pas de rang : son texte dans la colonne `ligne` n'est pas un nombre.
    if (i === 0 && Number.isNaN(n) && texte(l[iLigne]) !== '') continue
    const valide = typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= RANG_SOURCE_MAX && !vus.has(n)
    if (valide) vus.add(n)
    const brut = texte(l[iDecision])
    const decision = (DECISIONS_ARBITRAGE as readonly string[]).includes(brut) ? (brut as DecisionArbitrage) : null
    const id = iId < 0 ? '' : texte(l[iId])
    lignes.push({ rang: valide ? n : null, decision, id: id === '' ? null : id, cellules: new Map(entete.flatMap((c, i) => (c === '' || CLES_FIXES.has(c) ? [] : [[c, l[i] ?? null] as const]))) })
  }
  let prochain = Math.max(0, ...vus) + 1
  const finales: LigneArbitrage[] = []
  for (const l of lignes) {
    const rang = l.rang ?? prochain++
    if (rang <= RANG_SOURCE_MAX) finales.push({ rang, decision: l.decision, id: l.id, cellules: l.cellules })
  }
  return { lecture, type: feuille.nom.slice('arbitrage_'.length), cles, lignes: finales }
}
