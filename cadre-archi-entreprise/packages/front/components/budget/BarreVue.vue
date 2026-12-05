<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import InterrupteurChoix, { type OptionChoix } from '~/components/socle/InterrupteurChoix.vue'
import { estVueRoadmap, VUES_CAMPAGNE, type CleVue } from '~/utils/campagne'

/**
 * Barre de vue de la campagne (F08) : [Grille | Roadmap], puis, sur une vue Roadmap seulement, [Simplifiée | Capacitaire | Budget]. Les mêmes
 * segments sur toutes les vues ; ceux qui ne sont pas livrés restent affichés, désactivés (« à venir »). « Capacitaire » n'est proposée que
 * si l'extension Capacité est active. La barre n'ouvre rien : elle annonce le choix (`choisir`), la page change `?vue=`.
 */
const props = defineProps<{ vue: CleVue; avecCapacite: boolean }>()
const emit = defineEmits<{ choisir: [vue: CleVue] }>()
const { t } = useI18n()
const aVenir = computed(() => t('budget.campagne.a_venir'))
const sousVues = computed(() => VUES_CAMPAGNE.filter((v) => v.groupe === 'roadmap' && (v.capacite !== true || props.avecCapacite)))
const premiereSousVue = computed(() => sousVues.value.find((v) => v.livree)?.cle)
const principal = computed<OptionChoix[]>(() => [
  { cle: 'grille', libelle: t('budget.campagne.vue.grille'), desactive: VUES_CAMPAGNE.find((v) => v.cle === 'grille')?.livree !== true, raison: aVenir.value },
  { cle: 'roadmap', libelle: t('budget.campagne.vue.roadmap'), desactive: premiereSousVue.value === undefined, raison: aVenir.value },
])
const secondaire = computed<OptionChoix[]>(() => sousVues.value.map((v) => ({ cle: v.cle, libelle: t(`budget.campagne.vue.${v.cle}`), desactive: !v.livree, raison: aVenir.value })))
const courante = computed(() => (estVueRoadmap(props.vue) ? 'roadmap' : props.vue))
const choisirPrincipal = (cle: string): void => {
  if (cle === 'roadmap') {
    if (premiereSousVue.value !== undefined) emit('choisir', premiereSousVue.value)
  } else emit('choisir', cle as CleVue)
}
const choisirSecondaire = (cle: string): void => emit('choisir', cle as CleVue)
</script>

<template>
  <div
    class="barre-vue"
    data-testid="barre-vue"
  >
    <InterrupteurChoix
      :model-value="courante"
      :options="principal"
      :etiquette="t('budget.campagne.vue.etiquette')"
      @update:model-value="choisirPrincipal"
    />
    <InterrupteurChoix
      v-if="estVueRoadmap(vue)"
      :model-value="vue"
      :options="secondaire"
      :etiquette="t('budget.campagne.vue.sous_etiquette')"
      @update:model-value="choisirSecondaire"
    />
  </div>
</template>

<style scoped>
.barre-vue { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
</style>
