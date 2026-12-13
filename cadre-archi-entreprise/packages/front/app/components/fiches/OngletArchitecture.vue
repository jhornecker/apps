<script setup lang="ts">
import AvisDesignAuthority from '~/components/fiches/AvisDesignAuthority.vue'
import ConformiteInitiative from '~/components/fiches/ConformiteInitiative.vue'
import DocumentsGouvernance from '~/components/mep/DocumentsGouvernance.vue'
import type { FicheVue } from '~/utils/fiches/types'

/** Colonne de droite de l'onglet Architecture d'une initiative : documents attendus, avis de la Design Authority, conformité. */
defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: [] }>()
</script>

<template>
  <div class="colonne-droite">
    <DocumentsGouvernance :id="fiche.id" />
    <AvisDesignAuthority
      :id="fiche.id"
      @change="emit('change')"
    />
    <ConformiteInitiative :fiche="fiche" />
  </div>
</template>

<style scoped>
.colonne-droite { display: grid; gap: 1rem; min-width: 0; }
</style>
