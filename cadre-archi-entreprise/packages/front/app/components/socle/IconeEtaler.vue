<script setup lang="ts">
/** Icône « étaler » : flèche à deux pointes, décorative (`aria-hidden`), à la couleur du texte ; le sens est porté par le libellé du bouton. */
withDefaults(defineProps<{ taille?: number }>(), { taille: 16 })
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    :width="taille"
    :height="taille"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  ><path d="M3 12h18" /><path d="m7 8-4 4 4 4" /><path d="m17 8 4 4-4 4" /></svg>
</template>
