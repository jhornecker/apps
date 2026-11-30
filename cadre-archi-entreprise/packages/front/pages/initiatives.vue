<script setup lang="ts">
import { ref } from 'vue'
import InterrupteurNiveau, { type NiveauAffichage } from '~/components/socle/InterrupteurNiveau.vue'
import ListeLots from '~/components/socle/ListeLots.vue'

// Liste de la rubrique « initiatives » : tout est dans la configuration (utils/listes.ts) ; l'interrupteur bascule vers les lots.
const niveau = ref<NiveauAffichage>('initiatives')
</script>

<template>
  <div class="page">
    <InterrupteurNiveau v-model="niveau" />
    <ListeObjets
      v-if="niveau === 'initiatives'"
      rubrique="initiatives"
    />
    <ListeLots v-else />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
</style>
