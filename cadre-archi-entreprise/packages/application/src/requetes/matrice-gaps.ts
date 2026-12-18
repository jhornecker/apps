import { comparerCodes, err, ok, ordreMatrice, CodeParametre, Priorite, StatutInitiative, type EnjId, type GapId, type IniId, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation } from '../commandes/commun.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

export const SEUIL_RECOUVREMENT = 3

/** Colonnes servies : `visees` (défaut) ne garde que les initiatives qui visent au moins un gap affiché ; `toutes` rend chaque initiative (liaison manuelle d'un gap non traité). */
export const COLONNES_MATRICE_GAPS = ['visees', 'toutes'] as const
/** Gaps servis : `tous` (défaut), ou `non_traites` : seulement ceux que l'alerte « sans initiative » compte. */
export const PORTEES_MATRICE_GAPS = ['tous', 'non_traites'] as const

const Entree = z.strictObject({
  colonnes: z.enum(COLONNES_MATRICE_GAPS).optional(),
  portee: z.enum(PORTEES_MATRICE_GAPS).optional(),
  portefeuilles: z.array(CodeParametre).max(100).optional(),
  statuts: z.array(StatutInitiative).max(10).optional(),
  priorites: z.array(Priorite).max(3).optional(),
})
export type EntreeMatriceGaps = z.input<typeof Entree>

/** Haute avant moyenne avant basse (tout autre libellé de priorité passe après). */
const RANG_PRIORITE_GAP: Readonly<Record<string, number>> = { haute: 0, moyenne: 1, basse: 2 }

export type CelluleMatrice = 'reduit' | 'contribue'
export type CouvertureGap = 'couvert' | 'partiel' | 'aucune'

export type MatriceGaps = {
  /** Gaps groupés par enjeu ; `enjeu: null` regroupe les gaps sans enjeu. */
  groupes: readonly {
    enjeu: { id: EnjId; titre: string } | null
    gaps: readonly {
      id: GapId
      titre: string
      statut: string
      priorite: string
      couverture: CouvertureGap
      /** Gap qui attend encore une initiative (non traité et pas résorbé) : l'alerte du haut le compte, la ligne passe en tête de son groupe. */
      sansInitiative: boolean
      /** Niveau de chaque initiative qui vise le gap ; une initiative absente = cellule vide. */
      cellules: Readonly<Record<string, CelluleMatrice>>
    }[]
  }[]
  /** Colonnes, groupées par portefeuille puis par priorité (l'ordre de la matrice des adhérences). */
  initiatives: readonly { id: IniId; titre: string; statut: string; portefeuille: string | null; priorite: Priorite }[]
  /** Portefeuilles des initiatives suivies, avant tout filtre : les choix du filtre ne rétrécissent pas quand on filtre. */
  portefeuilles: readonly string[]
  /** Statuts proposables au filtre des colonnes : ceux d'une initiative suivie (hors abandonnée), dans l'ordre du cycle de vie. */
  statuts: readonly z.infer<typeof StatutInitiative>[]
  /** Initiatives suivies (non abandonnées) avant filtre de colonnes. */
  totalInitiatives: number
  /** Les alertes portent sur tous les gaps et toutes les initiatives suivis, quels que soient les filtres. */
  alertes: {
    gapsSansInitiative: readonly GapId[]
    initiativesSansGap: readonly IniId[]
    /** Gaps visés par plus de 3 initiatives (risque de recouvrement). */
    gapsSurcharges: readonly GapId[]
  }
}

const couvertureDe = (niveaux: readonly string[]): CouvertureGap => {
  if (niveaux.includes('reduit')) return 'couvert'
  return niveaux.length > 0 ? 'partiel' : 'aucune'
}

type RangEnjeu = Readonly<[number, number]>
const SANS_RANG: RangEnjeu = [Number.MAX_SAFE_INTEGER, 0]

/**
 * Les enjeux dans l'ordre de l'écran Enjeux : par enjeu stratégique (S1, S2…), avec ses enjeux opérationnels (O1.1, O1.2…) ; les enjeux non rattachés
 * ensuite (par identifiant) ; le groupe sans enjeu en dernier. `rangs` : rang de chaque enjeu rattaché, calculé comme les codes de l'arbre.
 */
const comparerEnjeux = (rangs: ReadonlyMap<string, RangEnjeu>) => (a: string | null, b: string | null): number => {
  if (a === null) return b === null ? 0 : 1
  if (b === null) return -1
  const [ra, rb] = [rangs.get(a) ?? SANS_RANG, rangs.get(b) ?? SANS_RANG]
  return ra[0] - rb[0] || ra[1] - rb[1] || a.localeCompare(b)
}

/** Rang d'un enjeu dans l'arbre : (indice du stratégique, 0 pour lui-même, 1 + indice de l'opérationnel sous lui) ; les non rattachés n'ont pas de rang. */
const rangsDesEnjeux = (enjeux: readonly { id: string; niveau: string; depreciation: unknown; liens: readonly { type: string; cible: unknown }[] }[]): ReadonlyMap<string, RangEnjeu> => {
  const parId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  // UX-E42 : un enjeu déprécié n'a plus de rang dans l'arbre.
  const actifs = enjeux.filter((e) => e.depreciation === null)
  const strategiques = actifs.filter((e) => e.niveau === 'strategique').toSorted(parId)
  const rangs = new Map<string, RangEnjeu>()
  strategiques.forEach((st, i) => {
    rangs.set(st.id, [i, 0])
    actifs.filter((e) => e.niveau === 'operationnel' && e.liens.some((l) => l.type === 'repond_a' && l.cible === st.id)).toSorted(parId)
      .forEach((o, j) => rangs.set(o.id, [i, j + 1]))
  })
  return rangs
}

/** Gaps en lignes (par enjeu), initiatives en colonnes ; calculée à la demande depuis l'index. */
export const matriceGaps =
  (deps: DepsRequete) =>
  async (entree: EntreeMatriceGaps = {}): Promise<Result<MatriceGaps, ErreurCommande>> => {
    const acces = autoriser(deps, 'matriceGaps')
    if (!acces.ok) return acces
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const filtres = lu.data
    const [gaps, initiatives, enjeux] = await Promise.all([tous(deps.index, 'gap'), tous(deps.index, 'initiative'), tous(deps.index, 'enjeu')])
    const colonnes = initiatives.filter((i) => i.statut !== 'abandonnee')
    const gapsSuivis = gaps.filter((g) => g.statut !== 'abandonne')
    const titreEnjeu = new Map(enjeux.map((e) => [e.id as string, e.titre]))

    const cellulesDe = (gap: GapId): Record<string, CelluleMatrice> => {
      const cellules: Record<string, CelluleMatrice> = {}
      for (const i of colonnes) for (const l of i.liens) if (l.type === 'vise' && l.cible === gap && l.niveau !== null) cellules[i.id] = l.niveau
      return cellules
    }

    const parEnjeu = new Map<string | null, MatriceGaps['groupes'][number]['gaps'][number][]>()
    const sansInitiative: GapId[] = []
    const surcharges: GapId[] = []
    const seulementNonTraites = filtres.portee === 'non_traites'
    for (const g of gapsSuivis) {
      const cellules = cellulesDe(g.id)
      const niveaux = Object.values(cellules)
      const couverture = couvertureDe(niveaux)
      // Un gap résorbé n'attend plus d'initiative : il reste visible, sans alerte.
      const attend = niveaux.length === 0 && g.statut !== 'resorbe'
      if (attend) sansInitiative.push(g.id)
      if (niveaux.length > SEUIL_RECOUVREMENT) surcharges.push(g.id)
      if (seulementNonTraites && !attend) continue
      // « Celles qui visent un gap » (demandé explicitement par l'écran) : seuls les gaps visés par une initiative restent en lignes (et donc leurs enjeux) ; « Tout voir » rend les autres.
      if (!seulementNonTraites && filtres.colonnes === 'visees' && niveaux.length === 0) continue
      const sert = g.liens.find((l) => l.type === 'sert')?.cible ?? null
      const cle = sert !== null && titreEnjeu.has(sert) ? sert : null
      parEnjeu.set(cle, [...(parEnjeu.get(cle) ?? []), { id: g.id, titre: g.titre, statut: g.statut, priorite: g.priorite, couverture, sansInitiative: attend, cellules }])
    }

    const ordreEnjeux = comparerEnjeux(rangsDesEnjeux(enjeux))
    const groupes = [...parEnjeu.entries()]
      .sort(([a], [b]) => ordreEnjeux(a, b))
      .map(([cle, lignes]) => ({
        enjeu: cle === null ? null : { id: cle as EnjId, titre: titreEnjeu.get(cle) ?? cle },
        // En tête de leur groupe : les gaps qui attendent une initiative, puis par priorité décroissante, puis par identifiant.
        gaps: lignes.toSorted((x, y) =>
          Number(y.sansInitiative) - Number(x.sansInitiative) || (RANG_PRIORITE_GAP[x.priorite] ?? 3) - (RANG_PRIORITE_GAP[y.priorite] ?? 3) || x.id.localeCompare(y.id)),
      }))

    const idsSuivis = new Set(gapsSuivis.map((g) => g.id as string))
    const visaitUnGapSuivi = (i: (typeof colonnes)[number]): boolean => i.liens.some((l) => l.type === 'vise' && idsSuivis.has(l.cible))
    // Colonnes : les filtres de portefeuille, de statut et de priorité, puis (par défaut) seulement celles qui visent un gap suivi. On ne se limite pas aux gaps
    // affichés : en mode « non traités », aucun gap affiché n'est visé, et il resterait alors zéro colonne pour les lier.
    const passe = <T>(choix: readonly T[] | undefined, v: T | null): boolean => choix === undefined || choix.length === 0 || (v !== null && choix.includes(v))
    const retenues = colonnes.filter(
      (i) =>
        passe(filtres.portefeuilles, i.portefeuille) && passe(filtres.statuts, i.statut) && passe(filtres.priorites, i.priorite) &&
        (filtres.colonnes === 'toutes' || i.liens.some((l) => l.type === 'vise' && l.niveau !== null && idsSuivis.has(l.cible))),
    )
    const ordonnees = ordreMatrice(retenues)
    const idsColonnes = new Set(ordonnees.map((i) => i.id as string))
    const portefeuilles = [...new Set(colonnes.flatMap((i) => (i.portefeuille === null ? [] : [i.portefeuille])))].toSorted(comparerCodes)
    return ok({
      // Une case n'existe que sous une colonne affichée (la couverture, elle, compte toutes les initiatives suivies).
      groupes: groupes.map((g) => ({ ...g, gaps: g.gaps.map((x) => ({ ...x, cellules: Object.fromEntries(Object.entries(x.cellules).filter(([ini]) => idsColonnes.has(ini))) })) })),
      initiatives: ordonnees.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, priorite: i.priorite })),
      portefeuilles,
      statuts: StatutInitiative.options.filter((s) => s !== 'abandonnee'),
      totalInitiatives: colonnes.length,
      alertes: {
        gapsSansInitiative: sansInitiative,
        initiativesSansGap: colonnes.filter((i) => i.statut !== 'cloturee' && !visaitUnGapSuivi(i)).map((i) => i.id),
        gapsSurcharges: surcharges,
      },
    })
  }
