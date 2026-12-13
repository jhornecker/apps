<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import OngletPlanning from '~/components/fiches/OngletPlanning.vue'

/** Onglet « Planning et budget » d'une initiative. Coquille qui reprend l'existant (planning, puis budget) ; à refondre par le fil Planning et budget. */
defineProps<{ id: string; budget: boolean; exerciceId?: string | undefined }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="regroupe">
    <section aria-labelledby="g-planning">
      <h2 id="g-planning">
        {{ t('fiche.groupe.planning') }}
      </h2>
      <OngletPlanning
        :id="id"
        @change="emit('change')"
      />
    </section>
    <section
      v-if="budget"
      aria-labelledby="g-budget"
    >
      <h2 id="g-budget">
        {{ t('fiche.groupe.budget') }}
      </h2>
      <OngletBudget
        :id="id"
        :exercice-id="exerciceId"
        @change="emit('change')"
      />
    </section>
  </div>
</template>

<style scoped>
.regroupe { display: grid; gap: 1.75rem; }
h2 { margin: 0 0 0.75rem; font-size: 1.05rem; }
</style>
