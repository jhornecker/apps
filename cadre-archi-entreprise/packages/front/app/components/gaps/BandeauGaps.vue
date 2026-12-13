<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MatriceGapsApi, PorteeGaps } from '~/utils/matrice-gaps'

/**
 * Bandeau de la carte (même disposition que celui des adhérences) : les alertes calculées par le serveur à gauche, « Filtres » à droite.
 * L'alerte « sans initiative » est un bouton : elle ne montre que ces gaps (le serveur les filtre) ; un second clic les remontre tous.
 */
const props = defineProps<{ alertes: MatriceGapsApi['alertes']; portee: PorteeGaps; nbFiltres: number; filtresOuverts: boolean; idFiltres: string }>()
const emit = defineEmits<{ 'update:portee': [PorteeGaps]; 'update:filtresOuverts': [boolean] }>()
const { t } = useI18n()
const seulement = (): boolean => props.portee === 'non_traites'
</script>

<template>
  <div
    class="bandeau"
    role="group"
    :aria-label="t('matrice.alertes')"
  >
    <button
      type="button"
      class="alerte"
      :class="{ actif: seulement() }"
      :aria-pressed="seulement()"
      :disabled="alertes.gapsSansInitiative.length === 0 && !seulement()"
      :title="seulement() ? t('matrice.sans_initiative_retour') : t('matrice.sans_initiative_aller')"
      data-test="alerte-sans-initiative"
      @click="emit('update:portee', seulement() ? 'tous' : 'non_traites')"
    >
      <Pill
        :libelle="t('matrice.sans_initiative', { n: alertes.gapsSansInitiative.length }, alertes.gapsSansInitiative.length)"
        :couleur="alertes.gapsSansInitiative.length > 0 ? 'ecart' : 'conforme'"
      />
    </button>
    <Pill
      :libelle="t('matrice.initiatives_sans_gap', { n: alertes.initiativesSansGap.length }, alertes.initiativesSansGap.length)"
      :couleur="alertes.initiativesSansGap.length > 0 ? 'attente' : 'conforme'"
    />
    <Pill
      :libelle="t('matrice.surcharges', { n: alertes.gapsSurcharges.length }, alertes.gapsSurcharges.length)"
      :couleur="alertes.gapsSurcharges.length > 0 ? 'attente' : 'conforme'"
    />
    <span class="espace" />
    <button
      type="button"
      class="bouton"
      :aria-expanded="filtresOuverts"
      :aria-controls="idFiltres"
      @click="emit('update:filtresOuverts', !filtresOuverts)"
    >
      {{ t('matrice.filtres') }}<span
        v-if="nbFiltres > 0"
        class="compteur"
      >{{ nbFiltres }}</span>
    </button>
  </div>
</template>

<style scoped>
.bandeau { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; margin-bottom: 0.9rem; }
.espace { flex: 1; }
.alerte { display: inline-flex; align-items: center; min-height: 1.75rem; padding: 0 0.15rem; border: 2px solid transparent; background: none; cursor: pointer; font: inherit; border-radius: 999px; }
.alerte:disabled { cursor: default; }
.alerte:not(:disabled):hover { filter: brightness(0.95); }
.alerte.actif { border-color: var(--couleur-accent); }
.compteur { margin-left: 0.4rem; min-width: 1.3rem; padding: 0 0.4rem; border-radius: 999px; font-size: 0.75rem; font-weight: 700; color: var(--couleur-sur-accent); background: var(--couleur-accent); }
</style>
