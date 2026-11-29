<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import MatriceTime from '~/components/applications/MatriceTime.vue'

/** Écran Applications (maquette 10) : matrice TIME 2x2 à gauche, liste à droite (configuration `utils/listes.ts`). */
const { t } = useI18n()
</script>

<template>
  <div class="applications">
    <MatriceTime />
    <div class="liste">
      <ListeObjets rubrique="applications" />
      <p class="note-adr">
        {{ t('matrice_time.note_adr') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.applications { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; align-items: start; }
.liste { min-width: 0; }
.note-adr { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.875rem; }
@media (min-width: 72rem) { .applications { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); } }
</style>
