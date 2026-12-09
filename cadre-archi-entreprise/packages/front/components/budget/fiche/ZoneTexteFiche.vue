<script setup lang="ts">
/**
 * Zone de texte des onglets de la fiche d'arbitrage (annotation, motif de réduction) : pleine largeur du panneau, redimensionnable en hauteur, `v-model`.
 * Les attributs (`id`, `rows`, `maxlength`, `placeholder`, `data-testid`) passent à la balise `textarea`.
 */
defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [valeur: string] }>()
</script>

<template>
  <textarea
    class="zone"
    :value="modelValue"
    @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
  />
</template>

<style scoped>
.zone { width: 100%; box-sizing: border-box; resize: vertical; font: inherit; padding: 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
