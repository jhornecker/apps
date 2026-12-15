import { computed, nextTick, ref, watch, type Ref } from 'vue'
import type { EditeurSchemaEtat } from '~/composables/useEditeurSchema'
import { HAUTEUR, LARGEUR, miseEnPage } from '~/utils/editeur-schema'
import type { Niveau } from '~/utils/schemas'

/** Zone de dessin de l'éditeur : zoom ajusté à la fenêtre, cadre de la mini-carte et taille de la feuille. */
export const useZoneEditeurSchema = (e: EditeurSchemaEtat, niveau: Niveau, defile: Ref<HTMLElement | null>, zoom: Ref<number>) => {
  let ajusteDeja = false
  const largeurDe = (els: readonly { x: number }[]): number => Math.max(960, ...els.map((x) => x.x + LARGEUR + 80))
  const vueZone = ref({ x: 0, y: 0, l: 0, h: 0 })
  const majVue = (): void => {
    const d = defile.value
    if (d === null) return
    vueZone.value = { x: d.scrollLeft / zoom.value, y: d.scrollTop / zoom.value, l: d.clientWidth / zoom.value, h: d.clientHeight / zoom.value }
  }
  const ajuster = (): void => {
    // Un schéma dessiné par le serveur en une seule rangée serait trop petit : on le range par zones avant d'ajuster.
    // Un schéma servi sans position (généré) et trop large pour la fenêtre reçoit la mise en page classique, sans compter comme une modification.
    if (!ajusteDeja && e.sansPosition && largeurDe(e.courant.value.elements) > (defile.value?.clientWidth ?? 0)) e.placerParDefaut(miseEnPage(niveau, e.actuel.value))
    ajusteDeja = true
    const largeur = largeurDe(e.courant.value.elements)
    const dispo = defile.value?.clientWidth ?? 0
    // Jamais sous 80 % : en dessous, le texte des boîtes n'est plus lisible (on défile plutôt).
    zoom.value = dispo > 0 && dispo < largeur ? Math.max(0.8, Math.floor((dispo / largeur) * 10) / 10) : 1
    void nextTick(majVue)
  }
  watch(zoom, () => void nextTick(majVue))
  const mini = computed(() => {
    const els = e.courant.value.elements
    return { l: largeurDe(els), h: Math.max(620, ...els.map((x) => x.y + HAUTEUR + 80)) }
  })
  return { ajuster, vueZone, majVue, mini }
}
