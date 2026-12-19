<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Zoom (− / 100 % / +) et « Ouvrir en grand » dans la barre d'un graphe de donnée maître (vues Structure et Ensemble). Pas d'état ici : le graphe tient
 * le rang de zoom et l'état « plein écran » (même instance, rien n'est perdu en ouvrant en grand).
 */
defineProps<{ rang: number; zooms: readonly number[]; plein: boolean }>()
const emit = defineEmits<{ pas: [-1 | 1]; plein: [] }>()
const { t } = useI18n()
</script>

<template>
  <div
    class="zooms"
    role="group"
    :aria-label="t('socle.graphe.zoom')"
  >
    <button
      type="button"
      :disabled="rang === 0"
      :aria-label="t('socle.graphe.reduire')"
      @click="emit('pas', -1)"
    >
      {{ t('socle.graphe.moins') }}
    </button>
    <span
      class="niveau"
      aria-live="polite"
    >{{ Math.round((zooms[rang] ?? 1) * 100) }} %</span>
    <button
      type="button"
      :disabled="rang === zooms.length - 1"
      :aria-label="t('socle.graphe.agrandir')"
      @click="emit('pas', 1)"
    >
      {{ t('socle.graphe.plus') }}
    </button>
    <button
      type="button"
      class="grand"
      data-testid="graphe-ouvrir-en-grand"
      @click="emit('plein')"
    >
      {{ plein ? t('donnees_maitres.structure.fermer') : t('socle.graphe.ouvrir') }}
    </button>
  </div>
</template>

<style scoped>
.zooms { display: inline-flex; align-items: center; gap: 0.25rem; }
.zooms button { font: inherit; font-size: 0.875rem; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.zooms button:disabled { opacity: 0.5; cursor: default; }
.niveau { min-width: 3rem; text-align: center; font-size: 0.875rem; }
</style>
