<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { VUES_ROADMAP, type LectureRoadmapApi, type VueRoadmapEcran } from '~/utils/roadmap'

/**
 * En-tête de la Roadmap (UX-E12-L2) : titre (avec l'exercice sous Budget), pastille « Lecture seule », les quatre vues, puis la barre d'outils :
 * exercice (Budget) ou fenêtre de deux ans (sans), « Afficher les non retenues » (Budget), export pptx de la vision simple, lien vers la campagne
 * (Budget). Aucun geste d'écriture : l'export ne fait que lire et rendre un fichier.
 */
const props = defineProps<{ lecture: LectureRoadmapApi; vue: VueRoadmapEcran; occupe: boolean }>()
const emit = defineEmits<{ 'update:vue': [vue: VueRoadmapEcran]; exercice: [id: string]; annee: [annee: number]; nonRetenues: [afficher: boolean]; exporter: [] }>()
const { t } = useI18n()
/** Liste « Autres vues ▾ » (E26) : chaque vue est une question ; Simple (« Quand livre-t-on ? ») s'ouvre par défaut. */
const options = computed(() => VUES_ROADMAP.map((cle) => ({ cle, libelle: t(`roadmap.vue.question_${cle}`), aide: t(`roadmap.vue.aide_${cle}`) })))
const ouvert = ref(false)
const racine = ref<HTMLElement | null>(null)
const choisir = (cle: VueRoadmapEcran): void => { ouvert.value = false; if (cle !== props.vue) emit('update:vue', cle) }
const dehors = (e: MouseEvent): void => { if (racine.value && !racine.value.contains(e.target as Node)) ouvert.value = false }
onMounted(() => document.addEventListener('click', dehors))
onBeforeUnmount(() => document.removeEventListener('click', dehors))
const budget = computed(() => props.lecture.budget)
const titre = computed(() => t(`roadmap.vue.question_${props.vue}`))
const sousTitre = computed(() => (budget.value === null ? t('roadmap.titre') : t('roadmap.titre_exercice', { annee: budget.value.annee })) + ' · ' + t('roadmap.par_portefeuille'))
const surSelect = (e: Event, repondre: (v: string) => void): void => repondre((e.target as HTMLSelectElement).value)
</script>

<template>
  <section class="entete">
    <header>
      <h2>{{ titre }}</h2>
      <div
        ref="racine"
        class="autres-vues"
        data-testid="barre-vue"
        @keydown.esc="ouvert = false"
      >
        <button
          type="button"
          class="declencheur"
          aria-haspopup="menu"
          :aria-expanded="ouvert"
          data-testid="autres-vues"
          @click="ouvert = !ouvert"
        >
          {{ t('roadmap.vue.autres') }} {{ t('budget.campagne.vue.deplier') }}
        </button>
        <ul
          v-if="ouvert"
          class="menu"
          role="menu"
          :aria-label="t('roadmap.vue.etiquette')"
        >
          <li
            v-for="o in options"
            :key="o.cle"
            role="none"
          >
            <button
              type="button"
              role="menuitemradio"
              :aria-checked="o.cle === vue"
              :data-cle="o.cle"
              :class="{ actif: o.cle === vue }"
              @click="choisir(o.cle)"
            >
              <strong><span
                v-if="o.cle === vue"
                aria-hidden="true"
              >{{ t('budget.campagne.vue.coche_choix') }} </span>{{ o.libelle }}</strong>
              <span>{{ o.aide }}</span>
            </button>
          </li>
        </ul>
      </div>
      <p class="sous-titre">
        {{ sousTitre }}
        <span class="lecture">{{ t('roadmap.lecture_seule') }}</span>
      </p>
      <div class="exports">
        <!-- L'export pptx est celui de la vision simple : il n'est offert que sur cette vue (E1, rejeu 19/12). -->
        <button
          v-if="vue === 'simple'"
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
      </div>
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
.autres-vues { position: relative; }
.sous-titre { flex: 1 1 6rem; min-width: 0; margin: 0; font-size: 0.85rem; color: var(--texte-secondaire); }
.sous-titre .lecture { margin-left: 0.4rem; }
.exports { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-left: auto; }
.declencheur { padding: 0.25rem 0.8rem; font: inherit; font-size: 0.9rem; font-weight: 600; color: var(--couleur-accent); background: var(--surface); border: 2px solid var(--couleur-accent); border-radius: var(--rayon-petit); cursor: pointer; white-space: nowrap; }
.declencheur:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu { position: absolute; z-index: 20; top: calc(100% + 0.3rem); left: 0; width: min(20rem, 86vw); margin: 0; padding: 0; list-style: none; background: var(--surface); border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); box-shadow: var(--ombre-panneau); overflow: hidden; }
.menu button { display: grid; width: 100%; padding: 0.55rem 0.9rem; font: inherit; text-align: left; color: var(--texte); background: none; border: 0; cursor: pointer; }
.menu li + li button { border-top: 1px solid var(--bordure); }
.menu button:hover, .menu button.actif { background: var(--surface-douce); }
.menu strong { font-size: 0.9rem; }
.menu span { font-size: 0.8rem; color: var(--texte-secondaire); }
.outils { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1.25rem; padding: 0.75rem 1.1rem; }
.champ { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.875rem; }
.case { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.875rem; }
.discret { color: var(--texte-secondaire); font-size: 0.84rem; }
.lien { font: inherit; background: none; border: 0; padding: 0; cursor: pointer; color: var(--couleur-accent); text-decoration: none; }
.lien:disabled { cursor: progress; opacity: 0.7; }
.lien:hover { text-decoration: underline; }
.droite { margin-left: auto; font-size: 0.875rem; }
</style>
