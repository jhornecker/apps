<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AppuiSaisieApi } from '~/utils/chat'
import { aReponseNonValidee, reperesDe } from '~/utils/source'

/**
 * Ce qui fonde une valeur remplie depuis une source (maquette « assistant-saisie », classe `src`) : les extraits **retrouvés par le serveur**
 * (texte interpolé, donc échappé), leur repère, « réponse non validée », « remplace une valeur déjà saisie » et le motif (F07).
 */
const props = defineProps<{ appui: AppuiSaisieApi }>()
const { t, te } = useI18n()
const reperes = computed(() => {
  const l = [...reperesDe(props.appui.extraits, { t: (c, p) => t(c, p ?? {}), te })]
  if (aReponseNonValidee(props.appui)) l.push(t('chat.source.non_validee'))
  if (props.appui.remplace) l.push(t('chat.source.remplace'))
  return l
})
</script>

<template>
  <span class="appui">
    <span
      v-for="(e, i) in appui.extraits"
      :key="i"
      class="src ex"
    >{{ t('chat.source.extrait', { extrait: e.extrait }) }}</span>
    <span
      v-if="reperes.length > 0"
      class="src rep"
    >{{ reperes.join(' · ') }}</span>
    <span
      v-if="appui.motif !== null"
      class="src"
    >{{ t('chat.source.motif', { motif: appui.motif }) }}</span>
  </span>
</template>

<style scoped>
.appui { display: block; }
.src { display: block; font-size: 0.74rem; font-weight: 400; color: var(--texte-secondaire); margin-top: 0.1rem; }
.src.ex { color: var(--texte); font-style: italic; }
.src.rep { font-weight: 600; }
</style>
