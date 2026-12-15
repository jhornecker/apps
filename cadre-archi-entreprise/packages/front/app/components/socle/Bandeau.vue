<script setup lang="ts">
import type { CouleurStatut } from '~/utils/statuts'

/** Bandeau teinté : une surface bordée de la couleur du statut (ambre = à rendre, violet = proposé, rouge = alerte, vert = conforme). Le contenu vient du slot. */
withDefaults(defineProps<{ ton?: CouleurStatut; fige?: boolean }>(), { ton: 'attente', fige: false })
</script>

<template>
  <section
    class="bandeau"
    :class="[`bandeau--${ton}`, { 'bandeau--fige': fige }]"
  >
    <slot />
  </section>
</template>

<style scoped>
.bandeau { --bandeau-couleur: var(--statut-attente); padding: 0.9rem 1.1rem; border: 1px solid var(--bandeau-couleur); border-radius: var(--rayon); background: color-mix(in srgb, var(--bandeau-couleur) 9%, var(--surface)); }
.bandeau--conforme { --bandeau-couleur: var(--statut-conforme); }
.bandeau--ecart { --bandeau-couleur: var(--statut-ecart); }
.bandeau--nuance { --bandeau-couleur: var(--statut-nuance); }
.bandeau--brouillon { --bandeau-couleur: var(--statut-brouillon); }
.bandeau--accent { --bandeau-couleur: var(--couleur-accent); }
.bandeau--fige { border-color: var(--bordure); background: var(--surface); }
</style>
