<script setup lang="ts">
import { computed } from 'vue'
import OngletAdequation from '~/components/notation/OngletAdequation.vue'
import { ongletDeUrl } from '~/utils/fiches/onglets'

/** Onglets d'adéquation d'une application (UX-E19) : l'onglet ouvert vient de l'URL, comme pour la page de la fiche. */
defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const route = useRoute()
const volet = computed(() => (ongletDeUrl(route.query['onglet']) === 'adequation-technique' ? 'technique' : 'fonctionnelle'))
</script>

<template>
  <OngletAdequation
    :id="id"
    :key="volet"
    :volet="volet"
    @change="emit('change')"
  />
</template>
