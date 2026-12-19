<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { VuePlanningBudgetApi } from '~/api/budget.types'
import { trimestreAffiche } from '~/utils/planning-lots'

/** Quatre tuiles d'en-tête des onglets Planning et Budget (maquette `planning-budget.html`) : Build, part de l'année, Run, Période. Tout vient du serveur. */
const props = defineProps<{ vue: VuePlanningBudgetApi }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const actifs = computed(() => props.vue.lots.filter((l) => l.statut !== 'abandonne'))
const annees = computed(() => Object.keys(props.vue.parAnnee).toSorted())
const annee = computed(() => annees.value[0] ?? null)
const report = computed(() => annees.value.slice(1).reduce((somme, a) => somme + (props.vue.parAnnee[a] ?? 0), 0))
const anneeSuivante = computed(() => annees.value.at(-1) ?? '')
</script>

<template>
  <div
    class="chiffres"
    data-testid="tuiles-planning-budget"
  >
    <div class="chiffre">
      <span class="k">{{ t('planning_lots.tuile.build') }}</span>
      <b>{{ formaterMontantK(vue.build.total) }}</b>
      <span class="note">{{ actifs.length > 1 ? t('planning_lots.tuile.build_cumul', { n: actifs.length }) : t('planning_lots.tuile.build_un') }}</span>
    </div>
    <div class="chiffre">
      <span class="k">{{ t('planning_lots.tuile.part', { annee: annee ?? '' }) }}</span>
      <b>{{ annee === null ? '—' : formaterMontantK(vue.parAnnee[annee] ?? 0) }}</b>
      <span class="note">{{ report > 0 ? t('planning_lots.tuile.part_report', { montant: formaterMontantK(report), annee: anneeSuivante }) : t('planning_lots.tuile.part_aucun') }}</span>
    </div>
    <div class="chiffre">
      <span class="k">{{ t('planning_lots.tuile.run') }}</span>
      <b>{{ vue.run === null ? '—' : `${formaterMontantK(vue.run.annuel)}/an` }}</b>
      <span class="note">{{ vue.run === null || vue.run.debut === null ? t('planning_lots.tuile.run_aucun') : t('planning_lots.tuile.run_depuis', { trimestre: trimestreAffiche(vue.run.debut) }) }}</span>
    </div>
    <div class="chiffre">
      <span class="k">{{ t('planning_lots.tuile.periode') }}</span>
      <b>{{ vue.periode === null ? '—' : `${trimestreAffiche(vue.periode.debut)} → ${trimestreAffiche(vue.periode.fin)}` }}</b>
      <span class="note">{{ vue.periode === null ? t('planning_lots.tuile.periode_aucune') : t('planning_lots.tuile.periode_deduite', { n: vue.periode.duree }) }}</span>
    </div>
  </div>
</template>

<style scoped>
.chiffres { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.7rem; }
.chiffre { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.6rem 0.8rem; display: grid; gap: 0.1rem; min-width: 0; }
.chiffre b { font-size: 1.1rem; }
.k { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.note { font-size: 0.8rem; color: var(--texte-secondaire); }
@media (max-width: 44rem) { .chiffres { grid-template-columns: 1fr 1fr; } }
</style>
