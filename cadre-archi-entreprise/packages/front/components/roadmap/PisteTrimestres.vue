<script setup lang="ts">
import { computed } from 'vue'
import GrilleTemps from '~/components/planification/GrilleTemps.vue'
import { rangeesDesBandes } from '~/utils/roadmap'

/**
 * Piste de trimestres (extraite de la vue simplifiée L4-E09, réutilisée par la Roadmap de campagne F09) : la grille de huit trimestres, une bande par
 * portefeuille (étiquette à gauche, séparateur, rangées réservées), un état vide. Elle ne sait rien d'un bloc : ils arrivent par le slot `bande`, placés en
 * `grid-column` / `grid-row` à partir de la rangée fournie. Lecture seule ; aucune règle.
 */
export type BandePiste = { readonly cle: string; readonly lignes: number; readonly aria: string }
const props = withDefaults(defineProps<{
  annee: number; trimestres: readonly string[]; bandes: readonly BandePiste[]; vide?: boolean
  /** UX-E04-F18 : trimestres de la campagne mis en évidence. */
  enEvidence?: readonly string[]
  /** UX-E04-F18 : une étiquette par rangée (en-tête de la bande, puis une initiative par rangée), lignes basses, sans minimum de rangées. */
  parRangee?: boolean
}>(), { vide: false, enEvidence: () => [], parRangee: false })
/** Une bande occupe au moins deux rangées : son étiquette (portefeuille, statut, lien) y tient sans déborder sur la bande voisine. */
const RANGEES_MIN = 2
const rangees = computed(() => rangeesDesBandes(props.bandes.map((b) => (props.parRangee ? b.lignes : Math.max(RANGEES_MIN, b.lignes)))))
const nbLignes = computed(() => rangees.value.reduce((s, r) => s + r.nombre, 0))
const debut = (i: number): number => rangees.value[i]?.debut ?? 1
const nombre = (i: number): number => rangees.value[i]?.nombre ?? 1
</script>

<template>
  <GrilleTemps
    :annee="annee"
    :trimestres="trimestres"
    :lignes="Math.max(nbLignes, 3)"
    :en-evidence="enEvidence"
    :serree="parRangee"
    etiquettes
  >
    <template #etiquettes>
      <div
        v-for="(bande, i) in bandes"
        :key="bande.cle"
        class="etiquette-bande"
        :class="{ 'par-rangee': parRangee }"
        role="group"
        :aria-label="bande.aria"
        :style="{ gridRow: `${String(debut(i))} / span ${String(nombre(i))}` }"
      >
        <slot
          name="etiquette"
          :bande="bande"
          :index="i"
        />
      </div>
    </template>
    <p
      v-if="vide"
      class="rien"
    >
      <slot name="vide" />
    </p>
    <template
      v-for="(bande, i) in bandes"
      :key="bande.cle"
    >
      <div
        v-if="i > 0"
        class="separateur"
        aria-hidden="true"
        :style="{ gridRow: String(debut(i)) }"
      />
      <slot
        name="bande"
        :bande="bande"
        :index="i"
        :rangee="debut(i)"
      />
    </template>
  </GrilleTemps>
</template>

<style scoped>
.etiquette-bande { display: grid; align-content: center; justify-items: start; gap: 0.3rem; min-width: 0; padding: 0.5rem 0.75rem 0.5rem 0; font-size: 0.9375rem; border-bottom: 1px solid var(--bordure-forte); }
.etiquette-bande.par-rangee { grid-template-rows: subgrid; align-content: stretch; gap: 0; padding: 0; border-bottom: 0; }
.separateur { grid-column: 1 / -1; align-self: start; border-top: 1px solid var(--bordure-forte); margin-top: -0.25rem; pointer-events: none; }
.rien { grid-column: 1 / -1; grid-row: 1 / span 2; align-self: center; text-align: center; color: var(--texte-secondaire); margin: 0; }
</style>
