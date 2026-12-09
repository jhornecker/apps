<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import type { PorteApi } from '~/utils/validation'

/**
 * « Proposer la décision » d'une porte : issue proposée (ou à fixer par l'instance) et bouton. Chaque issue porte le geste annoncé par le
 * serveur : une porte B à franchir sans valeur déclarée (UX-E08-F02, RG-VPB-06) rend le bouton désactivé avec sa raison. Aucune règle ici.
 */
const props = defineProps<{ porte: PorteApi; occupe: boolean }>()
const emit = defineEmits<{ proposer: [porte: string, issue: string | null] }>()
const { t } = useI18n()

const issue = ref<string>('')
const geste = computed(() => (issue.value === '' ? props.porte.proposer : props.porte.issuesProposables.find((i) => i.issue === issue.value)?.geste ?? props.porte.proposer))
const proposer = (): void => {
  if (geste.value.permis) emit('proposer', props.porte.code, issue.value === '' ? null : issue.value)
}
</script>

<template>
  <form
    class="proposer"
    @submit.prevent="proposer"
  >
    <label>
      {{ t('validation.porte.issue_proposee') }}
      <select
        v-model="issue"
        :disabled="occupe"
      >
        <option value="">{{ t('validation.porte.issue_aucune') }}</option>
        <option
          v-for="i in porte.issuesProposables"
          :key="i.issue"
          :value="i.issue"
        >{{ t(`validation.porte.issue.${i.issue}`) }}</option>
      </select>
    </label>
    <BoutonGeste
      :geste="geste"
      :libelle="t('validation.porte.proposer')"
      :occupe="occupe"
      @clic="proposer"
    />
  </form>
</template>

<style scoped>
.proposer { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; margin-top: 0.75rem; }
.proposer label { display: grid; gap: 0.2rem; font-size: 0.875rem; color: var(--texte-secondaire); }
select { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
