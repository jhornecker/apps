<script setup lang="ts">
import DocumentsGouvernance from '~/components/mep/DocumentsGouvernance.vue'

/** Colonne de droite de l'onglet Architecture d'une initiative : documents attendus, avis de la Design Authority, conformité. Coquille minimale, à compléter par le fil Architecture. */
defineProps<{ id: string }>()
</script>

<template>
  <div class="colonne-droite">
    <DocumentsGouvernance :id="id" />
  </div>
</template>

<style scoped>
.colonne-droite { display: grid; gap: 1rem; min-width: 0; }
</style>
