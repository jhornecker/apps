<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { type ComplementsInitiativeApi, type MontantsInitiativeApi } from '~/utils/budget'
import { lireTrimestre } from '~/utils/trimestres'

/**
 * Phasage par trimestre (maquette 31) : les quatre trimestres de l'exercice puis les quatre suivants, le build de chaque trimestre
 * (accentué dans l'exercice, en pointillés après) et le run une fois démarré ; en dessous, le décompte part antérieure, build, report,
 * run. Tout vient de l'API (`complements.phasage` : trimestres affichés, build et run de chacun, build par trimestre) : on affiche.
 */
const props = defineProps<{ montants: MontantsInitiativeApi; complements: ComplementsInitiativeApi; annee: number }>()
const { t } = useI18n()
const { formaterK, formaterMontantK } = useFormatBudget()
const cases = computed(() => props.complements.phasage.trimestres)
const libelle = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
const k = (v: number): string => formaterK(v)
</script>

<template>
  <Carte :titre="t('budget.initiative.phasage')">
    <template #action>
      <small class="aide">{{ t('budget.initiative.phasage_aide', { montant: formaterMontantK(complements.phasage.parTrimestre) }) }}</small>
    </template>
    <p
      v-if="!montants.chiffree || montants.debutEffectif === null"
      class="aide"
    >
      {{ t('budget.initiative.phasage_vide') }}
    </p>
    <template v-else>
      <ol class="trim">
        <li
          v-for="c in cases"
          :key="c.trimestre"
          :class="{ exercice: c.dansExercice && c.build > 0, report: !c.dansExercice && c.build > 0 }"
          :data-trimestre="c.trimestre"
        >
          <span>{{ libelle(c.trimestre) }}</span>
          <strong v-if="c.build > 0">{{ k(c.build) }}</strong>
          <em v-if="c.run !== 0">{{ t('budget.initiative.phasage_run', { montant: k(c.run) }) }}</em>
        </li>
      </ol>
      <dl class="calcul">
        <dt>{{ t('budget.initiative.calc_anterieure') }}</dt>
        <dd>{{ k(montants.partAnterieure) }}</dd>
        <dt>{{ t('budget.initiative.calc_build', { annee }) }}</dt>
        <dd>{{ k(montants.buildExercice) }}</dd>
        <dt>{{ t('budget.initiative.calc_report') }}</dt>
        <dd>{{ k(montants.report) }}</dd>
        <dt class="total">
          {{ t('budget.initiative.calc_total') }}
        </dt>
        <dd class="total">
          {{ k(montants.coutTotalAlloue) }}
        </dd>
        <dt>{{ t('budget.initiative.calc_build_exercice', { annee }) }}</dt>
        <dd>{{ k(montants.buildExercice) }}</dd>
        <dt>{{ t('budget.initiative.calc_run', { annee }) }}</dt>
        <dd>{{ k(montants.runExercice) }}</dd>
        <dt aria-hidden="true" />
        <dd aria-hidden="true" />
        <dt class="total">
          {{ t('budget.initiative.calc_total_exercice', { annee }) }}
        </dt>
        <dd
          class="total"
          data-testid="total-exercice"
        >
          {{ k(montants.totalExercice) }}
        </dd>
      </dl>
    </template>
    <p class="aide note">
      {{ t('budget.initiative.phasage_note') }}
    </p>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
.trim { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(6rem, 100%), 1fr)); gap: 0.35rem; font-size: 0.8rem; text-align: center; }
.trim li { display: grid; gap: 0.1rem; align-content: center; min-height: 3rem; padding: 0.45rem 0.2rem; border-radius: var(--rayon); background: var(--tableau-zebre); color: var(--texte-secondaire); }
@media (max-width: 56.25rem) { .trim li { grid-template-columns: minmax(0, 1fr); } }
.trim li.exercice { background: var(--surface-douce); color: var(--couleur-accent); font-weight: 700; }
.trim li.report { background: var(--tableau-entete); border: 1px dashed var(--bordure-forte); color: var(--texte); font-weight: 700; }
.trim em { font-style: normal; font-weight: 500; }
.calcul { display: grid; grid-template-columns: repeat(4, auto 1fr); gap: 0.35rem 1rem; margin: 0; padding: 0.8rem 1rem; background: var(--tableau-zebre); border-radius: var(--rayon); font-variant-numeric: tabular-nums; }
.calcul dt, .calcul dd { margin: 0; }
.calcul dd { text-align: right; }
.total { font-weight: 700; }
.note { margin: 0.75rem 0 0; }
@media (max-width: 40rem) { .calcul { grid-template-columns: 1fr auto; } }
</style>
