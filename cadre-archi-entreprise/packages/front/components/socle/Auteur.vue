<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { initiales } from '~/utils/personnes'

/** Une personne se montre par son avatar (initiales) à côté de son nom : un seul composant pour les tableaux et les listes. */
defineProps<{ nom: string }>()
const { t } = useI18n()
</script>

<template>
  <span class="auteur">
    <span
      class="avatar"
      role="img"
      :aria-label="t('socle.avatar', { auteur: nom })"
    >{{ initiales(nom) }}</span>
    <span class="nom">{{ nom }}</span>
  </span>
</template>

<style scoped>
.auteur { display: inline-flex; align-items: center; gap: 0.4rem; white-space: nowrap; }
.avatar {
  display: inline-grid; place-items: center; flex: none; width: 1.6rem; height: 1.6rem; border-radius: 50%;
  background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); color: var(--couleur-accent); font-size: 0.7rem; font-weight: 700;
}
</style>
