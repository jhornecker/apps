/**
 * Tags « famille : valeur » : le champ `tags` de l'objet reste une liste de textes libres (aucun changement du modèle). La convention est portée par le texte :
 * « Famille : valeur ». Un tag sans « : » n'a pas de famille (il reste affiché tel quel). Les familles servent de facettes : colonne, filtre, regroupement.
 */
export type TagAnalyse = { famille: string | null; valeur: string; brut: string }
export const SEPARATEUR_TAG = ' : '

const nettoyer = (s: string): string => s.replaceAll(/\s+/g, ' ').trim()

export const analyserTag = (brut: string): TagAnalyse => {
  const i = brut.indexOf(':')
  if (i <= 0) return { famille: null, valeur: nettoyer(brut), brut: nettoyer(brut) }
  const famille = nettoyer(brut.slice(0, i))
  const valeur = nettoyer(brut.slice(i + 1))
  return valeur === '' || famille === '' ? { famille: null, valeur: nettoyer(brut), brut: nettoyer(brut) } : { famille, valeur, brut: `${famille}${SEPARATEUR_TAG}${valeur}` }
}
export const formaterTag = (famille: string, valeur: string): string => `${nettoyer(famille)}${SEPARATEUR_TAG}${nettoyer(valeur)}`
/** Comparaison sans casse ni accents : « Impact », « impact » et « Impàct » sont une seule famille. */
export const cleTag = (s: string): string => nettoyer(s).normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase()

export type TagsParc = Readonly<Record<string, readonly string[]>>
export type FamilleParc = { famille: string; valeurs: readonly { valeur: string; nombre: number }[]; nombre: number }

/** Familles du parc, triées : valeurs et compte d'initiatives (une initiative compte une fois par valeur). Une famille garde l'écriture la plus fréquente. */
export const famillesDuParc = (parc: TagsParc): readonly FamilleParc[] => {
  const familles = new Map<string, { ecritures: Map<string, number>; valeurs: Map<string, { valeur: string; ids: Set<string> }>; ids: Set<string> }>()
  for (const [id, tags] of Object.entries(parc)) {
    for (const brut of tags) {
      const a = analyserTag(brut)
      if (a.famille === null) continue
      const cle = cleTag(a.famille)
      const f = familles.get(cle) ?? { ecritures: new Map(), valeurs: new Map(), ids: new Set() }
      f.ecritures.set(a.famille, (f.ecritures.get(a.famille) ?? 0) + 1)
      const v = f.valeurs.get(cleTag(a.valeur)) ?? { valeur: a.valeur, ids: new Set() }
      v.ids.add(id)
      f.valeurs.set(cleTag(a.valeur), v)
      f.ids.add(id)
      familles.set(cle, f)
    }
  }
  return [...familles.values()]
    .map((f) => ({
      famille: [...f.ecritures.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))[0]?.[0] ?? '',
      valeurs: [...f.valeurs.values()].map((v) => ({ valeur: v.valeur, nombre: v.ids.size })).sort((a, b) => b.nombre - a.nombre || a.valeur.localeCompare(b.valeur, 'fr')),
      nombre: f.ids.size,
    }))
    .sort((a, b) => b.nombre - a.nombre || a.famille.localeCompare(b.famille, 'fr'))
}

/** Valeurs d'une famille pour un objet (« logistique, finance »), dans l'ordre de saisie. */
export const valeursDeFamille = (tags: readonly string[], famille: string): readonly string[] =>
  tags.flatMap((t) => { const a = analyserTag(t); return a.famille !== null && cleTag(a.famille) === cleTag(famille) ? [a.valeur] : [] })

export type SuggestionTag = { brut: string; famille: string | null; valeur: string; nombre: number; creation: boolean }

/** Valeurs du parc qui correspondent à la saisie (famille et valeur découpées) et qui ne sont pas déjà posées. */
const suggestionsExistantes = (parc: TagsParc, qFamille: string, qValeur: string, posees: ReadonlySet<string>): SuggestionTag[] => {
  const exist: SuggestionTag[] = []
  for (const f of famillesDuParc(parc)) {
    if (qFamille !== '' && !cleTag(f.famille).startsWith(qFamille)) continue
    for (const v of f.valeurs) {
      const cv = cleTag(v.valeur)
      const ok = qFamille !== '' ? cv.startsWith(qValeur) : cleTag(f.famille).startsWith(qValeur) || cv.includes(qValeur)
      const brut = formaterTag(f.famille, v.valeur)
      if (ok && !posees.has(cleTag(brut))) exist.push({ brut, famille: f.famille, valeur: v.valeur, nombre: v.nombre, creation: false })
    }
  }
  return exist
}

/** Propositions de l'auto-complétion pour un texte saisi : valeurs existantes qui commencent par (ou contiennent) la saisie, sinon créer. Aucune doublon avec les tags déjà posés. */
export const suggererTags = (saisie: string, parc: TagsParc, deja: readonly string[], limite = 6): readonly SuggestionTag[] => {
  const q = nettoyer(saisie)
  if (q === '') return []
  const posees = new Set(deja.map((t) => cleTag(analyserTag(t).brut)))
  const qFamille = q.includes(':') ? cleTag(q.slice(0, q.indexOf(':'))) : ''
  const qValeur = cleTag(q.includes(':') ? q.slice(q.indexOf(':') + 1) : q)
  const exist = suggestionsExistantes(parc, qFamille, qValeur, posees)
  exist.sort((x, y) => Number(cleTag(y.valeur).startsWith(qValeur)) - Number(cleTag(x.valeur).startsWith(qValeur)) || y.nombre - x.nombre)
  const sortie = exist.slice(0, limite)
  const brut = q.includes(':') ? analyserTag(q) : { famille: null, valeur: q, brut: q }
  if (brut.valeur !== '' && !posees.has(cleTag(brut.brut)) && !exist.some((e) => cleTag(e.brut) === cleTag(brut.brut))) sortie.push({ brut: brut.brut, famille: brut.famille, valeur: brut.valeur, nombre: 0, creation: true })
  return sortie
}

/** Renomme une famille ou fusionne des valeurs sur une liste de tags : renvoie la nouvelle liste (sans doublon), ou `undefined` si rien ne change. */
export type Transformation = { type: 'renommer_famille'; de: string; vers: string } | { type: 'fusionner_valeurs'; famille: string; de: readonly string[]; vers: string } | { type: 'supprimer_valeur'; famille: string; valeur: string }
export const transformerTags = (tags: readonly string[], t: Transformation): readonly string[] | undefined => {
  const vus = new Set<string>()
  const sortie: string[] = []
  const pousser = (brut: string): void => { const c = cleTag(brut); if (!vus.has(c)) { vus.add(c); sortie.push(brut) } }
  for (const brut of tags) {
    const a = analyserTag(brut)
    if (a.famille === null) { pousser(brut); continue }
    const memeFamille = cleTag(a.famille) === cleTag(t.type === 'renommer_famille' ? t.de : t.famille)
    if (!memeFamille) { pousser(brut); continue }
    if (t.type === 'renommer_famille') pousser(formaterTag(t.vers, a.valeur))
    else if (t.type === 'fusionner_valeurs') pousser(t.de.some((d) => cleTag(d) === cleTag(a.valeur)) ? formaterTag(a.famille, t.vers) : brut)
    else if (cleTag(a.valeur) !== cleTag(t.valeur)) pousser(brut)
  }
  const avant = tags.join('\u0000')
  return sortie.join('\u0000') === avant ? undefined : sortie
}

const distance = (a: string, b: string): number => {
  let precedente = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const courante = [i]
    for (let j = 1; j <= b.length; j++) courante.push(Math.min((precedente[j] ?? 0) + 1, (courante[j - 1] ?? 0) + 1, (precedente[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1)))
    precedente = courante
  }
  return precedente[b.length] ?? 0
}
/** Familles probablement en double (une faute de frappe d'écart) : pour chaque famille la moins utilisée, la plus utilisée dont elle est proche. */
export const doublonsProbables = (familles: readonly FamilleParc[]): ReadonlyMap<string, string> => {
  const sortie = new Map<string, string>()
  for (const f of familles) {
    const proche = familles.find((g) => g !== f && g.nombre >= f.nombre && distance(cleTag(f.famille), cleTag(g.famille)) === 1 && cleTag(f.famille).length > 3)
    if (proche !== undefined && !(proche.nombre === f.nombre && proche.famille.localeCompare(f.famille, 'fr') > 0)) sortie.set(f.famille, proche.famille)
  }
  return sortie
}
