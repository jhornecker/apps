<script setup lang="ts">
import type { CouleurStatut } from '~/utils/statuts'

/** Tuile d'indicateur du Flash : libellé, grande valeur colorée par un statut, précision. */
defineProps<{ libelle: string; valeur: string; precision?: string; couleur?: CouleurStatut }>()
</script>

<template>
  <div class="tuile">
    <p class="libelle">
      {{ libelle }}
    </p>
    <p
      class="valeur"
      :class="couleur ? `c-${couleur}` : undefined"
    >
      {{ valeur }}
    </p>
    <p
      v-if="precision"
      class="precision"
    >
      {{ precision }}
    </p>
  </div>
</template>

<style scoped>
.tuile { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); padding: 1rem 1.25rem; }
p { margin: 0; }
.libelle { color: var(--texte-secondaire); }
.valeur { font-size: 2rem; font-weight: 700; line-height: 1.3; }
.precision { color: var(--texte-secondaire); font-size: 0.875rem; }
.c-conforme { color: color-mix(in srgb, var(--statut-conforme) 75%, var(--texte)); }
.c-attente { color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
.c-ecart { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.c-derogation { color: color-mix(in srgb, var(--statut-derogation) 75%, var(--texte)); }
</style>
