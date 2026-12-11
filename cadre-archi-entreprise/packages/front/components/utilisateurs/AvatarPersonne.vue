<script setup lang="ts">
import { initiales } from '~/utils/personnes'

/** Pastille d'initiales d'une personne ; `moi` : sur fond d'accent, `attente` : teinte d'un compte à traiter. */
defineProps<{ nom: string; moi?: boolean; attente?: boolean }>()
</script>

<template>
  <span
    class="avatar"
    :class="{ moi, attente }"
    aria-hidden="true"
  >{{ initiales(nom) }}</span>
</template>

<style scoped>
.avatar { flex: none; display: grid; place-items: center; width: 2.25rem; height: 2.25rem; border-radius: 50%; background: var(--surface-douce); color: var(--couleur-accent); font-weight: 700; font-size: 0.8125rem; }
.avatar.moi { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.avatar.attente { background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); color: var(--texte-attente); }
</style>
