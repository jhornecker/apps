<script setup lang="ts">
/** Bouton d'action des onglets de la fiche d'arbitrage (Enregistrer l'annotation, Acter la réduction). Les attributs (`disabled`, `data-testid`, `@click`) passent à la balise `button`. */
</script>

<template>
  <button
    type="button"
    class="bouton"
  >
    <slot />
  </button>
</template>

<style scoped>
.bouton { justify-self: start; font: inherit; padding: 0.4rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.bouton:disabled { opacity: 0.5; cursor: default; }
</style>
