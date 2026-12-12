<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CampagneBudget from '~/components/budget/roadmap/CampagneBudget.vue'
import CampagneCapacitaire from '~/components/budget/roadmap/CampagneCapacitaire.vue'
import CampagneSimplifiee from '~/components/budget/roadmap/CampagneSimplifiee.vue'
import Carte from '~/components/socle/Carte.vue'
import { useModeEdition } from '~/composables/useModeEdition'
import type { CleVue } from '~/utils/campagne'

/**
 * Étape « 2 · Planifier » (UX-E04-F18) : la Roadmap de la campagne choisie, dans une carte par vue (Simplifiée, Budget, Capacitaire) avec son aide. La vue se choisit
 * dans l'en-tête de la page (`?vue=`). Chaque vue lit le serveur avec la campagne ; après une écriture, la page relit la synthèse (`modifie`).
 */
const props = defineProps<{ exercice: string; campagne: string | null; vue: CleVue; annuelle: boolean; portee: string; libelle: (code: string) => string; version: number }>()
const emit = defineEmits<{ ouvrir: [id: string]; modifie: [] }>()
const { t } = useI18n()
const { edition } = useModeEdition()
const aide = computed(() => {
  if (props.vue === 'budget') return t(props.annuelle ? 'budget.planifier.aide_budget_annuelle' : 'budget.planifier.aide_budget')
  if (props.vue === 'capacitaire') return t(props.annuelle ? 'budget.planifier.aide_capacitaire_annuelle' : 'budget.planifier.aide_capacitaire')
  return t(edition.value ? 'budget.planifier.aide_simplifiee_edition' : 'budget.planifier.aide_simplifiee', { portee: props.portee })
})
</script>

<template>
  <Carte
    :titre="t(`budget.campagne.vue.${vue}`)"
    data-testid="etape-planifier"
  >
    <p class="aide">
      {{ aide }}
    </p>
    <CampagneBudget
      v-if="vue === 'budget'"
      :exercice="exercice"
      :campagne="campagne"
      :libelle="libelle"
      :version="version"
      @ouvrir="(id) => emit('ouvrir', id)"
    />
    <CampagneCapacitaire
      v-else-if="vue === 'capacitaire'"
      :exercice="exercice"
      :campagne="campagne"
      :libelle="libelle"
      :version="version"
      @ouvrir="(id) => emit('ouvrir', id)"
      @modifie="emit('modifie')"
    />
    <CampagneSimplifiee
      v-else
      :exercice="exercice"
      :campagne="campagne"
      :libelle="libelle"
      :version="version"
      @ouvrir="(id) => emit('ouvrir', id)"
      @modifie="emit('modifie')"
    />
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
