<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import type { SynthesePeriodeApi } from '~/utils/exercice-campagnes'

/**
 * Sélecteur des campagnes ouvertes (UX-E04-F17), commun aux étapes : « T1 · Digital, Data », « Annuelle · projection ». La liste et l'ordre viennent du
 * serveur (`listerSynthesesCampagnes`) ; le choix est annoncé, la page change `?campagne=`.
 */
const props = defineProps<{ campagnes: readonly SynthesePeriodeApi[]; modelValue: string; libelle?: (code: string) => string }>()
const emit = defineEmits<{ 'update:modelValue': [campagne: string] }>()
const { t } = useI18n()
// Onglets courts : la portée (les portefeuilles) est dans le bandeau de la campagne courante, pas dans l'onglet.
const options = computed(() => props.campagnes.map((c) => ({
  cle: c.campagne,
  libelle: c.nature === 'annuelle'
    ? t('budget.arbitrer.selecteur.option', { periode: t(`budget.periode_campagne.${c.periode}`), portee: t('budget.arbitrer.selecteur.projection') })
    : t(`budget.periode_campagne.${c.periode}`),
})))
</script>

<template>
  <div
    class="selecteur"
    data-testid="selecteur-campagne"
  >
    <span class="etiquette">{{ t('budget.arbitrer.selecteur.libelle') }}</span>
    <InterrupteurChoix
      :model-value="modelValue"
      :options="options"
      :etiquette="t('budget.arbitrer.selecteur.etiquette')"
      @update:model-value="(c) => emit('update:modelValue', c)"
    />
  </div>
</template>

<style scoped>
.selecteur { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; min-width: 0; }
.etiquette { color: var(--texte-secondaire); font-size: 0.85rem; }
.selecteur :deep(.interrupteur) { flex-wrap: wrap; max-width: 100%; }
</style>
