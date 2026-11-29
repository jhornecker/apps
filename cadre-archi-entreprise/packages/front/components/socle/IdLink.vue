<script setup lang="ts">
import { computed } from 'vue'
import { estId, lienFiche } from '~/utils/ids'

/** Tout ID cité est un lien vers sa fiche. Un texte qui n'est pas un ID reste du texte (jamais un lien mort). */
const props = defineProps<{ id: string }>()
const valide = computed(() => estId(props.id))
</script>

<template>
  <NuxtLink
    v-if="valide"
    :to="lienFiche(id)"
    class="id-link"
  >{{ id }}</NuxtLink>
  <span
    v-else
    class="id-texte"
  >{{ id }}</span>
</template>

<style scoped>
.id-link,
.id-texte {
  font-family: var(--police-mono);
  font-size: 0.875em;
  padding: 0.05rem 0.4rem;
  border-radius: var(--rayon-petit);
  background: var(--surface-douce);
  color: var(--texte);
  text-decoration: none;
  white-space: nowrap;
}
.id-link:hover {
  color: var(--couleur-accent);
  text-decoration: underline;
}
</style>
