<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { budgetDe, depassementCourt, type BudgetRoadmapApi } from '~/utils/budget-roadmap'
import { formaterMontant } from '~/utils/budget'

/**
 * Agrégats d'un portefeuille dans son en-tête de la roadmap (maquette 21) : capex / enveloppe avec le dépassement en rouge, opex /
 * enveloppe, squads (extension Capacité) et charge, calés à droite de la bande (le libellé « PORTEFEUILLE X » est à gauche, voir RoadmapSimplifiee). Sans enveloppe saisie : ni comparaison ni dépassement.
 */
const props = defineProps<{ budget: BudgetRoadmapApi; portefeuille: string }>()
const { t, n } = useI18n()
const p = computed(() => budgetDe(props.budget, props.portefeuille))
const m = (v: number): string => formaterMontant(v, props.budget.devise)
</script>

<template>
  <div
    v-if="p"
    class="agregats"
    role="group"
    :aria-label="t('budget.roadmap.entete.aria', { portefeuille })"
    data-testid="entete-budget"
  >
    <span data-agregat="capex">
      {{ t('budget.roadmap.entete.capex') }} <b>{{ m(p.capex) }}</b>
      <span
        v-if="p.enveloppeCapex !== null"
        class="env"
      >{{ t('budget.roadmap.entete.enveloppe', { montant: m(p.enveloppeCapex) }) }}</span>
      <b
        v-if="p.depasseCapex && p.ecartCapex !== null"
        class="depasse"
      >{{ depassementCourt(p.ecartCapex, budget.devise) }}</b>
    </span>
    <span data-agregat="opex">
      {{ t('budget.roadmap.entete.opex') }} <b>{{ m(p.opex) }}</b>
      <span
        v-if="p.enveloppeOpex !== null"
        class="env"
      >{{ t('budget.roadmap.entete.enveloppe', { montant: m(p.enveloppeOpex) }) }}</span>
      <b
        v-if="p.depasseOpex && p.ecartOpex !== null"
        class="depasse"
      >{{ depassementCourt(p.ecartOpex, budget.devise) }}</b>
    </span>
    <span
      v-if="p.squads"
      data-agregat="squads"
    >{{ t('budget.roadmap.entete.squads') }} <b>{{ t('budget.roadmap.entete.squads_dev', { nombre: p.squads.nombre, dev: n(p.squads.dev) }) }}</b></span>
    <b
      v-if="p.chargeJh !== null"
      data-agregat="charge"
    >{{ t('budget.roadmap.charge_unite', { n: n(p.chargeJh) }) }}</b>
  </div>
</template>

<style scoped>
.agregats { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: flex-end; gap: 0.2rem 1.2rem; margin-left: auto; font-size: 0.8125rem; color: var(--texte); font-variant-numeric: tabular-nums; }
b { font-size: 0.875rem; }
.env { margin-left: 0.3em; }
.depasse { margin-left: 0.4em; color: var(--statut-ecart); }
</style>
