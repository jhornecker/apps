<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import { useModeEdition } from '~/composables/useModeEdition'

/**
 * Barre de la campagne (maquettes 32 et 33) : le compteur « ✎ N modifications depuis le dernier snapshot », la bascule Lecture / Édition
 * et « Prendre un snapshot ». Le compteur vient du serveur ; le bouton est grisé en lecture (masque d'affichage, le serveur reste l'autorité)
 * et sur un exercice clos.
 */
const props = defineProps<{ compteur: number; modifiable: boolean; avecSnapshot: boolean }>()
const emit = defineEmits<{ prendre: [] }>()
const { t } = useI18n()
const { edition } = useModeEdition()
</script>

<template>
  <div
    class="barre"
    data-testid="barre-campagne"
  >
    <span
      class="compteur"
      data-testid="compteur-modifications"
    >{{ t('budget.barre.compteur', { n: props.compteur }, props.compteur) }}</span>
    <BasculeEdition />
    <button
      v-if="props.avecSnapshot"
      type="button"
      class="bouton principal"
      data-testid="prendre-snapshot"
      :disabled="!edition || !props.modifiable"
      :title="edition ? undefined : t('budget.snapshot.lecture')"
      @click="emit('prendre')"
    >
      {{ t('budget.barre.prendre') }}
    </button>
  </div>
</template>

<style scoped>
.barre { display: flex; align-items: center; gap: 0.9rem; flex-wrap: wrap; }
.compteur { color: var(--texte-secondaire); font-size: 0.88rem; font-weight: 600; }
</style>
