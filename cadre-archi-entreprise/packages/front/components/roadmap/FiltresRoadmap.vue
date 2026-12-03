<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import InterrupteurVue from '~/components/planification/InterrupteurVue.vue'
import { MATURITES, type MaturiteApi } from '~/utils/roadmap'
import { PRIORITES, type PrioriteApi } from '~/utils/priorisation'

/**
 * Sélecteurs de la roadmap, **les mêmes pour la roadmap et pour son brouillon** (UX-E03-F07) : bascule Planning / Capacité (extensions
 * Capacité et Budget), année, filtres origine, maturité et priorité. Rien ne s'écrit ici : le parent lit l'écran avec ces valeurs.
 */
defineProps<{
  /** Bascule Planning / Capacité offerte (extensions Capacité et Budget). */
  bascule: boolean
  modeCapacite: boolean
  annees: readonly number[]
  origines: readonly string[]
  /** Filtres masqués (mode Capacité, ancienne vue capacitaire). */
  masquerFiltres: boolean
  /** Lecture seule : les sélecteurs sont affichés mais inertes. */
  inactif?: boolean
}>()
const annee = defineModel<number | null>('annee', { required: true })
const origine = defineModel<string>('origine', { required: true })
const maturite = defineModel<MaturiteApi | ''>('maturite', { required: true })
const priorite = defineModel<PrioriteApi | ''>('priorite', { required: true })
const emit = defineEmits<{ mode: [mode: 'planning' | 'capacite'] }>()
const { t, te } = useI18n()
const MODES: readonly string[] = ['planning', 'capacite']
const libelleOrigine = (code: string): string => (te(`code.origine.${code}`) ? t(`code.origine.${code}`) : code)
</script>

<template>
  <div class="groupe">
    <InterrupteurVue
      v-if="bascule"
      :model-value="modeCapacite ? 'capacite' : 'planning'"
      :choix="MODES"
      :etiquette="t('capacite.trimestre.mode.etiquette')"
      prefixe="capacite.trimestre.mode"
      @update:model-value="(m: string) => emit('mode', m === 'capacite' ? 'capacite' : 'planning')"
    />
    <label class="champ">
      <span class="sr-only">{{ t('roadmap.annee') }}</span>
      <select
        v-model="annee"
        class="selecteur"
        :disabled="inactif === true"
      >
        <option
          v-for="a in annees"
          :key="a"
          :value="a"
        >{{ t('roadmap.annee_valeur', { debut: a, fin: a + 1 }) }}</option>
      </select>
    </label>
    <label
      v-if="!masquerFiltres"
      class="champ"
    >
      <span class="sr-only">{{ t('roadmap.filtres.origine') }}</span>
      <select
        v-model="origine"
        class="selecteur"
      >
        <option value="">{{ t('roadmap.filtres.origine_toutes') }}</option>
        <option
          v-for="o in origines"
          :key="o"
          :value="o"
        >{{ t('roadmap.filtres.origine_une', { origine: libelleOrigine(o) }) }}</option>
      </select>
    </label>
    <label
      v-if="!masquerFiltres"
      class="champ"
    >
      <span class="sr-only">{{ t('roadmap.filtres.maturite') }}</span>
      <select
        v-model="maturite"
        class="selecteur"
      >
        <option value="">{{ t('roadmap.filtres.maturite_toutes') }}</option>
        <option
          v-for="m in MATURITES"
          :key="m"
          :value="m"
        >{{ t('roadmap.filtres.maturite_une', { maturite: t(`roadmap.maturite.${m}`) }) }}</option>
      </select>
    </label>
    <label
      v-if="!masquerFiltres"
      class="champ"
    >
      <span class="sr-only">{{ t('roadmap.filtres.priorite') }}</span>
      <select
        v-model="priorite"
        class="selecteur"
      >
        <option value="">{{ t('roadmap.filtres.priorite_toutes') }}</option>
        <option
          v-for="pr in PRIORITES"
          :key="pr"
          :value="pr"
        >{{ t('roadmap.filtres.priorite_une', { priorite: t(`priorisation.court.${pr}`) }) }}</option>
      </select>
    </label>
  </div>
</template>

<style scoped>
.groupe { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
