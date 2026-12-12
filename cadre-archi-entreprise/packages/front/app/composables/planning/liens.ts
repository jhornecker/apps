import { computed } from 'vue'
import { cheminCoude } from '~/utils/piste'
import type { PlanningDonnees } from './donnees'
import type { PlanningGeometrie } from './geometrie'

export type Lien = { cle: string; d: string; classe: string }

const classeLien = (niveau: string | null, etat: string): string => (niveau === 'rouge' ? 'rouge' : niveau === 'orange' ? 'orange' : etat === 'tenue' ? 'tenue' : 'neutre')

/** Traits du graphique : séquence des lots, dépendances entre lots de l'initiative, liens vers les autres projets. */
export const usePlanningLiens = (id: () => string, { deps }: PlanningDonnees, g: PlanningGeometrie) => {
  const { placement, externes, placeLot, droite, gauche, rangeeLot, rangeeExterne, blocExterne } = g
  return computed<readonly Lien[]>(() => {
    const resultat: Lien[] = []
    const posees = placement.value.map((l) => placeLot(l))
    const indexLot = (cle: string): number => placement.value.findIndex((l) => l.id === cle)
    posees.forEach((p, i) => {
      const suivant = posees[i + 1]
      if (p !== null && suivant !== null && suivant !== undefined) resultat.push({ cle: `seq-${String(i)}`, d: cheminCoude({ x1: droite(p), x2: gauche(suivant), ligne1: rangeeLot(i), ligne2: rangeeLot(i + 1) }), classe: 'sequence' })
    })
    // Liens entre lots de la même initiative : le prérequis finit, le lot qui attend commence.
    for (const noeud of deps.value?.noeuds ?? []) {
      for (const d of noeud.dependDe) {
        if (d.cibleInitiative !== id()) continue
        const iSource = indexLot(noeud.noeud)
        const iCible = indexLot(d.cibleResolue ?? d.cible)
        const ps = iSource < 0 ? null : posees[iSource]
        const pc = iCible < 0 ? null : posees[iCible]
        if (ps === null || ps === undefined || pc === null || pc === undefined || iSource === iCible) continue
        resultat.push({ cle: `int-${d.id}`, d: cheminCoude({ x1: droite(pc), x2: gauche(ps), ligne1: rangeeLot(iCible), ligne2: rangeeLot(iSource) }), classe: classeLien(d.alerte?.niveau ?? null, d.etat) })
      }
    }
    for (const e of externes.value) {
      const i = indexLot(e.lot)
      const pl = i < 0 ? null : posees[i]
      const pe = blocExterne(e.cle)
      if (pl === null || pl === undefined || pe === null) continue
      const re = rangeeExterne(e.cle)
      const rl = rangeeLot(i)
      const t12 = e.sens === 'depend'
        ? { x1: droite(pe), x2: gauche(pl), ligne1: re, ligne2: rl }
        : { x1: droite(pl), x2: gauche(pe), ligne1: rl, ligne2: re }
      resultat.push({ cle: `ext-${e.cle}-${e.sens}-${e.lot}`, d: cheminCoude(t12), classe: classeLien(e.niveau, e.etat) })
    }
    return resultat
  })
}
