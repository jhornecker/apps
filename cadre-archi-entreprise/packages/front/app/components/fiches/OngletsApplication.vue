<script setup lang="ts">
import { computed } from 'vue'
import OngletEvaluations from '~/components/evaluation/OngletEvaluations.vue'
import OngletNotation from '~/components/notation/OngletNotation.vue'
import { ongletDeUrl } from '~/utils/fiches/onglets'

/** Onglets propres à une application (Notation, Évaluations) : l'onglet ouvert vient de l'URL, comme pour la page de la fiche. */
defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const route = useRoute()
const onglet = computed(() => ongletDeUrl(route.query['onglet']))
</script>

<template>
  <OngletNotation
    v-if="onglet === 'notation'"
    :id="id"
    @change="emit('change')"
  />
  <OngletEvaluations
    v-else
    :id="id"
  />
</template>
