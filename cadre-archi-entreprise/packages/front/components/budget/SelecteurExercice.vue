<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ResumeExerciceApi } from '~/utils/budget'

/** Sélecteur d'exercice des pages de la campagne (Budget, Arbitrage) : largeur fixe, pour que les boutons voisins ne bougent pas. */
defineProps<{ exercices: readonly ResumeExerciceApi[]; modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()
const { t } = useI18n()
</script>

<template>
  <label class="choix">
    <span class="etiquette">{{ t('budget.exercice') }}</span>
    <select
      class="selecteur"
      :value="modelValue"
      data-testid="selecteur-exercice"
      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option
        v-for="x in exercices"
        :key="x.id"
        :value="x.id"
      >{{ x.titre }}</option>
    </select>
  </label>
</template>

<style scoped>
.choix { display: inline-grid; gap: 0.3rem; font-weight: 600; }
.selecteur { width: 12rem; }
</style>
