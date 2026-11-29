<script setup lang="ts">
import { computed } from 'vue'
import { decouperIds } from '~/utils/ids'

/** Texte brut dont chaque ID cité devient un lien vers sa fiche (champs libres : critère, commentaires…). */
const props = defineProps<{ texte: string }>()
const morceaux = computed(() => decouperIds(props.texte))
</script>

<template>
  <span class="texte-ids"><template
    v-for="(m, i) in morceaux"
    :key="i"
  ><IdLink
    v-if="m.id"
    :id="m.texte"
  /><template v-else>{{ m.texte }}</template></template></span>
</template>

<style scoped>
.texte-ids { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
