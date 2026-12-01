import { ok, type EnjId, type GapId, type IniId, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

export const SEUIL_RECOUVREMENT = 3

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
      /** Niveau de chaque initiative qui vise le gap ; une initiative absente = cellule vide. */
      cellules: Readonly<Record<string, CelluleMatrice>>
    }[]
  }[]
  initiatives: readonly { id: IniId; titre: string; statut: string }[]
  alertes: {
    gapsSansInitiative: readonly GapId[]
    initiativesSansGap: readonly IniId[]
    /** Gaps visés par plus de 3 initiatives (risque de recouvrement). */
    gapsSurcharges: readonly GapId[]
  }
}

/** Gaps en lignes (par enjeu), initiatives en colonnes ; calculée à la demande depuis l'index. */
export const matriceGaps =
  (deps: DepsRequete) =>
  async (): Promise<Result<MatriceGaps, ErreurCommande>> => {
    const acces = autoriser(deps, 'matriceGaps')
    if (!acces.ok) return acces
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
    for (const g of gapsSuivis) {
      const cellules = cellulesDe(g.id)
      const niveaux = Object.values(cellules)
      let couverture: CouvertureGap
      if (niveaux.includes('reduit')) couverture = 'couvert'
      else if (niveaux.length > 0) couverture = 'partiel'
      else couverture = 'aucune'
      // Un gap résorbé n'attend plus d'initiative : il reste visible, sans alerte.
      if (niveaux.length === 0 && g.statut !== 'resorbe') sansInitiative.push(g.id)
      if (niveaux.length > SEUIL_RECOUVREMENT) surcharges.push(g.id)
      const sert = g.liens.find((l) => l.type === 'sert')?.cible ?? null
      const cle = sert !== null && titreEnjeu.has(sert) ? sert : null
      parEnjeu.set(cle, [...(parEnjeu.get(cle) ?? []), { id: g.id, titre: g.titre, statut: g.statut, priorite: g.priorite, couverture, cellules }])
    }

    const groupes = [...parEnjeu.entries()]
      .sort(([a], [b]) => {
        if (a === null) return 1
        if (b === null) return -1
        return a.localeCompare(b)
      })
      .map(([cle, lignes]) => ({ enjeu: cle === null ? null : { id: cle as EnjId, titre: titreEnjeu.get(cle) ?? cle }, gaps: lignes }))

    const idsSuivis = new Set(gapsSuivis.map((g) => g.id as string))
    const visaitUnGapSuivi = (i: (typeof colonnes)[number]): boolean => i.liens.some((l) => l.type === 'vise' && idsSuivis.has(l.cible))
    return ok({
      groupes,
      initiatives: colonnes.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut })),
      alertes: {
        gapsSansInitiative: sansInitiative,
        initiativesSansGap: colonnes.filter((i) => i.statut !== 'cloturee' && !visaitUnGapSuivi(i)).map((i) => i.id),
        gapsSurcharges: surcharges,
      },
    })
  }
