<script setup lang="ts">
import SelecteurExercice from '~/components/budget/SelecteurExercice.vue'
import SelecteurCampagne from '~/components/budget/campagne/SelecteurCampagne.vue'
import type { ResumeExerciceApi } from '~/utils/budget'
import type { SynthesePeriodeApi } from '~/utils/exercice-campagnes'

/**
 * Sélecteurs de la page Arbitrage (UX-E04-F17) : l'exercice (dès qu'il y en a plusieurs, comme la page Budget) puis la campagne de cet exercice.
 * Les choix sont annoncés ; la page recharge les campagnes et met l'URL à jour.
 */
defineProps<{
  exercices: readonly ResumeExerciceApi[]
  exercice: string
  campagnes: readonly SynthesePeriodeApi[]
  campagne: string | null
  libelle: (code: string) => string
}>()
defineEmits<{ 'update:exercice': [id: string]; 'update:campagne': [id: string] }>()
</script>

<template>
  <div
    v-if="exercices.length > 1 || (campagnes.length > 1 && campagne !== null)"
    class="selecteurs"
  >
    <SelecteurExercice
      v-if="exercices.length > 1"
      :exercices="exercices"
      :model-value="exercice"
      @update:model-value="(id) => $emit('update:exercice', id)"
    />
    <SelecteurCampagne
      v-if="campagnes.length > 1 && campagne !== null"
      :campagnes="campagnes"
      :model-value="campagne"
      :libelle="libelle"
      @update:model-value="(id) => $emit('update:campagne', id)"
    />
  </div>
</template>

<style scoped>
.selecteurs { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 0.75rem 1.5rem; min-width: 0; }
</style>
