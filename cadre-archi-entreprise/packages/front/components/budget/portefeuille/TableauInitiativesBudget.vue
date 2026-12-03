<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { budgetDe, trimestreFiscal, type BudgetRoadmapApi, type LigneBudgetInitiativeApi } from '~/utils/budget-roadmap'
import { formaterMontant } from '~/utils/budget'
import { PRIORITES, type PrioriteApi } from '~/utils/priorisation'

/**
 * Tableau « Initiatives · charge et coût » d'un portefeuille (maquette 22) : période, charge, capex, run annuel, opex de l'exercice, coût
 * sur 3 ans, puis la ligne de total. Une initiative sans coût est listée « non chiffrée » et n'entre pas dans les totaux.
 */
const props = defineProps<{ budget: BudgetRoadmapApi; portefeuille: string; libelle: string }>()
const { t, n } = useI18n()
const p = computed(() => budgetDe(props.budget, props.portefeuille))
const m = (v: number): string => formaterMontant(v, props.budget.devise)
const exercice = computed(() => t('budget.roadmap.exercice', { annee: props.budget.exercice }))

const libelleTrimestre = (q: string): string => {
  const f = trimestreFiscal(q, props.budget.debutExerciceMois)
  return `T${String(f.rang)} ${t('budget.roadmap.exercice_court', { an: String(f.exercice).slice(2) })}`
}
const finDe = (debut: string, duree: number): string => {
  const index = Number(debut.slice(0, 4)) * 4 + Number(debut.slice(6)) - 1 + duree - 1
  return `${String(Math.floor(index / 4))}-T${String((index % 4) + 1)}`
}
const periode = (l: LigneBudgetInitiativeApi): string => t('budget.portefeuille_budget.tableau.periode_valeur', { debut: libelleTrimestre(l.periode.debut), fin: libelleTrimestre(finDe(l.periode.debut, l.periode.duree)) })
const priorite = (l: LigneBudgetInitiativeApi): PrioriteApi | null => ((PRIORITES as readonly string[]).includes(l.priorite ?? '') ? (l.priorite as PrioriteApi) : null)
const montant = (v: number | null): string => (v === null ? t('budget.portefeuille_budget.tableau.non_chiffre') : m(v))
const charge = (v: number | null): string => (v === null ? '' : t('budget.roadmap.charge_unite', { n: n(v) }))
const total = computed(() => {
  const lignes = p.value?.initiatives ?? []
  const somme = (f: (l: LigneBudgetInitiativeApi) => number | null): number => lignes.reduce((s, l) => s + (f(l) ?? 0), 0)
  return { capex: somme((l) => l.capex), run: somme((l) => l.runAnnuel), opex: somme((l) => l.opexExercice), troisAns: somme((l) => l.coutTroisAns) }
})
</script>

<template>
  <Carte
    v-if="p"
    :titre="t('budget.portefeuille_budget.tableau.titre')"
  >
    <div class="defile">
      <table data-testid="tableau-initiatives-budget">
        <thead>
          <tr>
            <th scope="col">
              {{ t('budget.portefeuille_budget.tableau.initiative') }}
            </th>
            <th scope="col">
              {{ t('budget.portefeuille_budget.tableau.periode') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.portefeuille_budget.tableau.charge') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.portefeuille_budget.tableau.capex') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.portefeuille_budget.tableau.run') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.portefeuille_budget.tableau.opex', { exercice }) }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.portefeuille_budget.tableau.trois_ans') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in p.initiatives"
            :key="l.initiative"
            :data-initiative="l.initiative"
          >
            <td class="initiative">
              <PastillePriorite
                v-if="priorite(l)"
                :priorite="priorite(l) as PrioriteApi"
              />
              <IdLink
                :id="l.initiative"
                :titre="l.titre"
              />
            </td>
            <td>{{ periode(l) }}</td>
            <td class="n">
              {{ charge(l.chargeJh) }}
            </td>
            <td class="n">
              {{ montant(l.capex) }}
            </td>
            <td class="n">
              {{ l.runAnnuel === null ? '' : t('budget.portefeuille_budget.tableau.run_an', { montant: m(l.runAnnuel) }) }}
            </td>
            <td class="n">
              {{ l.opexExercice === null ? '' : m(l.opexExercice) }}
            </td>
            <td class="n">
              <b>{{ l.coutTroisAns === null ? '' : m(l.coutTroisAns) }}</b>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="total">
            <th scope="row">
              {{ t('budget.portefeuille_budget.tableau.total', { portefeuille: libelle }) }}
            </th>
            <td />
            <td class="n">
              {{ charge(p.chargeJh) }}
            </td>
            <td class="n">
              {{ m(total.capex) }}
            </td>
            <td class="n">
              {{ t('budget.portefeuille_budget.tableau.run_an', { montant: m(total.run) }) }}
            </td>
            <td class="n">
              {{ m(total.opex) }}
            </td>
            <td class="n">
              {{ m(total.troisAns) }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </Carte>
</template>

<style scoped>
.defile { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
th { padding: 0.5rem 0.7rem; background: var(--tableau-entete); text-align: left; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--texte-secondaire); }
td { padding: 0.5rem 0.7rem; border-bottom: 1px solid var(--bordure); }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.initiative { display: flex; align-items: center; gap: 0.45rem; }
tfoot th, tfoot td { background: var(--surface-douce); border-top: 2px solid var(--bordure-forte); font-weight: 700; text-transform: none; letter-spacing: 0; font-size: 0.86rem; color: var(--texte); }
</style>
