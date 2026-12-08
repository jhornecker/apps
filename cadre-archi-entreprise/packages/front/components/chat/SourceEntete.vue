<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { SourceSaisieApi } from '~/utils/chat'

/** Ligne « Source : … » sous le nom de l'objet : le genre de la source et, pour un document, son nom (donnée, affichée échappée). */
defineProps<{ source: SourceSaisieApi }>()
const { t } = useI18n()
</script>

<template>
  <p class="srcnom">
    <span
      v-if="source.nom !== null"
      class="fichier"
    >{{ source.nom }}</span>
    <span>{{ t(`chat.source.ligne.${source.genre}`) }}</span>
  </p>
</template>

<style scoped>
.srcnom { margin: 0; display: flex; flex-wrap: wrap; gap: 0.3rem 0.6rem; align-items: center; font-size: 0.82rem; color: var(--texte-secondaire); }
.fichier { font-size: 0.82rem; color: var(--texte); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.15rem 0.5rem; background: var(--surface); overflow-wrap: anywhere; }
</style>
