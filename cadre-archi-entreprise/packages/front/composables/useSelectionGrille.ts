import { computed, ref, watch, type Ref } from 'vue'
import { cochables, selectionConservee, type BlocGrilleApi } from '~/utils/grille'

/**
 * Sélection des lignes de la grille (état d'affichage, sans règle) : cochées une à une ou toutes ensemble ; jamais un reliquat ni une ligne non
 * modifiable. Après une relecture, seuls les identifiants encore affichés restent cochés.
 */
export const useSelectionGrille = (blocs: Ref<readonly BlocGrilleApi[]>) => {
  const selection = ref<ReadonlySet<string>>(new Set())
  watch(blocs, (b) => { selection.value = selectionConservee(selection.value, b) })
  const ordonnables = computed(() => cochables(blocs.value))
  const toutesCochees = computed(() => ordonnables.value.length > 0 && ordonnables.value.every((i) => selection.value.has(i)))
  const cocher = (id: string, coche: boolean): void => {
    const s = new Set(selection.value)
    if (coche) s.add(id)
    else s.delete(id)
    selection.value = s
  }
  const cocherTout = (coche: boolean): void => { selection.value = coche ? new Set(ordonnables.value) : new Set() }
  const vider = (): void => { selection.value = new Set() }
  return { selection, ordonnables, toutesCochees, cocher, cocherTout, vider }
}
