<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** RV5 (UX-E04-F20) : une initiative sans montant l'annonce en tête de son onglet Budget, avec le geste « Chiffrer » quand le serveur annonce le droit. */
defineProps<{ peutChiffrer: boolean }>()
const emit = defineEmits<{ chiffrer: [] }>()
const { t } = useI18n()
</script>

<template>
  <p
    class="sans-budget"
    role="status"
    data-testid="initiative-sans-budget"
  >
    <span aria-hidden="true">{{ t('budget.symbole.alerte') }}</span>
    <span><b>{{ t('budget.initiative.sans_budget.titre') }}</b> {{ t('budget.initiative.sans_budget.texte') }}</span>
    <button
      v-if="peutChiffrer"
      type="button"
      class="bouton principal petit"
      data-testid="chiffrer"
      @click="emit('chiffrer')"
    >
      {{ t('budget.initiative.sans_budget.chiffrer') }}
    </button>
  </p>
</template>

<style scoped>
.sans-budget { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; padding: 0.6rem 0.85rem; border-radius: var(--rayon); background: var(--bandeau-depasse-fond); border: 1px solid var(--grille-au-dela-trait); font-size: 0.88rem; }
</style>
