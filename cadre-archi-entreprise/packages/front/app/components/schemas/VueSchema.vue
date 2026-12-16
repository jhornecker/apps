<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EditeurSchemaToile from '~/components/schemas/EditeurSchemaToile.vue'
import type { Selection } from '~/composables/useEditeurSchema'
import { useCalquesSchema } from '~/composables/useCalquesSchema'
import { HAUTEUR, LARGEUR, type Calque, type ElementEdite } from '~/utils/editeur-schema'
import { exporterSvg } from '~/utils/exporter-svg'
import type { DispositionApi } from '~/utils/schemas'
import { applicationsLiees, etatDepuisDisposition } from '~/utils/vue-schema'

/**
 * Consultation d'un schéma C1 ou C2 (UX-E22-F06) : la toile de l'éditeur en mode lecture, avec la barre des calques, le zoom, la mini-carte et
 * « Exporter en image ». Elle sert à l'onglet Architecture de l'initiative et aux schémas de la fiche application : même dessin, même disposition
 * du serveur. Aucun geste d'écriture (ni déplacement, ni flux, ni suppression) : les gestes propres à chaque fiche restent autour du composant.
 */
const props = defineProps<{
  disposition: DispositionApi
  titre: string
  /** Nom du système étudié, écrit sur le cadre du périmètre (C2). */
  systeme?: string
  /** Évaluation d'architecture (UX-E10-F11) : un échange laissé en question se dessine en rouge et en pointillé, dans l'ordre des liens. */
  traits?: readonly { mode: string | null; enQuestion: boolean }[] | null
  /** Plein écran (« Ouvrir en grand ») : la toile prend toute la hauteur et s'ajuste au départ en largeur ET en hauteur. */
  plein?: boolean
}>()
const { t } = useI18n()
const { calque, donnees, choisir: choisirCalque } = useCalquesSchema()
const etat = computed(() => etatDepuisDisposition(props.disposition))
/** Toile ajustée aux boîtes (`compact`) : une consultation n'a pas besoin de la grande feuille de l'éditeur. */
const habillage = computed(() => ({ compact: true, ...(props.traits ? { flux: props.traits.map((x) => (x.enQuestion ? 'en-question' : '')) } : {}) }))
const selection = ref<Selection>(null)
const toile = ref<InstanceType<typeof EditeurSchemaToile> | null>(null)
const defile = ref<HTMLElement | null>(null)
const zoom = ref(1)
const vueZone = ref({ x: 0, y: 0, l: 0, h: 0 })
const taille = computed(() => ({
  l: Math.max(...etat.value.elements.map((x: ElementEdite) => x.x + LARGEUR + 20)),
  h: Math.max(...etat.value.elements.map((x: ElementEdite) => x.y + HAUTEUR + 20)),
}))
const CALQUES: readonly Calque[] = ['aucun', 'time', 'criticite', 'fin_support']

const majVue = (): void => {
  const d = defile.value
  if (d === null) return
  vueZone.value = { x: d.scrollLeft / zoom.value, y: d.scrollTop / zoom.value, l: d.clientWidth / zoom.value, h: d.clientHeight / zoom.value }
}
/** Jamais sous 50 % : en dessous, le texte des boîtes n'est plus lisible (on défile plutôt). */
const ajuster = (): void => {
  const l = defile.value?.clientWidth ?? 0
  const h = defile.value?.clientHeight ?? 0
  // Plein écran : tout le schéma tient dans la fenêtre au départ (jusqu'à 30 %), sans dépasser 150 %.
  if (props.plein && l > 0 && h > 0) zoom.value = Math.min(1.5, Math.max(0.3, Math.floor(Math.min(l / taille.value.l, h / taille.value.h) * 10) / 10))
  else zoom.value = l > 0 && l < taille.value.l ? Math.max(0.5, Math.floor((l / taille.value.l) * 10) / 10) : 1
  void nextTick(majVue)
}
const changerZoom = (pas: number): void => { zoom.value = Math.min(2, Math.max(props.plein ? 0.3 : 0.5, Math.round((zoom.value + pas) * 10) / 10)) }
// En plein écran, la fenêtre n'a sa taille qu'une fois ouverte : l'ajustement attend la première image.
onMounted(() => { if (props.plein) requestAnimationFrame(ajuster); else ajuster() })
// Un autre schéma (C1 puis C2) : la sélection n'a plus de sens, le zoom se réajuste et le calque actif se relit pour les nouvelles boîtes.
watch(() => props.disposition, () => {
  selection.value = null
  ajuster()
  if (calque.value !== 'aucun') void choisirCalque(calque.value, applicationsLiees(etat.value))
})
watch(zoom, () => void nextTick(majVue))
defineExpose({ svg: computed(() => toile.value?.svg ?? null) })
</script>

<template>
  <section
    :class="['vue-schema', { 'plein-ecran': plein }]"
    :aria-label="titre"
  >
    <div
      class="barre"
      role="toolbar"
      :aria-label="t('schemas.editeur.outils')"
    >
      <span class="etiq">{{ t('schemas.editeur.calque') }}</span>
      <div
        class="segments"
        role="group"
        :aria-label="t('schemas.editeur.calque')"
      >
        <button
          v-for="c in CALQUES"
          :key="c"
          type="button"
          :aria-pressed="calque === c"
          @click="choisirCalque(c, applicationsLiees(etat))"
        >
          {{ t(`schemas.editeur.calques.${c}`) }}
        </button>
      </div>
      <span class="espace" />
      <button
        type="button"
        class="bouton petit"
        @click="toile?.svg && exporterSvg(toile.svg, titre)"
      >
        {{ t('schemas.editeur.exporter') }}
      </button>
    </div>
    <div class="zone">
      <div
        ref="defile"
        class="defile"
        @scroll="majVue"
      >
        <EditeurSchemaToile
          ref="toile"
          :etat="etat"
          :cadre="disposition.perimetre"
          :selection="selection"
          :calque="calque"
          :donnees="donnees"
          :retires="[]"
          :flux-retires="[]"
          :ajoutes="new Set()"
          :zoom="zoom"
          :titre="titre"
          :systeme="systeme ?? ''"
          :lecture-seule="true"
          :habillage="habillage"
          @choisir="selection = $event"
        />
      </div>
      <div class="pied">
        <div
          class="zoom"
          role="group"
          :aria-label="t('schemas.editeur.zoom')"
        >
          <button
            type="button"
            :aria-label="t('schemas.editeur.zoom_moins')"
            @click="changerZoom(-0.1)"
          >
            {{ t('schemas.editeur.sym.moins') }}
          </button>
          <span>{{ Math.round(zoom * 100) }} %</span>
          <button
            type="button"
            :aria-label="t('schemas.editeur.zoom_plus')"
            @click="changerZoom(0.1)"
          >
            {{ t('schemas.editeur.sym.plus') }}
          </button>
          <button
            type="button"
            :aria-label="t('schemas.editeur.zoom_ajuste')"
            @click="ajuster()"
          >
            {{ t('schemas.editeur.sym.ajuste') }}
          </button>
        </div>
        <svg
          class="mini"
          aria-hidden="true"
          :viewBox="`0 0 ${String(taille.l)} ${String(taille.h)}`"
        >
          <rect
            v-for="x in etat.elements"
            :key="x.cle"
            :x="x.x"
            :y="x.y"
            :width="LARGEUR"
            :height="HAUTEUR"
            rx="10"
          />
          <rect
            class="cadre-vue"
            :x="vueZone.x"
            :y="vueZone.y"
            :width="Math.min(vueZone.l, taille.l)"
            :height="Math.min(vueZone.h, taille.h)"
          />
        </svg>
      </div>
    </div>
  </section>
</template>

<style scoped>
.vue-schema.plein-ecran { flex: 1; min-height: 0; grid-template-rows: auto 1fr; }
.vue-schema.plein-ecran .zone { display: flex; flex-direction: column; min-height: 0; }
.vue-schema.plein-ecran .defile { flex: 1; max-height: none; min-height: 0; }
.vue-schema { display: grid; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); overflow: hidden; }
@media (max-width: 56.25rem) { .vue-schema { grid-template-columns: minmax(0, 1fr); } }
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.5rem; border-bottom: 1px solid var(--bordure); }
.espace { flex: 1; }
.etiq { color: var(--texte-secondaire); font-size: 0.875rem; }
.segments { display: inline-flex; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); overflow: hidden; }
.segments button { font: inherit; font-size: 0.875rem; padding: 0.25rem 0.7rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.segments button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.zone { position: relative; min-width: 0; background-image: radial-gradient(var(--bordure) 1px, transparent 1px); background-size: 20px 20px; }
.defile { overflow: auto; min-height: 14rem; max-height: 34rem; }
.pied { display: flex; align-items: flex-end; justify-content: space-between; gap: 1rem; padding: 0.5rem 0.75rem; border-top: 1px solid var(--bordure); background: var(--surface); }
.zoom { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.15rem 0.35rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); font-size: 0.875rem; }
.zoom button { font: inherit; border: 0; background: none; padding: 0.15rem 0.45rem; cursor: pointer; color: var(--texte); }
.mini { width: 9rem; height: 5.5rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface-douce); pointer-events: none; }
.mini rect { fill: var(--couleur-accent); opacity: 0.55; }
.mini .cadre-vue { fill: none; stroke: var(--texte); stroke-width: 14; opacity: 1; }
</style>
