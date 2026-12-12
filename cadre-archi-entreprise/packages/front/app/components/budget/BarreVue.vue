<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import InterrupteurChoix, { type OptionChoix } from '~/components/socle/InterrupteurChoix.vue'
import { VUES_CAMPAGNE, type CleVue } from '~/utils/campagne'

/**
 * Barre des vues de l'étape « 2 · Planifier » (F08, puis UX-E04-F17) : [Simplifiée | Capacitaire | Budget]. La Grille n'y figure plus : on y vient par l'étape
 * « 1 · Arbitrer » (`EtapesCampagne`), et la Roadmap ne s'ouvre que par « 2 · Planifier » (Q4). Une vue non livrée reste affichée, désactivée ; « Capacitaire »
 * n'est proposée qu'avec l'extension Capacité. La barre annonce le choix (`choisir`), la page change `?vue=`.
 */
const props = defineProps<{ vue: CleVue; avecCapacite: boolean }>()
const emit = defineEmits<{ choisir: [vue: CleVue] }>()
const { t } = useI18n()
const options = computed<OptionChoix[]>(() => VUES_CAMPAGNE.filter((v) => v.groupe === 'roadmap' && (v.capacite !== true || props.avecCapacite))
  .map((v) => ({ cle: v.cle, libelle: t(`budget.campagne.vue.${v.cle}`), desactive: !v.livree, raison: t('budget.campagne.a_venir') })))
</script>

<template>
  <div
    class="barre-vue"
    data-testid="barre-vue"
  >
    <InterrupteurChoix
      :model-value="vue"
      :options="options"
      :etiquette="t('budget.campagne.vue.sous_etiquette')"
      @update:model-value="(cle) => emit('choisir', cle as CleVue)"
    />
  </div>
</template>

<style scoped>
.barre-vue { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
</style>
