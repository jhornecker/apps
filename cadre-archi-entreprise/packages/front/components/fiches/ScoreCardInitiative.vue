<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import MeteoGouvernance from '~/components/validation/MeteoGouvernance.vue'
import type { FicheVue } from '~/utils/fiches/types'
import { couleurMeteo, syntheseGouvernance, type SyntheseGouvernance } from '~/utils/gouvernance'
import type { ValidationApi } from '~/utils/validation'

/**
 * Score card d'une initiative, première chose vue en arrivant sur la fiche : complétude, gaps visés, applications impactées,
 * décisions en attente, étape de gouvernance avec sa météo. Tout vient de la fiche déjà chargée, sauf la gouvernance (lecture
 * dédiée, tolérante : une panne laisse la tuile à « indisponible » sans toucher au reste).
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ ouvrir: [onglet: 'qualification' | 'gouvernance' | 'decisions'] }>()
const { t } = useI18n()
const api = useApi()
const validation = ref<ValidationApi | undefined>(undefined)
const charger = async (): Promise<void> => {
  try {
    validation.value = await api.lire<ValidationApi>(`objets/${encodeURIComponent(props.fiche.id)}/validation`)
  } catch {
    validation.value = undefined
  }
}
onMounted(charger)
watch(() => props.fiche.id, () => { validation.value = undefined; void charger() })

const lignes = (cle: string) => props.fiche.sections.find((s) => s.cle === cle)?.lignes ?? []
const completude = computed(() => Number(props.fiche.brut['completude'] ?? 0))
const gaps = computed(() => lignes('sortant_vise'))
const gapsOuverts = computed(() => gaps.value.filter((g) => g.statut === 'ouvert').length)
const applications = computed(() => lignes('sortant_touche'))
/** Une décision n'attend plus rien une fois acceptée, rejetée, remplacée ou dépréciée. */
const EN_ATTENTE = ['brouillon', 'soumise'] as const
const decisions = computed(() => lignes('entrant_decide_pour_decision').filter((d) => (EN_ATTENTE as readonly string[]).includes(d.statut ?? '')))
const bloquantes = computed(() => decisions.value.filter((d) => d.champs.some((c) => c.cle === 'bloquant' && c.valeur === true)).length)
const aujourdhui = (): string => new Date().toISOString().slice(0, 10)
const gouvernance = computed<SyntheseGouvernance | undefined>(() => (validation.value === undefined ? undefined : syntheseGouvernance(validation.value, aujourdhui())))
</script>

<template>
  <section
    class="scorecard"
    :aria-label="t('scorecard.titre')"
  >
    <button
      type="button"
      class="tuile"
      @click="emit('ouvrir', 'qualification')"
    >
      <span class="legende">{{ t('scorecard.completude') }}</span>
      <span class="valeur">{{ completude }}<small>{{ t('scorecard.sur_dix') }}</small></span>
      <span
        class="jauge"
        aria-hidden="true"
      ><span
        class="jauge-remplie"
        :data-pas="completude"
      /></span>
    </button>
    <div class="tuile tuile--statique">
      <span class="legende">{{ t('scorecard.gaps') }}</span>
      <span class="valeur">{{ gaps.length }}</span>
      <span class="detail">{{ t('scorecard.gaps_ouverts', { n: gapsOuverts }) }}</span>
    </div>
    <div class="tuile tuile--statique">
      <span class="legende">{{ t('scorecard.applications') }}</span>
      <span class="valeur">{{ applications.length }}</span>
      <span class="detail">{{ t('scorecard.applications_detail') }}</span>
    </div>
    <button
      type="button"
      class="tuile"
      :class="{ 'tuile--alerte': bloquantes > 0 }"
      @click="emit('ouvrir', 'decisions')"
    >
      <span class="legende">{{ t('scorecard.decisions') }}</span>
      <span class="valeur">{{ decisions.length }}</span>
      <span class="detail">{{ t('scorecard.decisions_bloquantes', { n: bloquantes }) }}</span>
    </button>
    <button
      type="button"
      class="tuile tuile--large"
      :class="gouvernance ? `tuile--${couleurMeteo(gouvernance.meteo)}` : ''"
      @click="emit('ouvrir', 'gouvernance')"
    >
      <span class="legende">{{ t('scorecard.gouvernance') }}</span>
      <template v-if="gouvernance">
        <span class="etape">{{ gouvernance.etape ? t(`validation.parcours.${gouvernance.etape}`) : t('scorecard.etape_inconnue') }}</span>
        <MeteoGouvernance :synthese="gouvernance" />
      </template>
      <span
        v-else
        class="detail"
      >{{ t('scorecard.gouvernance_indisponible') }}</span>
    </button>
  </section>
</template>

<style scoped>
.scorecard { display: grid; grid-template-columns: repeat(4, minmax(8rem, 1fr)) minmax(16rem, 1.7fr); gap: 1rem; }
.tuile { display: grid; gap: 0.35rem; align-content: start; text-align: left; font: inherit; color: var(--texte); padding: 1rem 1.15rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); cursor: pointer; transition: border-color var(--duree-effet) ease, background-color var(--duree-effet) ease; }
.tuile:hover { border-color: var(--couleur-accent); }
.tuile:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.tuile--statique { cursor: default; }
.tuile--statique:hover { border-color: var(--bordure); }
.tuile--alerte { border-color: var(--statut-ecart); }
.tuile--large { min-width: 0; }
@media (max-width: 60rem) { .scorecard { grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); } .tuile--large { grid-column: 1 / -1; } }
.legende { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.valeur { font-size: 2rem; font-weight: 700; line-height: 1.1; }
.valeur small { font-size: 1rem; font-weight: 500; color: var(--texte-secondaire); }
.detail { font-size: 0.875rem; color: var(--texte-secondaire); }
.etape { font-size: 1.15rem; font-weight: 600; }
.jauge { display: block; height: 0.5rem; border-radius: 999px; background: var(--surface-douce); border: 1px solid var(--bordure); overflow: hidden; }
.jauge-remplie { display: block; height: 100%; background: var(--couleur-accent); }
.jauge-remplie[data-pas='0'] { width: 0; }
.jauge-remplie[data-pas='1'] { width: 10%; }
.jauge-remplie[data-pas='2'] { width: 20%; }
.jauge-remplie[data-pas='3'] { width: 30%; }
.jauge-remplie[data-pas='4'] { width: 40%; }
.jauge-remplie[data-pas='5'] { width: 50%; }
.jauge-remplie[data-pas='6'] { width: 60%; }
.jauge-remplie[data-pas='7'] { width: 70%; }
.jauge-remplie[data-pas='8'] { width: 80%; }
.jauge-remplie[data-pas='9'] { width: 90%; }
.jauge-remplie[data-pas='10'] { width: 100%; }
@media (max-width: 900px) { .scorecard { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
