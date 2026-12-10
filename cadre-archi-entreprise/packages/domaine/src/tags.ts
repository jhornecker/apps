import { z } from 'zod'
import type { ErreurMetier } from './erreur.ts'

/**
 * Tags « Famille : valeur » (LLD initiative-enjeu-tags, RG-TAG-01 à 03). Le champ `tags` de l'objet reste une liste de textes libres ; la convention
 * est portée par le texte. Un tag sans « : » n'a pas de famille (il reste affiché tel quel). Les familles servent de facettes : colonne, filtre, regroupement.
 * Fonctions pures, reprises du front à l'identique.
 */
export type TagAnalyse = { famille: string | null; valeur: string; brut: string }
export const SEPARATEUR_TAG = ' : '

/** Bornes à l'écriture (RG-TAG-03) ; la lecture des fichiers existants reste tolérante. */
export const TAG_LONGUEUR_MAX = 80
export const FAMILLE_TAG_LONGUEUR_MAX = 40
export const TAGS_PAR_OBJET_MAX = 30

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

/** Familles du parc, triées : valeurs et compte d'objets (un objet compte une fois par valeur). Une famille garde l'écriture la plus fréquente. */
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

const Texte = (max: number) => z.string().trim().min(1).max(max)
/** Transformation de tags (commande `transformerTags`) : renommer une famille, fusionner des valeurs, supprimer une valeur. */
export const Transformation = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('renommer_famille'), de: Texte(FAMILLE_TAG_LONGUEUR_MAX), vers: Texte(FAMILLE_TAG_LONGUEUR_MAX) }),
  z.strictObject({ type: z.literal('fusionner_valeurs'), famille: Texte(FAMILLE_TAG_LONGUEUR_MAX), de: z.array(Texte(TAG_LONGUEUR_MAX)).min(1).max(50), vers: Texte(TAG_LONGUEUR_MAX) }),
  z.strictObject({ type: z.literal('supprimer_valeur'), famille: Texte(FAMILLE_TAG_LONGUEUR_MAX), valeur: Texte(TAG_LONGUEUR_MAX) }),
])
export type Transformation = z.infer<typeof Transformation>

/** Renomme une famille ou fusionne des valeurs sur une liste de tags : renvoie la nouvelle liste (sans doublon), ou `undefined` si rien ne change. */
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

/**
 * RG-TAG-03, contrôle à l'écriture seulement (appelé par la cohérence, jamais par le schéma de lecture) : au plus 30 tags, 80 caractères par tag,
 * 40 par famille. Toutes les violations, chacune en `validation`.
 */
export const erreursTags = (tags: readonly string[]): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  if (tags.length > TAGS_PAR_OBJET_MAX) erreurs.push({ code: 'validation', chemin: 'tags', detail: 'trop_de_tags' })
  tags.forEach((brut, i) => {
    if (brut.length > TAG_LONGUEUR_MAX) erreurs.push({ code: 'validation', chemin: `tags.${String(i)}`, detail: 'tag_trop_long' })
    const a = analyserTag(brut)
    if (a.famille !== null && a.famille.length > FAMILLE_TAG_LONGUEUR_MAX) erreurs.push({ code: 'validation', chemin: `tags.${String(i)}`, detail: 'famille_trop_longue' })
  })
  return erreurs
}
