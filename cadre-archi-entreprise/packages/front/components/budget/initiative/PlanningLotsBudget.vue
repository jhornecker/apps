<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { fenetreBudget, placeDansFenetreBudget, type BudgetInitiativeApi } from '~/utils/budget-initiative'
import { formaterMontant } from '~/utils/budget'

/** Planning des lots (maquette 20) : une barre par lot placé, avec sa charge et la bulle de son capex. Grille de 8 trimestres fiscaux. */
const props = defineProps<{ budget: BudgetInitiativeApi; debutMois: number; libelleTrimestre: (trimestre: string) => string }>()
const { t, n, locale } = useI18n()
const fenetre = computed(() => {
  const premier = props.budget.lots.find((l) => l.placement !== null)?.placement ?? props.budget.periode
  return premier === null ? [] : fenetreBudget(premier.debut, props.debutMois)
})
const lignes = computed(() =>
  props.budget.lots.map((l, i) => ({
    cle: l.id ?? String(i),
    id: l.id,
    titre: l.titre ?? '',
    place: l.placement === null ? null : placeDansFenetreBudget(fenetre.value, l.placement),
    charge: l.chargeJh === null ? null : t('budget_initiative.lots.charge_valeur', { charge: n(l.chargeJh, 'entier') }),
    cout: l.cout === null ? null : formaterMontant(l.cout, props.budget.devise, locale.value),
  })),
)
const colonnes = (p: { colonne: number; etendue: number }): string => `${String(p.colonne + 1)} / span ${String(p.etendue)}`
const aucunPlace = computed(() => !lignes.value.some((l) => l.place !== null))
</script>

<template>
  <p
    v-if="budget.source === 'souhaite'"
    class="note"
  >
    {{ t('budget_initiative.planning.source_souhaite') }}
  </p>
  <p
    v-else-if="aucunPlace"
    class="note"
  >
    {{ t('budget_initiative.planning.aucun_lot_place') }}
  </p>
  <div
    v-else
    class="grille"
    role="table"
    :aria-label="t('budget_initiative.planning.etiquette')"
  >
    <div
      class="q coin"
      role="columnheader"
    >
      {{ t('budget_initiative.planning.lot') }}
    </div>
    <div
      v-for="q in fenetre"
      :key="q"
      class="q"
      role="columnheader"
    >
      {{ libelleTrimestre(q) }}
    </div>
    <template
      v-for="(l, i) in lignes"
      :key="l.cle"
    >
      <div
        class="lab"
        role="rowheader"
        :style="{ gridRow: i + 2 }"
      >
        <b v-if="l.id">{{ l.id }}</b>&nbsp;{{ l.titre }}
      </div>
      <div
        v-for="c in 8"
        :key="c"
        class="cell"
        :style="{ gridRow: i + 2, gridColumn: c + 1 }"
      />
      <div
        v-if="l.place"
        class="bar"
        role="img"
        :aria-label="t('budget_initiative.planning.barre', { titre: l.titre, charge: l.charge ?? t('budget_initiative.non_chiffre'), cout: l.cout ?? t('budget_initiative.non_chiffre') })"
        :style="{ gridRow: i + 2, gridColumn: colonnes(l.place) }"
      >
        <span class="t">{{ l.charge ?? t('budget_initiative.non_chiffre') }}</span>
        <span class="cout">{{ l.cout ?? t('budget_initiative.non_chiffre') }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.grille { display: grid; grid-template-columns: minmax(10rem, 17rem) repeat(8, minmax(4.5rem, 1fr)); grid-auto-rows: 2.7rem; overflow-x: auto; }
.q { background: var(--texte); color: var(--surface); text-align: center; font-weight: 600; font-size: 0.78rem; display: flex; align-items: center; justify-content: center; border-left: 1px solid color-mix(in srgb, var(--surface) 22%, transparent); }
.coin { border-radius: var(--rayon-petit) 0 0 0; border-left: 0; }
.lab { grid-column: 1; display: flex; align-items: center; gap: 0.45rem; padding-left: 0.6rem; border-bottom: 1px solid var(--bordure); overflow: hidden; white-space: nowrap; font-size: 0.84rem; text-overflow: ellipsis; }
.cell { border-bottom: 1px solid var(--bordure); border-left: 1px solid var(--bordure); }
.bar { margin: 0.4rem 3px; border-radius: 7px; background: var(--priorite-1); color: var(--couleur-sur-statut); display: flex; align-items: center; gap: 0.5rem; padding: 0 0.55rem; font-weight: 700; font-size: 0.78rem; box-shadow: var(--ombre); z-index: 1; white-space: nowrap; overflow: hidden; }
.bar .cout { margin-left: auto; background: var(--surface); color: var(--texte); border-radius: 99px; padding: 0.05rem 0.5rem; font-size: 0.74rem; }
.bar .t { overflow: hidden; text-overflow: ellipsis; }
.note { color: var(--texte-secondaire); font-size: 0.85rem; margin: 0; }
</style>
