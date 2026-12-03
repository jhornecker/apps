<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauBudgetInitiative from './BandeauBudgetInitiative.vue'
import PlanningLotsBudget from './PlanningLotsBudget.vue'
import TableauLotsBudget from './TableauLotsBudget.vue'
import { fiscalDe, partiesFiscales, type BudgetInitiativeApi } from '~/utils/budget-initiative'
import type { ParametrageBudgetApi } from '~/utils/budget'

/**
 * Onglet « Budget » d'une fiche d'initiative (UX-E03-F02, extension Budget) : bandeau récapitulatif, planning des lots avec charge et capex,
 * tableau des lots avec charge et coût. Tout est calculé par le serveur ; sans l'extension, l'onglet n'existe pas (rien n'est appelé).
 */
const props = defineProps<{ id: string }>()
const { t } = useI18n()
const api = useApi()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const budget = ref<BudgetInitiativeApi | undefined>(undefined)
const debutMois = ref(1)
const libellesPortefeuilles = ref<Record<string, string>>({})
const choisi = ref<number | null>(null)

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    budget.value = await api.lire<BudgetInitiativeApi>(`budget/initiatives/${encodeURIComponent(props.id)}`)
  } catch {
    etat.value = 'erreur'
    return
  }
  try {
    const p = await api.lire<ParametrageBudgetApi>('budget/parametrage')
    debutMois.value = p.budget.debutExerciceMois
    libellesPortefeuilles.value = Object.fromEntries(p.portefeuilles.map((x) => [x.code, x.libelle]))
  } catch {
    // Le mois de début d'exercice et le libellé du portefeuille sont un confort : janvier et le code suffisent.
  }
  choisi.value = null
  etat.value = 'pret'
}
onMounted(charger)
watch(() => props.id, charger)

const libelleTrimestre = (q: string): string => {
  const p = partiesFiscales(q, debutMois.value)
  return p === null ? q : t('budget_initiative.trimestre_fiscal', p)
}
const exercices = computed(() => budget.value?.exercices.map((e) => e.exercice) ?? [])
const exercice = computed<number | null>(() => {
  const b = budget.value
  if (b === undefined) return null
  if (choisi.value !== null) return choisi.value
  return b.partEnveloppe?.exercice ?? (b.periode === null ? null : (fiscalDe(b.periode.debut, debutMois.value)?.exercice ?? null))
})
const portefeuille = computed(() => {
  const code = budget.value?.initiative.portefeuille
  return code == null ? '' : (libellesPortefeuilles.value[code] ?? code)
})
const vide = computed(() => budget.value !== undefined && budget.value.capex === null && budget.value.chargeJh === null && budget.value.lots.length === 0)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !budget"
    :titre="t('budget_initiative.erreur_titre')"
    :texte="t('budget_initiative.erreur_texte')"
    @reessayer="charger"
  />
  <EtatVide
    v-else-if="vide"
    :titre="t('budget_initiative.vide.titre')"
    :texte="t('budget_initiative.vide.texte')"
  />
  <div
    v-else
    class="budget"
  >
    <div class="entete">
      <Pill
        v-if="budget.estime"
        :libelle="t('budget_initiative.estime')"
        couleur="attente"
        :title="t('budget_initiative.estime_aide')"
      />
      <div
        v-if="exercices.length > 1"
        class="fy"
        role="group"
        :aria-label="t('budget_initiative.exercices')"
      >
        <button
          v-for="e in exercices"
          :key="e"
          type="button"
          :class="{ on: e === exercice }"
          :aria-pressed="e === exercice"
          @click="choisi = e"
        >
          {{ t('budget_initiative.exercice', { exercice: e }) }}
        </button>
      </div>
    </div>
    <BandeauBudgetInitiative
      :budget="budget"
      :exercice="exercice"
      :portefeuille="portefeuille"
      :libelle-trimestre="libelleTrimestre"
    />
    <Carte :titre="t('budget_initiative.planning.titre')">
      <PlanningLotsBudget
        :budget="budget"
        :debut-mois="debutMois"
        :libelle-trimestre="libelleTrimestre"
      />
    </Carte>
    <Carte :titre="t('budget_initiative.lots.titre')">
      <TableauLotsBudget
        :budget="budget"
        :libelle-trimestre="libelleTrimestre"
      />
    </Carte>
  </div>
</template>

<style scoped>
.budget { display: grid; gap: 0.9rem; }
.entete { display: flex; align-items: center; gap: 0.7rem; }
.fy { display: flex; gap: 0.3rem; margin-left: auto; }
.fy button { padding: 0.2rem 0.8rem; border-radius: 8px; border: 1px solid var(--bordure-controle); font-size: 0.8rem; font-weight: 600; background: var(--surface); color: var(--texte); cursor: pointer; }
.fy button.on { background: var(--texte); color: var(--surface); border-color: var(--texte); }
</style>
