<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SourceSaisieApi } from '~/utils/chat'
import { texteLus } from '~/utils/source'

/** Ligne « Source : … » sous le nom de l'objet : le genre de la source, pour un document son nom (donnée, affichée échappée), et ce qui a été lu (nombres du serveur, rien si 0). */
const props = defineProps<{ source: SourceSaisieApi }>()
const { t } = useI18n()
const lus = computed(() => texteLus(props.source, { t: (c, p, n) => t(c, p, n) }))
</script>

<template>
  <p class="srcnom">
    <span
      v-if="source.nom !== null"
      class="fichier"
    >{{ source.nom }}</span>
    <span>{{ t(`chat.source.ligne.${source.genre}`) }}</span>
    <span
      v-if="lus !== null"
      class="lus"
    >{{ lus }}</span>
  </p>
</template>

<style scoped>
.srcnom { margin: 0; display: flex; flex-wrap: wrap; gap: 0.3rem 0.6rem; align-items: center; font-size: 0.82rem; color: var(--texte-secondaire); }
.fichier { font-size: 0.82rem; color: var(--texte); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.15rem 0.5rem; background: var(--surface); overflow-wrap: anywhere; }
</style>
