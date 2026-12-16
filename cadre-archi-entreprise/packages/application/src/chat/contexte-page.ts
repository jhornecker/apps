import { CampagneId, CibleSaisie, ExerciceId, IniId, LotIniId, Objet, ObjetId, TypeObjet, type ContextePage, type MessageChat } from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif, type DepsExtensions } from '../extensions.ts'
import { COLONNES_LISTE } from '../requetes/lister.ts'
import type { CasOutils } from './registre.ts'

/**
 * Contexte de page envoyé par le front (UX-E13-L1, F01) : ce que l'utilisateur a sous les yeux. **Déclaré ici** et réutilisé par la route
 * (une seule source). Jamais un texte libre de la page : le serveur le revalide (`revaliderContexte`) avant de le ranger et de le passer au
 * modèle comme donnée délimitée.
 */
export const ContextePageEntree = z.discriminatedUnion('page', [
  z.strictObject({ page: z.literal('fiche'), objet: z.string().max(40), onglet: z.string().max(30).optional() }),
  z.strictObject({ page: z.literal('liste'), type: TypeObjet, statut: z.string().max(40).optional(), filtres: z.record(z.string().max(40), z.string().max(80)).optional() }),
  z.strictObject({ page: z.literal('campagne'), campagne: z.string().max(20) }),
  z.strictObject({ page: z.literal('autre') }),
])
export type ContextePageEntree = z.infer<typeof ContextePageEntree>

/** Fiche : l'objet (ou le lot) est relu avec l'identité de l'utilisateur ; inconnu, masqué, refusé ou mal formé : `ignore`. */
const fiche = async (cas: Pick<CasOutils, 'lireFiche'>, objet: string, onglet: string | undefined): Promise<ContextePage> => {
  const cible = CibleSaisie.safeParse(objet)
  if (!cible.success) return { page: 'ignore' }
  const nomOnglet = onglet !== undefined && /^[a-z_]{1,30}$/.test(onglet) ? onglet : null
  const lot = LotIniId.safeParse(cible.data)
  if (lot.success) {
    const ini = IniId.safeParse(lot.data.slice(0, lot.data.lastIndexOf('-L')))
    if (!ini.success) return { page: 'ignore' }
    const lue = await cas.lireFiche({ id: ini.data })
    if (!lue.ok || lue.valeur.objet.type !== 'initiative') return { page: 'ignore' }
    const trouve = lue.valeur.objet.lots.find((l) => l.id === lot.data)
    return trouve === undefined ? { page: 'ignore' } : { page: 'fiche', objet: lot.data, type: 'lot', titre: trouve.titre.slice(0, 500), statut: trouve.statut, onglet: nomOnglet }
  }
  const id = ObjetId.safeParse(cible.data)
  if (!id.success) return { page: 'ignore' }
  const lue = await cas.lireFiche({ id: id.data })
  if (!lue.ok) return { page: 'ignore' }
  return { page: 'fiche', objet: id.data, type: lue.valeur.objet.type, titre: lue.valeur.objet.titre.slice(0, 500), statut: lue.valeur.objet.statut.slice(0, 40), onglet: nomOnglet }
}

/** Statuts du schéma de chaque type d'objet (source unique : le schéma de l'objet). */
export const statutsDuType = (type: TypeObjet): readonly string[] => {
  const forme = Objet.options.find((o) => o.shape.type.value === type)?.shape.statut as { options?: readonly string[] } | undefined
  return forme?.options ?? []
}

/** Liste : les filtres hors des colonnes du type sont retirés et nommés dans `ignores` ; le nombre est celui que l'écran affiche. */
const liste = async (cas: Pick<CasOutils, 'listerObjets'>, entree: Extract<ContextePageEntree, { page: 'liste' }>): Promise<ContextePage> => {
  const colonnes: readonly string[] = COLONNES_LISTE[entree.type]
  const filtres: Record<string, string> = {}
  const ignores: string[] = []
  for (const [cle, valeur] of Object.entries(entree.filtres ?? {})) {
    if (colonnes.includes(cle)) filtres[cle] = valeur
    else if (ignores.length < 10) ignores.push(cle)
  }
  // Un statut hors de ceux du type n'est ni recopié ni appliqué : il est nommé dans `ignores`.
  const statut = entree.statut !== undefined && statutsDuType(entree.type).includes(entree.statut) ? entree.statut : null
  if (entree.statut !== undefined && statut === null && ignores.length < 10) ignores.push('statut')
  const lue = await cas.listerObjets({ type: entree.type, ...(statut === null ? {} : { statut }), filtres })
  if (!lue.ok) return { page: 'ignore' }
  return { page: 'liste', type: entree.type, statut, filtres, nombre: lue.valeur.length, ignores }
}

/** Campagne : `CampagneId` parsé, extension Budget active, exercice existant (lu avec l'identité) ; sinon `ignore`. */
const campagne = async (cas: Pick<CasOutils, 'lireFiche'>, deps: DepsExtensions, brut: string): Promise<ContextePage> => {
  const id = CampagneId.safeParse(brut)
  if (!id.success || !budgetActif(deps)) return { page: 'ignore' }
  const exercice = ExerciceId.safeParse(id.data.slice(0, 8))
  if (!exercice.success) return { page: 'ignore' }
  const lue = await cas.lireFiche({ id: exercice.data })
  return lue.ok ? { page: 'campagne', campagne: id.data } : { page: 'ignore' }
}

/**
 * Revalide le contexte envoyé par le front (F01) : `fiche` (ID parsé puis `lireFiche` avec l'identité ; inconnu, masqué ou refusé :
 * `ignore`), `liste` (filtres hors `COLONNES_LISTE[type]` retirés et listés dans `ignores`, `nombre` par `listerObjets`), `campagne`
 * (`CampagneId` parsé, Budget actif, exercice existant), `autre`. Un contexte invalide n'est **jamais une erreur** : `ignore`, sans écho
 * du titre ni de l'identifiant. `null` : aucun contexte envoyé.
 */
export const revaliderContexte = async (
  cas: Pick<CasOutils, 'lireFiche' | 'listerObjets'>,
  deps: DepsExtensions,
  entree: ContextePageEntree | undefined,
): Promise<ContextePage | null> => {
  if (entree === undefined) return null
  try {
    switch (entree.page) {
      case 'fiche': return await fiche(cas, entree.objet, entree.onglet)
      case 'liste': return await liste(cas, entree)
      case 'campagne': return await campagne(cas, deps, entree.campagne)
      case 'autre': return { page: 'autre' }
    }
  } catch {
    return { page: 'ignore' }
  }
}

/** Une valeur sur une seule ligne : retours à la ligne et espaces multiples ramenés à un espace (une donnée ne fabrique pas de ligne de consigne). */
const uneLigne = (v: string): string => v.replace(/\s+/g, ' ').trim()

/** Lignes de données décrivant la page, pour le bloc `page` du tour : valeurs revalidées, délimitées par l'appelant (un titre est une donnée). */
export const blocPage = (page: ContextePage | null): string | null => {
  if (page === null || page.page === 'ignore') return null
  switch (page.page) {
    case 'fiche': return [`page : fiche`, `objet : ${uneLigne(page.objet)}`, `type : ${page.type}`, `titre : ${uneLigne(page.titre)}`, `statut : ${uneLigne(page.statut)}`, ...(page.onglet === null ? [] : [`onglet : ${uneLigne(page.onglet)}`])].join('\n')
    case 'liste': return [`page : liste`, `type : ${page.type}`, `statut : ${page.statut === null ? 'tous' : uneLigne(page.statut)}`, `affichees : ${String(page.nombre)}`, ...Object.entries(page.filtres).map(([c, v]) => `filtre ${uneLigne(c)} : ${uneLigne(v)}`), ...(page.ignores.length === 0 ? [] : [`filtres non reconnus : ${page.ignores.map(uneLigne).join(', ')}`])].join('\n')
    case 'campagne': return [`page : campagne`, `campagne : ${uneLigne(page.campagne)} (une campagne, pas un exercice)`, `exercice de cette campagne : ${uneLigne(page.campagne).slice(0, 8)}`].join('\n')
    case 'autre': return 'page : autre (aucun objet ouvert)'
  }
}

/** Le contexte de page du dernier message de l'utilisateur qui en porte un (RG-CTX-05) ; `ignore` : aucun. */
export const pageCourante = (messages: readonly MessageChat[]): ContextePage | null => {
  for (const m of messages.toReversed()) if (m.role === 'utilisateur' && m.contexte !== null) return m.contexte
  return null
}
