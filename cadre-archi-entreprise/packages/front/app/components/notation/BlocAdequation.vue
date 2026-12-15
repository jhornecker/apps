<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ChampCritere from '~/components/notation/ChampCritere.vue'
import PropositionAssistant from '~/components/notation/PropositionAssistant.vue'
import type { BrouillonAdequation } from '~/composables/useAdequationBrouillon'
import { CRITERES_ADEQUATION, propositionDe, type OngletNotationApi } from '~/utils/notation'

/** Bloc « Adéquation fonctionnelle » de l'onglet Notation : complétude, satisfaction, contournements (et la proposition de l'assistant), note proposée. */
defineProps<{ lu: OngletNotationApi; modifiable: boolean; /** Propositions de l'assistant par critère (SIMULÉES, UX-E32). */ simulee?: Readonly<Record<string, { valeur: string; source: string; extrait: string }>> | null }>()
/** Le brouillon de l'onglet (`useNotationBrouillon`), modifié sur place. */
const brouillon = defineModel<BrouillonAdequation>('brouillon', { required: true })
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
</script>

<template>
  <Carte :titre="t('adequation.fonctionnelle.metier')">
    <template #action>
      <span class="entete">
        <small>{{ t('adequation.fonctionnelle.metier_sous') }}</small>
      </span>
    </template>
    <ChampCritere
      v-for="c in CRITERES_ADEQUATION"
      :key="c"
      :model-value="brouillon.criteres[c] ?? ''"
      :critere="c"
      :trace="lu.notation.criteres[c]"
      :modifiable="modifiable"
      :noms="lu.noms"
      :propose="simulee?.[c] ?? null"
      @update:model-value="brouillon.criteres[c] = $event"
    >
      <PropositionAssistant
        :application="lu.application.id"
        :proposition="propositionDe(lu, c)"
        :geste="lu.gestes.propositions"
        @change="emit('change')"
      />
    </ChampCritere>
  </Carte>
</template>

<style scoped>
.entete { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: baseline; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
