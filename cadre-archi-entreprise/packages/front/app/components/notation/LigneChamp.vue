<script setup lang="ts">
/** Ligne d'un bloc de l'onglet Notation (maquette 06) : libellé et aide à gauche, saisie à droite ; une colonne en largeur étroite. */
defineProps<{ libelle: string; aide?: string; pour?: string }>()
</script>

<template>
  <div class="champ">
    <component
      :is="pour ? 'label' : 'span'"
      class="lib"
      :for="pour"
    >
      {{ libelle }}<span
        v-if="aide"
        class="aide"
      >{{ aide }}</span>
    </component>
    <div class="saisie">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.champ { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: 0.4rem 1.2rem; align-items: start; padding: 0.9rem 0; border-top: 1px solid var(--bordure); }
.champ:first-of-type { border-top: 0; }
.lib { font-weight: 600; }
.lib::first-letter { text-transform: uppercase; }
.aide { display: block; margin-top: 0.15rem; font-weight: 400; font-size: 0.8rem; color: var(--texte-secondaire); }
.saisie { min-width: 0; display: grid; gap: 0.45rem; }
@media (max-width: 56.25rem) { .saisie { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 47.5rem) { .champ { grid-template-columns: 1fr; } }
</style>
