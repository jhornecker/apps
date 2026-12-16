<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import InterrupteurChoix, { type OptionChoix } from '~/components/socle/InterrupteurChoix.vue'
import { VUES_ROADMAP, type LectureRoadmapApi, type VueRoadmapEcran } from '~/utils/roadmap'

/**
 * En-tête de la Roadmap (UX-E12-L2) : titre (avec l'exercice sous Budget), pastille « Lecture seule », les quatre vues, puis la barre d'outils :
 * exercice (Budget) ou fenêtre de deux ans (sans), « Afficher les non retenues » (Budget), export pptx de la vision simple, lien vers la campagne
 * (Budget). Aucun geste d'écriture : l'export ne fait que lire et rendre un fichier.
 */
const props = defineProps<{ lecture: LectureRoadmapApi; vue: VueRoadmapEcran; occupe: boolean }>()
const emit = defineEmits<{ 'update:vue': [vue: VueRoadmapEcran]; exercice: [id: string]; annee: [annee: number]; nonRetenues: [afficher: boolean]; exporter: [] }>()
const { t } = useI18n()
const options = computed<OptionChoix[]>(() => VUES_ROADMAP.map((cle) => ({ cle, libelle: t(`roadmap.vue.${cle}`) })))
const budget = computed(() => props.lecture.budget)
const titre = computed(() => (budget.value === null ? t('roadmap.titre') : t('roadmap.titre_exercice', { annee: budget.value.annee })))
const surSelect = (e: Event, repondre: (v: string) => void): void => repondre((e.target as HTMLSelectElement).value)
</script>

<template>
  <section class="entete">
    <header>
      <h2>{{ titre }}</h2>
      <span class="lecture">{{ t('roadmap.lecture_seule') }}</span>
      <InterrupteurChoix
        class="vues"
        :model-value="vue"
        :options="options"
        :etiquette="t('roadmap.vue.etiquette')"
        @update:model-value="(v) => emit('update:vue', v as VueRoadmapEcran)"
      />
    </header>
    <div class="outils">
      <label
        v-if="budget"
        class="champ"
      >
        <span>{{ t('roadmap.exercice') }}</span>
        <select
          class="selecteur"
          :value="budget.exercice"
          @change="surSelect($event, (v) => emit('exercice', v))"
        >
          <option
            v-for="e in budget.exercices"
            :key="e.id"
            :value="e.id"
          >{{ e.annee }}</option>
        </select>
      </label>
      <label
        v-else
        class="champ"
      >
        <span>{{ t('roadmap.annee') }}</span>
        <select
          class="selecteur"
          :value="lecture.fenetre.annee"
          @change="surSelect($event, (v) => emit('annee', Number(v)))"
        >
          <option
            v-for="a in lecture.fenetre.annees"
            :key="a"
            :value="a"
          >{{ t('roadmap.annee_valeur', { debut: a, fin: a + 1 }) }}</option>
        </select>
      </label>
      <label
        v-if="budget"
        class="case"
      >
        <input
          type="checkbox"
          :checked="budget.nonRetenues"
          @change="emit('nonRetenues', ($event.target as HTMLInputElement).checked)"
        >
        {{ t('roadmap.non_retenues') }}
        <span
          v-if="!budget.nonRetenues && budget.nonRetenuesMasquees > 0"
          class="discret"
          :title="t('roadmap.non_retenues_aide')"
        >({{ t('roadmap.non_retenues_masquees', { n: budget.nonRetenuesMasquees }, budget.nonRetenuesMasquees) }})</span>
      </label>
      <button
        type="button"
        class="bouton-export"
        :disabled="occupe"
        :title="t('roadmap.exporter_simple')"
        :aria-label="t('roadmap.exporter_simple')"
        data-testid="exporter-roadmap"
        @click="emit('exporter')"
      >
        <IconeExport />
        {{ occupe ? t('roadmap.export_en_cours') : t('export.slide_precis', { precision: t('roadmap.vision_simple_court') }) }}
      </button>
      <slot name="exports" />
      <NuxtLink
        v-if="budget"
        class="lien droite"
        :to="`/budget?exercice=${encodeURIComponent(budget.exercice)}&etape=arbitrage`"
      >{{ t('roadmap.modifier_campagne') }}</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.entete { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); min-width: 0; }
header { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; padding: 0.75rem 1.1rem; border-bottom: 1px solid var(--bordure); }
h2 { margin: 0; font-size: 1.1rem; }
.lecture { font-size: 0.8rem; color: var(--texte-secondaire); border: 1px solid var(--bordure); border-radius: 999px; padding: 0.15rem 0.6rem; }
.vues { margin-left: auto; max-width: 100%; flex-wrap: wrap; }
.outils { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1.25rem; padding: 0.75rem 1.1rem; }
.champ { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.875rem; }
.case { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.875rem; }
.discret { color: var(--texte-secondaire); font-size: 0.84rem; }
.lien { font: inherit; background: none; border: 0; padding: 0; cursor: pointer; color: var(--couleur-accent); text-decoration: none; }
.lien:disabled { cursor: progress; opacity: 0.7; }
.lien:hover { text-decoration: underline; }
.droite { margin-left: auto; font-size: 0.875rem; }
</style>
