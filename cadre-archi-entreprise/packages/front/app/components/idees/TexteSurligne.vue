<script setup lang="ts">
import { computed } from 'vue'
import { surligner } from '~/utils/surligner'

/** Un texte dont les mots communs (rendus par le serveur) sont surlignés. */
const props = defineProps<{ texte: string; mots: readonly string[] }>()
const segments = computed(() => surligner(props.texte, props.mots))
</script>

<template>
  <span><template
    v-for="(s, i) in segments"
    :key="i"
  ><mark
    v-if="s.surligne"
    class="commun"
  >{{ s.texte }}</mark><template v-else>{{ s.texte }}</template></template></span>
</template>

<style scoped>
.commun { background: color-mix(in srgb, var(--statut-attente) 35%, transparent); color: inherit; padding: 0 0.1em; border-radius: 3px; }
</style>
