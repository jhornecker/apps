<script setup lang="ts">
import { computed } from 'vue'
import { estId, lienFiche } from '~/utils/ids'

/**
 * Tout ID cité est un lien vers sa fiche. Un texte qui n'est pas un ID reste du texte (jamais un lien mort).
 * `titre` : le libellé de l'objet, quand l'écran le connaît (on n'affiche pas un ID seul s'il a un libellé) ; il passe sur
 * deux lignes au plus, et l'infobulle le donne en entier.
 */
const props = defineProps<{ id: string; titre?: string | undefined; enLigne?: boolean }>()
const valide = computed(() => estId(props.id))
</script>

<template>
  <span
    v-if="titre"
    class="ref"
    :class="{ 'en-ligne': enLigne }"
    :title="`${id} · ${titre}`"
  >
    <NuxtLink
      v-if="valide"
      :to="lienFiche(id)"
      class="id-link"
    >{{ id }}</NuxtLink>
    <span
      v-else
      class="id-texte"
    >{{ id }}</span>
    <span class="id-libelle">{{ titre }}</span>
  </span>
  <NuxtLink
    v-else-if="valide"
    :to="lienFiche(id)"
    class="id-link"
  >{{ id }}</NuxtLink>
  <span
    v-else
    class="id-texte"
  >{{ id }}</span>
</template>

<style scoped>
.ref.en-ligne { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0.1rem 0.5rem; max-width: none; }
.ref.en-ligne .id-libelle { display: inline; font-size: inherit; line-clamp: unset; }
.ref { display: inline-grid; gap: 0.2rem; justify-items: start; max-width: 11rem; }
.id-libelle {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  white-space: normal;
  font-size: 0.8125rem;
  line-height: 1.25;
  font-weight: 400;
  color: var(--texte);
}
.id-link,
.id-texte {
  font-family: var(--police-mono);
  font-size: 0.875em;
  display: inline-flex;
  align-items: center;
  min-height: 1.5rem;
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
