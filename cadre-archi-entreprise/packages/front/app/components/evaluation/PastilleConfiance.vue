<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Confiance } from '~/utils/evaluation'

/** Confiance (haute, moyenne, basse) : trois barres et le mot ; la couleur suit les statuts (conforme, attente, écart). */
defineProps<{ confiance: Confiance | null }>()
const { t } = useI18n()
const PLEINES: Record<Confiance, number> = { haute: 3, moyenne: 2, basse: 1 }
</script>

<template>
  <span
    v-if="confiance"
    class="confiance"
    :class="confiance"
  >
    <span
      class="barres"
      aria-hidden="true"
    ><i
      v-for="n in 3"
      :key="n"
      :class="{ pleine: n <= PLEINES[confiance] }"
    /></span>
    {{ t(`evaluation.confiance.${confiance}`) }}
  </span>
  <span v-else>{{ t('evaluation.ecran.confiance.aucune') }}</span>
</template>

<style scoped>
.confiance { display: inline-flex; gap: 0.35rem; align-items: center; font-size: 0.82rem; white-space: nowrap; }
.barres { display: inline-flex; gap: 2px; align-items: flex-end; }
.barres i { width: 4px; height: 10px; border-radius: 1px; background: var(--bordure); }
.barres i:nth-child(1) { height: 6px; }
.barres i:nth-child(2) { height: 8px; }
.haute .pleine { background: var(--statut-conforme); }
.moyenne .pleine { background: var(--statut-attente); }
.basse .pleine { background: var(--statut-ecart); }
</style>
