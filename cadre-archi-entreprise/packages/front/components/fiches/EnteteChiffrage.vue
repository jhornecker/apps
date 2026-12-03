<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BudgetInitiativeApi } from '~/utils/budget-initiative'
import { formaterMontant } from '~/utils/budget'

/**
 * Chiffrage en en-tête de la fiche d'une initiative : charge totale en j·h (extension Capacité) et coût de build (extension Budget).
 * Une seule lecture (`GET /budget/initiatives/:id`), toutes les valeurs viennent du serveur. Extension inactive : aucune trace.
 * Discret par construction : ni le chargement ni une erreur ne bloquent la fiche. Un clic ouvre l'onglet qui détaille la valeur.
 */
const props = defineProps<{
  id: string
  /** Change quand la fiche est relue (empreinte) : le chiffrage est relu avec elle. */
  version?: string | null
}>()
const emit = defineEmits<{ ouvrir: [onglet: string] }>()
const { t, n, locale } = useI18n()
const api = useApi()
const { active } = useExtensions()

const avecCharge = computed(() => active('capacite'))
const avecBuild = computed(() => active('budget'))
const visible = computed(() => avecCharge.value || avecBuild.value)

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const budget = ref<BudgetInitiativeApi | undefined>(undefined)

const charger = async (): Promise<void> => {
  if (!visible.value) return
  const demande = props.id
  try {
    const lu = await api.lire<BudgetInitiativeApi>(`budget/initiatives/${encodeURIComponent(demande)}`)
    if (demande !== props.id) return
    budget.value = lu
    etat.value = 'pret'
  } catch {
    if (demande !== props.id) return
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => [props.id, props.version, visible.value], () => {
  if (props.id !== budget.value?.initiative.id) etat.value = 'chargement'
  void charger()
})

const charge = computed(() => (budget.value?.chargeJh == null ? t('fiche.entete.non_chiffre') : t('fiche.entete.charge_valeur', { charge: n(budget.value.chargeJh, 'entier') })))
const build = computed(() => (budget.value?.capex == null ? t('fiche.entete.non_chiffre') : formaterMontant(budget.value.capex, budget.value.devise, locale.value)))
/** La charge se détaille dans l'onglet Budget quand il existe, sinon dans les lots. */
const ongletCharge = computed(() => (avecBuild.value ? 'budget' : 'lots'))
</script>

<template>
  <span
    v-if="visible"
    class="chiffrage"
    role="group"
    :aria-label="t('fiche.entete.etiquette')"
    data-test="entete-chiffrage"
  >
    <span
      v-if="etat === 'chargement'"
      class="discret"
      data-test="entete-chargement"
    >{{ t('fiche.entete.chargement') }}</span>
    <span
      v-else-if="etat === 'erreur' || !budget"
      class="discret"
      data-test="entete-erreur"
    >{{ t('fiche.entete.indisponible') }}</span>
    <template v-else>
      <button
        v-if="avecCharge"
        type="button"
        class="valeur"
        :title="t(avecBuild ? 'fiche.entete.ouvrir_budget' : 'fiche.entete.ouvrir_capacite')"
        data-test="entete-charge"
        @click="emit('ouvrir', ongletCharge)"
      >
        <small>{{ t('fiche.entete.charge') }}</small>
        <b :class="{ vide: budget.chargeJh == null }">{{ charge }}</b>
      </button>
      <button
        v-if="avecBuild"
        type="button"
        class="valeur"
        :title="t('fiche.entete.ouvrir_budget')"
        data-test="entete-build"
        @click="emit('ouvrir', 'budget')"
      >
        <small>{{ t('fiche.entete.build') }}</small>
        <b :class="{ vide: budget.capex == null }">{{ build }}</b>
        <Pill
          v-if="budget.estime && budget.capex != null"
          :libelle="t('fiche.entete.estime')"
          couleur="attente"
          :title="t('fiche.entete.estime_aide')"
          data-test="entete-estime"
        />
      </button>
    </template>
  </span>
</template>

<style scoped>
.chiffrage { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.discret { color: var(--texte-secondaire); font-size: 0.8125rem; }
.valeur { display: inline-flex; align-items: baseline; gap: 0.4rem; padding: 0.15rem 0.7rem; border-radius: 999px; border: 1px solid var(--bordure-controle); background: var(--surface); color: var(--texte); cursor: pointer; font: inherit; }
.valeur:hover { border-color: var(--couleur-accent); }
small { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--texte-secondaire); }
b { font-size: 0.9375rem; font-weight: 700; }
b.vide { font-weight: 500; color: var(--texte-secondaire); }
</style>
