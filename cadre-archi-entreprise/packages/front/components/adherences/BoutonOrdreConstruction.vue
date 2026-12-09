<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** MAQUETTE SEULEMENT : bascule entre la matrice et l'ordre de construction (route pas encore servie). Chargé par `__MAQUETTE__`, textes dans `locales/fr/maquette.json`. */
defineProps<{ ouvert: boolean }>()
const emit = defineEmits<{ bascule: [] }>()
const { t } = useI18n()
</script>

<template>
  <button
    type="button"
    class="bouton"
    :data-test="ouvert ? 'retour-matrice' : 'proposer-ordre'"
    @click="emit('bascule')"
  >
    {{ ouvert ? t('maquette.ordre.retour') : t('maquette.ordre.proposer') }}
  </button>
</template>
