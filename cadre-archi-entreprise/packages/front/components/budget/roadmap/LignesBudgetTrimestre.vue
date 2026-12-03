<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { budgetDe, type BudgetRoadmapApi } from '~/utils/budget-roadmap'
import { formaterMontant } from '~/utils/budget'

/**
 * Lignes sous le planning (maquettes 21 et 22) : capex, opex et, pour toute la roadmap, revex par trimestre. À placer dans le slot `pied`
 * de la grille du temps : chaque ligne est une étiquette et huit cellules, alignées sur les trimestres. Pour un portefeuille, jamais de
 * revex (coût de structure global). Un trimestre sans montant se lit « — ».
 */
const props = defineProps<{ budget: BudgetRoadmapApi; portefeuille?: string | undefined }>()
const { t } = useI18n()

type Ligne = { cle: string; libelle: string; valeurs: readonly (number | null)[] }
const lignes = computed<Ligne[]>(() => {
  const b = props.budget
  const source = props.portefeuille === undefined ? b.global : budgetDe(b, props.portefeuille)
  if (source === undefined) return []
  const liste: Ligne[] = [
    { cle: 'capex', libelle: t('budget.roadmap.lignes.capex'), valeurs: source.capexParTrimestre.map((x) => x.montant) },
    { cle: 'opex', libelle: t('budget.roadmap.lignes.opex'), valeurs: source.opexParTrimestre.map((x) => x.montant) },
  ]
  if (props.portefeuille === undefined) liste.push({ cle: 'revex', libelle: t('budget.roadmap.lignes.revex'), valeurs: b.global.revexParTrimestre.map((x) => x.montant) })
  return liste
})
const texte = (v: number | null): string => (v === null || v === 0 ? t('budget.roadmap.lignes.aucun') : formaterMontant(v, props.budget.devise))
</script>

<template>
  <template
    v-for="l in lignes"
    :key="l.cle"
  >
    <div
      class="etiquette"
      :data-ligne="l.cle"
    >
      {{ l.libelle }}
    </div>
    <div
      class="valeurs"
      role="row"
      :aria-label="l.libelle"
    >
      <span
        v-for="(v, i) in l.valeurs"
        :key="i"
        class="valeur"
        role="cell"
      >{{ texte(v) }}</span>
    </div>
  </template>
</template>

<style scoped>
.etiquette { display: flex; align-items: center; padding: 0.5rem 0.75rem 0.5rem 0; font-weight: 700; font-size: 0.8125rem; background: var(--surface-douce); border-top: 2px solid var(--bordure-forte); }
.valeurs { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); background: var(--surface-douce); border-top: 2px solid var(--bordure-forte); }
.valeur { display: flex; align-items: center; justify-content: center; padding: 0.5rem 0.2rem; font-weight: 700; font-size: 0.8rem; font-variant-numeric: tabular-nums; border-left: 1px solid var(--bordure); }
</style>
