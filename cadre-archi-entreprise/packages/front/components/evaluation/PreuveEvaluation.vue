<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PreuveApi } from '~/utils/evaluation'

/** Preuve d'un élément, d'un échange ou d'un verdict (maquettes 03, 04) : la source en clair, le repère et l'extrait en infobulle. */
defineProps<{ preuve: PreuveApi | null }>()
const { t } = useI18n()
</script>

<template>
  <span
    v-if="preuve === null"
    class="aucune"
  >{{ t('evaluation.ecran.preuve.aucune') }}</span>
  <Infobulle
    v-else
    :titre="preuve.repere ? t('evaluation.ecran.preuve.repere', { source: preuve.source, repere: preuve.repere }) : preuve.source"
    :liste="preuve.extrait ? [preuve.extrait] : []"
  >
    <span class="preuve">{{ preuve.repere ?? preuve.source }}</span>
  </Infobulle>
</template>

<style scoped>
.preuve { font-size: 0.82rem; border-bottom: 1px dotted var(--texte-secondaire); white-space: nowrap; }
.aucune { color: var(--texte-secondaire); }
</style>
