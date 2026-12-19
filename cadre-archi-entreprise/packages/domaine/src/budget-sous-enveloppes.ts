import { z } from 'zod'
import { repartirAuPlusFortReste } from './budget-arrondi.ts'
import type { CompositionMontants } from './budget-montants.ts'

// Tableau des sous-enveloppes de la fiche initiative (UX-E04-F20, RV6, RG-VFI-06) : deux découpages du même coût total, par nature (capex, opex) et par réalisation
// (interne, accompagnement compris, et externe), répartis entre années précédentes, exercice et années suivantes (report). Euros entiers ; chaque découpage
// retombe exactement sur sa colonne (plus fort reste), et les colonnes sur le coût total.

export const LigneTableauSousEnveloppes = z.enum(['capex', 'opex', 'total_nature', 'interne', 'externe', 'total_realisation', 'accompagnement', 'transverses'])
export type LigneTableauSousEnveloppes = z.infer<typeof LigneTableauSousEnveloppes>

export const CellulesSousEnveloppes = z.strictObject({ total: z.number(), anterieur: z.number(), exercice: z.number(), report: z.number() })
export type CellulesSousEnveloppes = z.infer<typeof CellulesSousEnveloppes>
export const TableauSousEnveloppes = z.array(z.strictObject({ ligne: LigneTableauSousEnveloppes, ...CellulesSousEnveloppes.shape }))
export type TableauSousEnveloppes = z.infer<typeof TableauSousEnveloppes>

const COLONNES = ['total', 'anterieur', 'exercice', 'report'] as const

/**
 * RG-VFI-06 : `composition` est la composition **allouée** (l'accompagnement, 15 % de l'externe par défaut, s'ajoute au coût et compte en interne : RG-BUD-02, 05).
 * `parts` : part antérieure, build de l'exercice et report (F02). Vide si rien n'est chiffré.
 */
export const tableauSousEnveloppes = (
  composition: Pick<CompositionMontants, 'capex' | 'opex' | 'interne' | 'externe' | 'accompagnement'>, parts: { readonly anterieur: number; readonly exercice: number; readonly report: number },
  /** RG-BUD-23 : part des transverses « en plus » (déjà comprise dans `composition`), affichée en ligne « dont ». */
  transverses = 0,
): TableauSousEnveloppes => {
  const cout = composition.capex + composition.opex
  if (cout <= 0) return []
  const [anterieur = 0, exercice = 0, report = 0] = repartirAuPlusFortReste([parts.anterieur, parts.exercice, parts.report], 1, cout)
  const colonnes: Record<(typeof COLONNES)[number], number> = { total: anterieur + exercice + report, anterieur, exercice, report }
  const interne = composition.interne + composition.accompagnement
  const decoupe = (a: number, b: number): Record<'a' | 'b', CellulesSousEnveloppes> => {
    const parColonne = COLONNES.map((c) => repartirAuPlusFortReste([(colonnes[c] * a) / cout, (colonnes[c] * b) / cout], 1, colonnes[c]))
    const cellules = (k: 0 | 1): CellulesSousEnveloppes => ({ total: parColonne[0]?.[k] ?? 0, anterieur: parColonne[1]?.[k] ?? 0, exercice: parColonne[2]?.[k] ?? 0, report: parColonne[3]?.[k] ?? 0 })
    return { a: cellules(0), b: cellules(1) }
  }
  const nature = decoupe(composition.capex, composition.opex)
  const realisation = decoupe(interne, composition.externe)
  const accompagnement = Object.fromEntries(COLONNES.map((c) => [c, Math.min(realisation.a[c], Math.round((colonnes[c] * composition.accompagnement) / cout))])) as CellulesSousEnveloppes
  const dontTransverses = Object.fromEntries(COLONNES.map((c) => [c, Math.min(realisation.a[c], Math.round((colonnes[c] * transverses) / cout))])) as CellulesSousEnveloppes
  return [
    { ligne: 'capex', ...nature.a }, { ligne: 'opex', ...nature.b }, { ligne: 'total_nature', ...colonnes },
    { ligne: 'interne', ...realisation.a }, { ligne: 'externe', ...realisation.b }, { ligne: 'total_realisation', ...colonnes },
    { ligne: 'accompagnement', ...accompagnement },
    ...(transverses > 0 ? [{ ligne: 'transverses' as const, ...dontTransverses }] : []),
  ]
}
