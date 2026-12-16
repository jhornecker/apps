<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { NoeudOrphelinApi } from '~/utils/capacites'

/** Sous-arbre d'une orpheline, niveau par niveau (récursif) : ce qui reste attaché à elle. */
defineProps<{ enfants: readonly NoeudOrphelinApi[] }>()
const { t } = useI18n()
</script>

<template>
  <ul class="sous-arbre">
    <li
      v-for="e in enfants"
      :key="e.id"
    >
      <span class="niveau">{{ t(`code.niveau_capacite.${e.niveau}`) }}</span>
      <IdLink
        :id="e.id"
        :titre="e.titre"
      />
      <NoeudOrphelin
        v-if="e.enfants.length > 0"
        :enfants="e.enfants"
      />
    </li>
  </ul>
</template>

<style scoped>
.sous-arbre { list-style: none; margin: 0.4rem 0 0; padding: 0 0 0 1rem; border-left: 2px solid var(--bordure); display: grid; gap: 0.3rem; font-size: 0.875rem; }
@media (max-width: 56.25rem) { .sous-arbre { grid-template-columns: minmax(0, 1fr); } }
.niveau { color: var(--texte-secondaire); margin-right: 0.5rem; font-size: 0.8125rem; }
</style>
