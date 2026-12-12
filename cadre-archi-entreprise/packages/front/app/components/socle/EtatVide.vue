<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** État vide soigné : titre et texte par défaut traduits, action facultative. */
defineProps<{ titre?: string; texte?: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="etat-vide">
    <p class="etat-titre">
      {{ titre ?? t('socle.vide_titre') }}
    </p>
    <p class="etat-texte">
      {{ texte ?? t('socle.vide_texte') }}
    </p>
    <div
      v-if="$slots['action']"
      class="etat-action"
    >
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.etat-vide {
  text-align: center;
  padding: 2.5rem 1rem;
  color: var(--texte-secondaire);
}
.etat-titre {
  margin: 0 0 0.25rem;
  font-weight: 600;
  color: var(--texte);
}
.etat-texte {
  margin: 0;
}
.etat-action {
  margin-top: 1rem;
}
</style>
