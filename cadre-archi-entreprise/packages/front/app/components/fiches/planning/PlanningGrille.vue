<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import GrilleTemps from '~/components/roadmap/GrilleTemps.vue'
import { lirePlanning } from '~/composables/planning/contexte'
import PlanningBlocs from './PlanningBlocs.vue'
import PlanningEtiquettes from './PlanningEtiquettes.vue'

/** Graphique du planning : la grille des trimestres, ses étiquettes, les traits de liaison et les blocs. */
const { annee, fenetre, nbRangees, liens, grille, compact } = lirePlanning()
const grilleLocale = ref<InstanceType<typeof GrilleTemps> | null>(null)
watchEffect(() => { grille.value = grilleLocale.value })
</script>

<template>
  <div class="defile">
    <GrilleTemps
      ref="grilleLocale"
      :annee="annee"
      :trimestres="fenetre"
      :lignes="nbRangees"
      etiquettes
      :sans-mois="compact !== undefined"
    >
      <template #etiquettes>
        <PlanningEtiquettes />
      </template>
      <svg
        v-if="liens.length > 0"
        class="liens"
        :viewBox="`0 0 800 ${String(nbRangees * 100)}`"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          v-for="x in liens"
          :key="x.cle"
          :d="x.d"
          :class="x.classe"
        />
      </svg>
      <PlanningBlocs />
    </GrilleTemps>
  </div>
</template>

<style scoped>
.defile { overflow-x: auto; }
/* Colonne d'étiquettes plus large que celle des timelines : un titre de lot y reste lisible. */
.defile :deep(.grille) { --etiquettes: 17rem; }
.liens { position: absolute; inset: 0.25rem 0; width: 100%; height: calc(100% - 0.5rem); z-index: 0; pointer-events: none; }
.liens path { fill: none; stroke: var(--texte-secondaire); stroke-width: 2; vector-effect: non-scaling-stroke; }
.liens path.tenue { stroke: var(--statut-conforme); stroke-dasharray: 6 4; }
.liens path.rouge { stroke: var(--statut-ecart); }
.liens path.orange { stroke: var(--statut-attente); }
</style>
