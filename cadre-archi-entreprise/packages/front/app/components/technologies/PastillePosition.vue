<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { COULEUR_POSITION, type PositionTechnologie } from '~/utils/technologies'

/** Position d'une version (Invest, Strategic, Tolerate, Decommission) ; non positionnée : pastille en pointillé. */
defineProps<{ position: PositionTechnologie | null }>()
const { t } = useI18n()
</script>

<template>
  <Pill
    v-if="position !== null"
    :couleur="COULEUR_POSITION[position]"
    :libelle="t(`technologie.position.${position}`)"
  />
  <span
    v-else
    class="non"
  >{{ t('technologie.position.aucune') }}</span>
</template>

<style scoped>
.non { display: inline-block; padding: 0.05rem 0.55rem; font-size: 0.78rem; white-space: nowrap; color: var(--texte-secondaire); border: 1px dashed var(--bordure-controle); border-radius: 99px; }
</style>
