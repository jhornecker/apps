<script setup lang="ts">
/** Carte : surface, titre, action en haut à droite et contenu. */
defineProps<{ titre?: string }>()
</script>

<template>
  <section class="carte">
    <header
      v-if="titre || $slots['action']"
      class="carte-entete"
    >
      <h2
        v-if="titre"
        class="carte-titre"
      >
        {{ titre }}
      </h2>
      <div
        v-if="$slots['action']"
        class="carte-action"
      >
        <slot name="action" />
      </div>
    </header>
    <slot />
  </section>
</template>

<style scoped>
.carte {
  background: var(--surface);
  border: 1px solid var(--bordure);
  border-radius: var(--rayon);
  box-shadow: var(--ombre);
  padding: 1.25rem 1.5rem;
  min-width: 0;
}
.carte-entete {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.75rem;
}
.carte-titre {
  margin: 0;
  font-size: 1.0625rem;
}
.carte-action {
  font-size: 0.9375rem;
}
</style>
