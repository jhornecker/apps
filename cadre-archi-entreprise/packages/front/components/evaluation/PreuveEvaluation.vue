<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSourcesAssistant } from '~/composables/useSourcesAssistant'
import type { PreuveApi } from '~/utils/evaluation'
import type { SourcePropositionApi } from '~/utils/notation'

/**
 * Preuve d'un élément, d'un échange ou d'un verdict (maquettes 03, 04) : la source en clair, le repère et l'extrait en infobulle. Une
 * preuve de l'assistant a le descripteur de sa source (`source`, audit M5a) : son libellé (« Transcription · 03/12/2026 »), jamais le
 * nom du bloc.
 */
const props = defineProps<{ preuve: PreuveApi | null; source?: SourcePropositionApi | null }>()
const { t } = useI18n()
const { long } = useSourcesAssistant()
const nom = computed(() => (props.source ? long(props.source) : props.preuve?.source ?? ''))
</script>

<template>
  <span
    v-if="preuve === null"
    class="aucune"
  >{{ t('evaluation.ecran.preuve.aucune') }}</span>
  <Infobulle
    v-else
    :titre="preuve.repere ? t('evaluation.ecran.preuve.repere', { source: nom, repere: preuve.repere }) : nom"
    :liste="preuve.extrait ? [preuve.extrait] : []"
  >
    <span class="preuve">{{ source ? nom : preuve.repere ?? nom }}</span>
  </Infobulle>
</template>

<style scoped>
.preuve { font-size: 0.82rem; border-bottom: 1px dotted var(--texte-secondaire); white-space: nowrap; }
.aucune { color: var(--texte-secondaire); }
</style>
