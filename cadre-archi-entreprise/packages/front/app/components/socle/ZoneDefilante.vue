<script setup lang="ts">
/**
 * Zone qui défile à l'horizontale quand son contenu est plus large qu'elle (tableau natif, schéma, frise), au lieu de déborder de la page.
 * Un fondu sur les bords signale qu'il y a une suite ; au clavier, la zone prend le focus et se parcourt aux flèches (WCAG 2.1.1).
 */
defineProps<{ libelle: string }>()
</script>

<template>
  <div
    class="zone-defilante"
    role="region"
    tabindex="0"
    :aria-label="libelle"
  >
    <slot />
  </div>
</template>

<style scoped>
.zone-defilante {
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  background:
    linear-gradient(to right, var(--surface) 30%, transparent) left center / 2rem 100% no-repeat local,
    linear-gradient(to left, var(--surface) 30%, transparent) right center / 2rem 100% no-repeat local,
    linear-gradient(to right, color-mix(in srgb, var(--texte) 22%, transparent), transparent) left center / 0.6rem 100% no-repeat scroll,
    linear-gradient(to left, color-mix(in srgb, var(--texte) 22%, transparent), transparent) right center / 0.6rem 100% no-repeat scroll;
}
.zone-defilante:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
