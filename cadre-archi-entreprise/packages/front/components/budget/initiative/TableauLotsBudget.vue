<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { debutOpex, finDePlacement, type BudgetInitiativeApi } from '~/utils/budget-initiative'
import { formaterMontant } from '~/utils/budget'

/** Tableau « Lots · charge et coût » (maquette 20) : un lot par ligne, total (capex) et ligne opex. Écart avec le build signalé quand le serveur le dit. */
const props = defineProps<{ budget: BudgetInitiativeApi; libelleTrimestre: (trimestre: string) => string }>()
const { t, n, locale } = useI18n()
const montant = (v: number | null): string => (v === null ? t('budget_initiative.non_chiffre') : formaterMontant(v, props.budget.devise, locale.value))
const charge = (v: number | null): string => (v === null ? t('budget_initiative.non_chiffre') : t('budget_initiative.lots.charge_valeur', { charge: n(v, 'entier') }))
const periode = (p: { debut: string; duree: number } | null): string =>
  p === null ? t('budget_initiative.non_chiffre') : t('budget_initiative.lots.periode_valeur', { debut: props.libelleTrimestre(p.debut), fin: props.libelleTrimestre(finDePlacement(p)) })
const ecart = computed(() => props.budget.ecartLots)
</script>

<template>
  <p
    v-if="budget.lots.length === 0"
    class="note"
  >
    {{ t('budget_initiative.lots.aucun') }}
  </p>
  <table v-else>
    <thead>
      <tr>
        <th scope="col">
          {{ t('budget_initiative.lots.lot') }}
        </th>
        <th scope="col">
          {{ t('budget_initiative.lots.periode') }}
        </th>
        <th
          scope="col"
          class="n"
        >
          {{ t('budget_initiative.lots.charge') }}
        </th>
        <th
          scope="col"
          class="n"
        >
          {{ t('budget_initiative.lots.cout') }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="(l, i) in budget.lots"
        :key="l.id ?? i"
      >
        <td>
          <IdLink
            v-if="l.id"
            :id="l.id"
            :titre="l.titre ?? undefined"
          />
          <template v-else>
            {{ l.titre }}
          </template>
        </td>
        <td>{{ periode(l.placement) }}</td>
        <td class="n">
          {{ charge(l.chargeJh) }}
          <small
            v-if="l.origine === 'dev' && l.devParTrimestre !== null && l.devParTrimestre !== undefined"
            class="dev"
            data-test="dev-lot"
          >{{ t('budget_initiative.lots.dev_valeur', { dev: n(l.devParTrimestre) }) }}</small>
        </td>
        <td class="n">
          <b>{{ montant(l.cout) }}</b>
        </td>
      </tr>
      <tr class="tot">
        <td>{{ t('budget_initiative.lots.total', { id: budget.initiative.id }) }}</td>
        <td>{{ periode(budget.periode) }}</td>
        <td class="n">
          {{ charge(budget.chargeJh) }}
        </td>
        <td class="n">
          {{ montant(budget.capex) }}
        </td>
      </tr>
      <tr>
        <td>{{ budget.periode ? t('budget_initiative.lots.opex', { trimestre: libelleTrimestre(debutOpex(budget.periode)) }) : t('budget_initiative.lots.opex_sans_date') }}</td>
        <td />
        <td />
        <td class="n">
          <b>{{ budget.opexAnnuel === null ? t('budget_initiative.non_chiffre') : t('budget_initiative.bandeau.opex_valeur', { montant: montant(budget.opexAnnuel) }) }}</b>
        </td>
      </tr>
    </tbody>
  </table>
  <p
    v-if="ecart?.signale"
    class="note alerte"
    role="status"
  >
    {{ t('budget_initiative.lots.ecart', { somme: montant(ecart.sommeLots), build: montant(ecart.build), ecart: montant(Math.abs(ecart.ecart)) }) }}
  </p>
  <p
    v-if="ecart && ecart.lotsNonChiffres > 0"
    class="note"
  >
    {{ t('budget_initiative.lots.non_chiffres', { n: ecart.lotsNonChiffres }) }}
  </p>
  <p class="note">
    {{ t('budget_initiative.lots.note') }}
  </p>
</template>

<style scoped>
table { border-collapse: collapse; width: 100%; font-size: 0.86rem; }
th { background: var(--tableau-entete); text-align: left; padding: 0.5rem 0.7rem; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--texte-secondaire); }
td { padding: 0.5rem 0.7rem; border-bottom: 1px solid var(--bordure); }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.tot td { font-weight: 700; background: var(--tableau-zebre); border-top: 2px solid var(--bordure-forte); }
.note { color: var(--texte-secondaire); font-size: 0.78rem; margin: 0.5rem 0 0; }
.alerte { color: var(--statut-ecart); font-weight: 600; }
.dev { display: block; color: var(--texte-secondaire); font-size: 0.72rem; }
</style>
