<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Sélecteur d'exercice fiscal (FY2027, FY2028…) : les exercices que couvre la fenêtre affichée. Le serveur calcule, ici on choisit. */
defineProps<{ exercices: readonly number[]; modelValue: number }>()
const emit = defineEmits<{ 'update:modelValue': [exercice: number] }>()
const { t } = useI18n()
</script>

<template>
  <div
    class="exercices"
    role="group"
    :aria-label="t('budget.roadmap.exercice_choix')"
  >
    <button
      v-for="e in exercices"
      :key="e"
      type="button"
      class="exercice"
      :class="{ actif: e === modelValue }"
      :aria-pressed="e === modelValue"
      @click="emit('update:modelValue', e)"
    >
      {{ t('budget.roadmap.exercice', { annee: e }) }}
    </button>
  </div>
</template>

<style scoped>
.exercices { display: flex; gap: 0.3rem; }
.exercice { font: inherit; font-size: 0.8125rem; font-weight: 600; padding: 0.2rem 0.8rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.exercice.actif { background: var(--texte); border-color: var(--texte); color: var(--surface); }
</style>
