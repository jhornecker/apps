<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** « Issue de l'idée IDE-007 » : sur la fiche d'une initiative née d'une idée (`ideeOrigine`), avec le lien vers l'idée, où restent les votes et les commentaires. */
defineProps<{ idee: string }>()
const { t } = useI18n()
</script>

<template>
  <p
    class="issue-idee"
    data-testid="issue-de-idee"
  >
    {{ t('ideation.issue_de') }}
    <IdLink :id="idee" />
    <span class="aide">{{ t('ideation.issue_de_aide') }}</span>
  </p>
</template>

<style scoped>
.issue-idee { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin: 0; padding: 0.5rem 0.9rem; font-size: 0.9rem; background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
