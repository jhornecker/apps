<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { ComplementsInitiativeApi, RunApi } from '~/utils/budget'

/**
 * Tableau « Coût, en k€ » de l'onglet Planning et budget : cinq lignes (capex, opex, coût de build, dont accompagnement, coût de run), plus « dont transverses » quand la case « en plus » est cochée.
 * Tous les chiffres viennent de la synthèse du serveur (`complements.tableau`, `run`) : rien n'est recalculé ici.
 */
const props = defineProps<{ complements: ComplementsInitiativeApi; run: RunApi | null; annee: number; peutModifier: boolean; /** Run de l'exercice servi par le serveur (colonne « Dont {année} » de la ligne de run) ; nul si inconnu. */ runExercice?: number | null }>()
const emit = defineEmits<{ modifier: [] }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()

const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'libelle', libelle: '', tri: false },
  { cle: 'total', libelle: t('fiche.planning_budget.col_total'), aligne: 'droite', tri: false },
  { cle: 'exercice', libelle: t('fiche.planning_budget.col_exercice', { annee: props.annee }), aligne: 'droite', tri: false },
  { cle: 'report', libelle: t('fiche.planning_budget.col_report'), aligne: 'droite', tri: false },
])
const ligne = (code: string) => props.complements.tableau.find((l) => l.ligne === code)
const lignes = computed(() => {
  const montants = (cle: string, libelle: string, code: string) => {
    const l = ligne(code)
    return { cle, libelle, total: formaterK(l?.total ?? 0), exercice: formaterK(l?.exercice ?? 0), report: formaterK(l?.report ?? 0), run: false }
  }
  return [
    montants('capex', t('fiche.planning_budget.ligne_capex'), 'capex'),
    montants('opex', t('fiche.planning_budget.ligne_opex'), 'opex'),
    montants('build', t('fiche.planning_budget.ligne_build'), 'total_nature'),
    montants('accompagnement', t('fiche.planning_budget.ligne_accompagnement', { pct: props.complements.accompagnementPct }), 'accompagnement'),
    ...(ligne('transverses') === undefined ? [] : [montants('transverses', t('fiche.planning_budget.ligne_transverses'), 'transverses')]),
    { cle: 'run', libelle: runLibelle.value, total: runTotal.value, exercice: props.run === null || props.runExercice == null ? '' : formaterK(props.runExercice), report: '', run: true },
  ]
})
const classe = (l: Readonly<Record<string, unknown>>): string | undefined => (l['cle'] === 'build' ? 'total' : l['cle'] === 'accompagnement' || l['cle'] === 'transverses' ? 'accompagnement' : undefined)
// Les unités sont dans les en-têtes (k€) : le run annuel se lit « 250 par an », sa nature dans le libellé.
const runLibelle = computed(() => (props.run === null ? t('fiche.planning_budget.ligne_run') : `${t('fiche.planning_budget.ligne_run')} · ${t(`budget.run_nature.${props.run.nature}`)}`))
const runTotal = computed(() => (props.run === null ? t('fiche.planning_budget.run_aucun') : t('fiche.planning_budget.run_valeur', { montant: formaterK(props.run.annuel) })))
</script>

<template>
  <Carte :titre="t('fiche.planning_budget.cout_titre')">
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :classe-ligne="classe"
      dense
      compact
    />
    <button
      v-if="peutModifier"
      type="button"
      class="modifier"
      @click="emit('modifier')"
    >
      {{ t('fiche.planning_budget.modifier_montants') }}
    </button>
  </Carte>
</template>

<style scoped>
.run { white-space: nowrap; }
:deep(table) { table-layout: fixed; width: 100%; min-width: 20rem; }
:deep(.tableau), :deep(.defile) { overflow-x: auto; }
:deep(th:first-child), :deep(td:first-child) { width: 46%; }
:deep(th:not(:first-child)) { min-width: 4.5rem; white-space: nowrap; }
.modifier { margin-top: 0.75rem; font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); cursor: pointer; }
:deep(.ligne.total > *) { font-weight: 700; }
:deep(.ligne.accompagnement > *) { color: var(--texte-secondaire); }
</style>
