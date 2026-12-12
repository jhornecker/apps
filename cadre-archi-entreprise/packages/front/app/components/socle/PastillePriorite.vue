<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PrioriteApi } from '~/utils/priorisation'

/** Pastille de priorité (P1, P2, P3) : couleurs par variables de thème (`--priorite-N`), libellé de vue-i18n. */
defineProps<{ priorite: PrioriteApi }>()
const { t } = useI18n()
</script>

<template>
  <span
    class="priorite"
    :class="`priorite--${priorite}`"
    :title="t(`priorisation.priorite.${priorite}`)"
    :aria-label="t(`priorisation.priorite.${priorite}`)"
    role="img"
  >{{ t(`priorisation.court.${priorite}`) }}</span>
</template>

<style scoped>
.priorite {
  display: inline-block; flex: none; padding: 0 0.4rem; border-radius: var(--rayon-petit); font-size: 0.6875rem; font-weight: 700; line-height: 1.5; white-space: nowrap;
  color: var(--surface); background: var(--priorite-couleur, var(--statut-brouillon));
}
.priorite--p1 { --priorite-couleur: var(--priorite-1); }
.priorite--p2 { --priorite-couleur: var(--priorite-2); }
.priorite--p3 { --priorite-couleur: var(--priorite-3); }
</style>
