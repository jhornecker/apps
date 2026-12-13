<script setup lang="ts">
import AvisDesignAuthority from '~/components/fiches/AvisDesignAuthority.vue'
import ConformiteInitiative from '~/components/fiches/ConformiteInitiative.vue'
import GenererDossier from '~/components/fiches/GenererDossier.vue'
import DocumentsGouvernance from '~/components/mep/DocumentsGouvernance.vue'

/** Colonne de droite de l'onglet Architecture d'une initiative : documents attendus, avis de la Design Authority, conformité. */
defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { aRole } = useSession()
</script>

<template>
  <div class="colonne-droite">
    <DocumentsGouvernance :id="id" />
    <AvisDesignAuthority
      :id="id"
      @change="emit('change')"
    />
    <ConformiteInitiative :id="id" />
    <GenererDossier
      v-if="id.startsWith('INI-') && aRole('architecte')"
      :id="id"
      @change="emit('change')"
    />
  </div>
</template>

<style scoped>
.colonne-droite { display: grid; gap: 1rem; min-width: 0; }
</style>
