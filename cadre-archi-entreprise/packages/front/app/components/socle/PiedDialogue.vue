<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Pied « Annuler / Valider » d'un `Dialogue` à formulaire (TECH-E02-F10) : à poser dans le slot `pied`. « Valider » soumet le formulaire du dialogue
 * (`type="submit"`) et se désactive pendant l'envoi ; « Annuler » est annoncé (`annule`), l'appelant ferme. Libellés déjà traduits par l'appelant, sauf « Annuler » par défaut.
 */
const props = defineProps<{ valider: string; annuler?: string; envoi?: boolean }>()
const emit = defineEmits<{ annule: [] }>()
const { t } = useI18n()
</script>

<template>
  <button
    type="button"
    class="bouton"
    @click="emit('annule')"
  >
    {{ props.annuler ?? t('action.annuler') }}
  </button>
  <button
    type="submit"
    class="bouton principal"
    :disabled="props.envoi === true"
  >
    {{ props.valider }}
  </button>
</template>
