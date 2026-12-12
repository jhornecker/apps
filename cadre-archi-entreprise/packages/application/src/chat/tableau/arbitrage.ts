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

type ColonneSource = SourceMasse['colonnes'][number]
type Surlignee = MiseEnForme['surlignees'][number]

const libelleSous = (cle: string): string => `${cle.startsWith('capex') ? 'Capex' : 'Opex'} ${cle.endsWith('interne') ? 'interne' : 'externe'} (€)`

/** Clé de la colonne qui porte la valeur brute d'une ligne à problème, `null` si elle ne peut pas être rendue sans deviner. */
const cleDuBrut = (l: LigneAProbleme, colonnesSous: readonly ColonneSource[]): string | null => {
  if (l.champ === null) return null
  if (l.champ !== 'sousEnveloppes') return l.champ
  // Une valeur de sous-enveloppes illisible : la colonne d'origine dit nature et source, si elle est seule ; sinon la cellule ne peut pas être rendue sans deviner.
  const nature = colonnesSous.length === 1 ? /\b(capex|opex)\b/i.exec(colonnesSous[0]?.entete.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '') ?? '')?.[1]?.toLowerCase() : undefined
  const origine = colonnesSous.length === 1 ? /\b(interne|externe|regie|forfait)\b/i.exec(colonnesSous[0]?.entete ?? '')?.[1]?.toLowerCase() : undefined
  return nature === undefined || origine === undefined ? null : `${nature}_${origine === 'externe' || origine === 'forfait' ? 'externe' : 'interne'}`
}

/** Colonnes de champs : une par champ, une par nature et source pour les sous-enveloppes, dans l'ordre du tableau d'origine. */
const colonnesDeChamps = (ordre: readonly LigneAProbleme[], source: SourceMasse, libelleDe: (champ: string) => string, colonnesSous: readonly ColonneSource[]): Cle[] => {
  const cles: Cle[] = []
  const ajouter = (cle: string, champ: string): void => {
    if (!cles.some((c) => c.cle === cle)) cles.push({ cle, champ, libelle: CLE_SOUS.test(cle) ? libelleSous(cle) : libelleDe(champ) })
  }
  for (const l of ordre) {
    for (const v of l.valeurs) for (const [cle] of cellulesDeValeur(v.champ, v.valeur)) ajouter(cle, v.champ)
  }
  for (const l of ordre) {
    const c = cleDuBrut(l, colonnesSous)
    if (c !== null && l.brut !== null && l.champ !== null) ajouter(c, l.champ)
  }
  const rangDe = (champ: string): number => source.colonnes.find((c) => c.champ === champ)?.rang ?? Number.MAX_SAFE_INTEGER
  return cles.sort((a, b) => rangDe(a.champ) - rangDe(b.champ))
}

/** Nombre de lignes par valeur inconnue (champ et valeur), et rangs des lignes en double par objet visé. */
const compterProblemes = (ordre: readonly LigneAProbleme[]): { nbValeurInconnue: Map<string, number>; lignesDouble: Map<string, string> } => {
  const nbValeurInconnue = new Map<string, number>()
  for (const l of ordre) if (l.probleme === 'valeur_inconnue') { const k = `${l.champ ?? ''}\u0000${(l.brut ?? '').toLowerCase()}`; nbValeurInconnue.set(k, (nbValeurInconnue.get(k) ?? 0) + 1) }
  const doubles = new Map<string, number[]>()
  for (const l of ordre) if (l.probleme === 'double_dans_source' && l.cible !== null) doubles.set(l.cible, [...(doubles.get(l.cible) ?? []), l.rang])
  return { nbValeurInconnue, lignesDouble: new Map([...doubles].map(([id, rangs]) => [id, rangs.join(' et ')] as const)) }
}

type DispositionFeuille = { readonly nomFeuille: string; readonly cles: readonly Cle[]; readonly colId: number; readonly premiereCle: number; readonly colDecision: number }

/** La cellule en cause : l'identifiant pour un problème d'identité, la valeur pour un problème de valeur, les valeurs d'un double. */
const surlignagesLigne = (l: LigneAProbleme, n: number, cleBrut: string | null, d: DispositionFeuille): Surlignee[] => {
  const sur: Surlignee[] = []
  if (l.probleme === 'nom_ambigu' || l.probleme === 'nom_proche' || l.probleme === 'id_nom_incoherents') sur.push({ feuille: d.nomFeuille, ligne: n, colonne: d.colId })
  else if (l.probleme === 'valeur_inconnue' || l.probleme === 'valeur_illisible') {
    const k = cleBrut === null ? -1 : d.cles.findIndex((c) => c.cle === cleBrut)
    if (k >= 0) sur.push({ feuille: d.nomFeuille, ligne: n, colonne: d.premiereCle + k })
  } else if (l.probleme === 'double_dans_source') d.cles.forEach((_, k) => sur.push({ feuille: d.nomFeuille, ligne: n, colonne: d.premiereCle + k }))
  if (l.probleme !== null) sur.push({ feuille: d.nomFeuille, ligne: n, colonne: d.colDecision })
  return sur
}

/** Feuille `listes` : décisions, valeurs permises de chaque champ à liste, puis candidats ; et les listes déroulantes qui s'y rattachent. */
const feuilleDesListes = (
  ordre: readonly LigneAProbleme[], d: DispositionFeuille, champs: ReadonlyMap<string, { readonly permises: readonly string[] }>, textes: TextesArbitrage,
): { listes: MiseEnForme['listes'][number][]; feuille: Cellule[][] } => {
  const listes: MiseEnForme['listes'][number][] = []
  const colonnesListes: { entete: string; valeurs: readonly string[] }[] = [{ entete: textes.listes.decision, valeurs: DECISIONS_ARBITRAGE }]
  const derniere = Math.max(PREMIERE_LIGNE, PREMIERE_LIGNE + ordre.length - 1)
  const plage = (col: number): string => `${lettre(col)}${String(PREMIERE_LIGNE)}:${lettre(col)}${String(derniere)}`
  const sourceListe = (col: number, n: number): string => `${textes.feuilleListes}!$${lettre(col)}$2:$${lettre(col)}$${String(n + 1)}`
  listes.push({ feuille: d.nomFeuille, plage: plage(d.colDecision), source: sourceListe(1, DECISIONS_ARBITRAGE.length) })
  d.cles.forEach((c, k) => {
    const permises = champs.get(c.champ)?.permises ?? []
    if (CLE_SOUS.test(c.cle) || permises.length === 0 || permises.length > 200) return
    colonnesListes.push({ entete: c.cle, valeurs: permises })
    listes.push({ feuille: d.nomFeuille, plage: plage(d.premiereCle + k), source: sourceListe(colonnesListes.length, permises.length) })
  })
  const candidats = ordre.flatMap((l) => l.candidats.map((c) => [l.rang, c.id, c.titre] as const))
  const hauteur = Math.max(DECISIONS_ARBITRAGE.length, ...colonnesListes.map((c) => c.valeurs.length), candidats.length)
  const feuille: Cellule[][] = [[...colonnesListes.map((c) => c.entete), null, 'ligne', 'id', 'titre']]
  for (let i = 0; i < hauteur; i++) {
    const c = candidats[i]
    feuille.push([...colonnesListes.map((col) => col.valeurs[i] ?? null), null, c?.[0] ?? null, c?.[1] ?? null, c?.[2] ?? null])
  }
  return { listes, feuille }
}

/** Feuille `lisez-moi` : la source, la date, les comptes, le mode d'emploi, et l'identifiant de lecture. */
const feuilleLisezMoi = (source: SourceMasse, textes: TextesArbitrage, aujourdhui: string | undefined, nomFeuille: string): Cellule[][] => {
  const t = textes.lisezMoi
  const [a, m, j] = (aujourdhui ?? '').split('-')
  const date = a === undefined || m === undefined || j === undefined || textes.mois[Number(m) - 1] === undefined ? '' : `${j === '01' ? '1er' : String(Number(j))} ${textes.mois[Number(m) - 1] ?? ''} ${a}`
  const c = source.comptes
  return [
    [t.titre], [],
    [t.source, source.nom ?? ''], [t.prepare, date], [t.sures, c.sures], [t.aArbitrer, `${String(c.problemes)} (${nomFeuille})`], [t.nonModifiables, c.nonModifiables], [t.sansObjet, c.sansCorrespondance], [],
    [t.modeEmploi], ...t.etapes.map((e) => [e]), [t.formats], [],
    [ENTETE_LECTURE, source.lecture],
  ]
}

export const construireArbitrage = (source: SourceMasse, textes: TextesArbitrage = TEXTES_ARBITRAGE_FR, contexte?: ContexteArbitrage): { classeur: Classeur; mise: MiseEnForme } => {
  const parRang = (a: LigneAProbleme, b: LigneAProbleme): number => a.rang - b.rang
  const ordre = [...source.aProbleme.filter((l) => l.probleme !== null).toSorted(parRang), ...source.aProbleme.filter((l) => l.probleme === null).toSorted(parRang)]
  const nomFeuille = `arbitrage_${source.type}`
  const champs = contexte?.champs ?? new Map<string, { libelle: string; permises: readonly string[] }>()
  const libelleDe = (champ: string): string => champs.get(champ)?.libelle ?? champ

  const colonnesSous = source.colonnes.filter((c) => c.role === 'champ' && c.champ === 'sousEnveloppes')
  const cles = colonnesDeChamps(ordre, source, libelleDe, colonnesSous)
  const entetes: Cellule[] = ['ligne', 'id', 'titre', ...cles.map((c) => c.cle), 'probleme', 'decision']
  const libelles: Cellule[] = [textes.entetes.ligne, textes.entetes.id, textes.entetes.titre, ...cles.map((c) => c.libelle), textes.entetes.probleme, textes.entetes.decision]
  const disposition: DispositionFeuille = { nomFeuille, cles, colId: 2, premiereCle: 4, colDecision: entetes.length }
  const { nbValeurInconnue, lignesDouble } = compterProblemes(ordre)

  const lignes: Cellule[][] = [entetes, libelles]
  const surlignees: Surlignee[] = []
  ordre.forEach((l, i) => {
    const cellules = new Map<string, Cellule>()
    for (const v of l.valeurs) for (const [cle, valeur] of cellulesDeValeur(v.champ, v.valeur)) cellules.set(cle, valeur)
    const cleBrut = cleDuBrut(l, colonnesSous)
    if (cleBrut !== null && l.brut !== null) cellules.set(cleBrut, l.brut)
    // Un candidat unique (nom proche, identifiant incohérent) est proposé ; un nom ambigu laisse l'identifiant à saisir (les candidats sont dans `listes`).
    const id = l.cible ?? (l.probleme === 'nom_proche' || l.probleme === 'id_nom_incoherents' ? (l.candidats[0]?.id ?? '') : '')
    const titre = (l.cible !== null ? contexte?.titres.get(l.cible) : undefined) ?? l.libelle
    lignes.push([
      l.rang, id, titre, ...cles.map((c) => cellules.get(c.cle) ?? null), texteProbleme(l, textes, nbValeurInconnue, lignesDouble), l.probleme === null ? 'ignorer' : (l.decision ?? ''),
    ])
    surlignees.push(...surlignagesLigne(l, PREMIERE_LIGNE + i, cleBrut, disposition))
  })

  const { listes, feuille: feuilleListes } = feuilleDesListes(ordre, disposition, champs, textes)
  const lisezMoi = feuilleLisezMoi(source, textes, contexte?.aujourdhui, nomFeuille)
  const colDecision = disposition.colDecision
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

type LigneBrute = { rang: number | null; decision: DecisionArbitrage | null; id: string | null; cellules: Map<string, Cellule> }

/** Une ligne du fichier redéposé telle qu'elle est saisie (`null` : ligne vide ou ligne de libellés) ; le rang valide est consigné dans `vus`. */
const ligneBrute = (l: readonly Cellule[], i: number, ix: { iLigne: number; iId: number; iDecision: number }, entete: readonly string[], vus: Set<number>): LigneBrute | null => {
  if (l.every((c) => texte(c) === '')) return null
  const n = typeof l[ix.iLigne] === 'number' ? l[ix.iLigne] : Number(texte(l[ix.iLigne]))
  // La ligne de libellés (ligne 2, sous les clés) n'a pas de rang : son texte dans la colonne `ligne` n'est pas un nombre.
  if (i === 0 && Number.isNaN(n) && texte(l[ix.iLigne]) !== '') return null
  const valide = typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= RANG_SOURCE_MAX && !vus.has(n)
  if (valide) vus.add(n)
  const brut = texte(l[ix.iDecision])
  const decision = (DECISIONS_ARBITRAGE as readonly string[]).includes(brut) ? (brut as DecisionArbitrage) : null
  const id = ix.iId < 0 ? '' : texte(l[ix.iId])
  return { rang: valide ? n : null, decision, id: id === '' ? null : id, cellules: new Map(entete.flatMap((c, k) => (c === '' || CLES_FIXES.has(c) ? [] : [[c, l[k] ?? null] as const]))) }
}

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
  const lignes: LigneBrute[] = []
  const vus = new Set<number>()
  for (const [i, l] of feuille.lignes.slice(LIGNE_CLES).entries()) {
    const brute = ligneBrute(l, i, { iLigne, iId, iDecision }, entete, vus)
    if (brute !== null) lignes.push(brute)
  }
  let prochain = Math.max(0, ...vus) + 1
  const finales: LigneArbitrage[] = []
  for (const l of lignes) {
    const rang = l.rang ?? prochain++
    if (rang <= RANG_SOURCE_MAX) finales.push({ rang, decision: l.decision, id: l.id, cellules: l.cellules })
  }
  return { lecture, type: feuille.nom.slice('arbitrage_'.length), cles, lignes: finales }
}
