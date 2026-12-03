<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { debutOpex, type BudgetInitiativeApi } from '~/utils/budget-initiative'
import { formaterMontant, pourcentEntier } from '~/utils/budget'

/** Bandeau récapitulatif du budget d'une initiative (maquette 20) : capex, opex annuel, charge, coût sur 3 ans, part de l'enveloppe. Le serveur calcule tout. */
const props = defineProps<{
  budget: BudgetInitiativeApi
  /** Exercice affiché (année de départ) : il pilote la note d'opex et la part d'enveloppe. */
  exercice: number | null
  portefeuille: string
  libelleTrimestre: (trimestre: string) => string
}>()
const { t, n, locale } = useI18n()
const montant = (v: number): string => formaterMontant(v, props.budget.devise, locale.value)
const ligne = computed(() => props.budget.exercices.find((e) => e.exercice === props.exercice))
const noteOpex = computed(() => {
  const p = props.budget.periode
  if (p === null || props.budget.opexAnnuel === null) return t('budget_initiative.bandeau.opex_note_sans_periode')
  return t('budget_initiative.bandeau.opex_note', { trimestre: props.libelleTrimestre(debutOpex(p)), montant: montant(ligne.value?.opex ?? 0), exercice: t('budget_initiative.exercice', { exercice: props.exercice ?? '' }) })
})
const part = computed(() => ligne.value?.partEnveloppe ?? null)
</script>

<template>
  <div
    class="recap"
    role="group"
    :aria-label="t('budget_initiative.bandeau.etiquette')"
  >
    <div>
      <small>{{ t('budget_initiative.bandeau.capex') }}</small>
      <b data-test="capex">{{ budget.capex === null ? t('budget_initiative.non_chiffre') : montant(budget.capex) }}</b>
      <em>{{ budget.estime ? t('budget_initiative.bandeau.capex_estime') : t('budget_initiative.bandeau.capex_note') }}</em>
    </div>
    <div>
      <small>{{ t('budget_initiative.bandeau.opex') }}</small>
      <b data-test="opex">{{ budget.opexAnnuel === null ? t('budget_initiative.non_chiffre') : t('budget_initiative.bandeau.opex_valeur', { montant: montant(budget.opexAnnuel) }) }}</b>
      <em>{{ noteOpex }}</em>
    </div>
    <div>
      <small>{{ t('budget_initiative.bandeau.charge') }}</small>
      <b data-test="charge">{{ budget.chargeJh === null ? t('budget_initiative.non_chiffre') : t('budget_initiative.bandeau.charge_valeur', { charge: n(budget.chargeJh, 'entier') }) }}</b>
      <em>{{ t('budget_initiative.bandeau.charge_note', { cout: n(budget.coutJourSquad, 'entier') }) }}</em>
    </div>
    <div>
      <small>{{ t('budget_initiative.bandeau.trois_ans') }}</small>
      <b data-test="trois-ans">{{ budget.coutTroisAns === null ? t('budget_initiative.non_chiffre') : montant(budget.coutTroisAns) }}</b>
      <em>{{ t('budget_initiative.bandeau.trois_ans_note') }}</em>
    </div>
    <div>
      <small>{{ t('budget_initiative.bandeau.part', { portefeuille }) }}</small>
      <b data-test="part">{{ part === null ? t('budget_initiative.non_chiffre') : t('budget_initiative.bandeau.part_valeur', { part: pourcentEntier(part) }) }}</b>
      <em v-if="ligne?.enveloppeCapex != null">{{ t('budget_initiative.bandeau.part_note', { enveloppe: montant(ligne.enveloppeCapex), exercice: t('budget_initiative.exercice', { exercice: exercice ?? '' }) }) }}</em>
      <em v-else>{{ t('budget_initiative.bandeau.part_absente', { exercice: t('budget_initiative.exercice', { exercice: exercice ?? '' }) }) }}</em>
    </div>
  </div>
</template>

<style scoped>
.recap { display: flex; flex-wrap: wrap; background: var(--texte); color: var(--surface); border-radius: var(--rayon); overflow: hidden; }
.recap > div { flex: 1 1 11rem; padding: 0.7rem 1.2rem; display: grid; gap: 0.1rem; align-content: start; border-right: 1px solid color-mix(in srgb, var(--surface) 22%, transparent); }
.recap > div:last-child { border-right: 0; }
small { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.75; }
b { font-size: 1.5rem; font-weight: 700; letter-spacing: -0.01em; }
em { font-style: normal; font-size: 0.78rem; opacity: 0.75; }
</style>
