<script setup lang="ts">
/** Icône « i » (TECH-E02-F10) : décorative (`aria-hidden`), à la couleur du texte ; le sens est porté par le texte ou le libellé voisin. */
withDefaults(defineProps<{ taille?: number }>(), { taille: 18 })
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
  ><circle
    cx="12"
    cy="12"
    r="9"
  /><path d="M12 11v5" /><path d="M12 8h.01" /></svg>
</template>
