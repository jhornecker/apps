import { computed, inject, onBeforeUnmount, onMounted, provide, ref, watch, type InjectionKey } from 'vue'
import type GrilleTemps from '~/components/roadmap/GrilleTemps.vue'
import type { DependanceApi } from '~/utils/dependances'
import { usePlanningDonnees } from './donnees'
import { usePlanningEdition } from './edition'
import { usePlanningGeometrie } from './geometrie'
import { usePlanningLien } from './lien'
import { usePlanningLiens } from './liens'
import { usePlanningTirages } from './tirages'

export type LigneTableau = { cle: string; sens: 'depend' | 'requis'; lot: string; d: DependanceApi }

/**
 * Contexte de l'onglet Planning d'une initiative : l'onglet le crée et le fournit, ses sous-composants (`components/fiches/planning/`) le
 * lisent. Les lots se succèdent dans l'ordre, les autres projets liés sont des lignes en pointillé ; tout est calculé par le serveur ou par
 * `utils/planning-initiative.ts`, ce contexte ne fait que placer et relayer les gestes.
 */
export const creerPlanning = (id: () => string, surChange: () => void, compact?: { titre: string }) => {
  const donnees = usePlanningDonnees(id, surChange)
  const geo = usePlanningGeometrie(donnees, compact !== undefined)
  const liens = usePlanningLiens(id, donnees, geo)
  const ed = usePlanningEdition(id, donnees, geo)
  const lien = usePlanningLien(id, donnees, ed)
  const grille = ref<InstanceType<typeof GrilleTemps> | null>(null)
  const tirages = usePlanningTirages(donnees, geo, ed, grille)

  const tableau = computed<readonly LigneTableau[]>(() =>
    (donnees.deps.value?.noeuds ?? []).flatMap((x) => [
      ...x.dependDe.map((d) => ({ cle: `${d.id}-d`, sens: 'depend' as const, lot: x.noeud, d })),
      ...x.requisPar.map((d) => ({ cle: `${d.id}-r`, sens: 'requis' as const, lot: x.noeud, d })),
    ]),
  )
  const nbNonTenues = computed(() => tableau.value.filter((l) => l.d.alerte?.niveau === 'rouge').length)

  const surEchap = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') lien.annulerLien()
  }
  onMounted(() => {
    void donnees.charger()
    document.addEventListener('keydown', surEchap)
  })
  onBeforeUnmount(() => document.removeEventListener('keydown', surEchap))
  watch(id, () => {
    donnees.etat.value = 'chargement'
    ed.choisi.value = undefined
    geo.anneeChoisie.value = null
    lien.annulerLien()
    void donnees.charger()
  })
  return { compact, identifiant: computed(id), ...donnees, ...geo, liens, ...ed, ...lien, grille, ...tirages, tableau, nbNonTenues }
}
export type Planning = ReturnType<typeof creerPlanning>

const CLE: InjectionKey<Planning> = Symbol('planning-initiative')
export const fournirPlanning = (p: Planning): void => provide(CLE, p)
export const lirePlanning = (): Planning => {
  const p = inject(CLE)
  if (p === undefined) throw new Error('planning-initiative : contexte absent')
  return p
}
