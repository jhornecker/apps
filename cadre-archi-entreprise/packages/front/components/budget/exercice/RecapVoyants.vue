<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { trimestreDeReference } from '~/utils/equipes'
import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'

/**
 * Récapitulatif compact par portefeuille (PNG 04) : le retenu (Arbitrage) ou l'atterrissage (Suivi), l'enveloppe et le voyant enveloppe / staffing, en lecture seule.
 * Les chiffres viennent de `GET .../syntheses-campagnes` et le voyant de `GET /equipes/ecart` : rien n'est calculé ici. Un signal, jamais une limite.
 */
const props = defineProps<{ exercice: string; annee: number; mode: 'arbitrage' | 'suivi'; libelle: (code: string) => string }>()
const { t } = useI18n()
const api = useApi()
const { formaterK } = useFormatBudget()
const { lignes: ecarts, charger: chargerEcart } = useEcartEquipes()
const syntheses = ref<SynthesesCampagnesApi | undefined>(undefined)
const trimestre = computed(() => trimestreDeReference(props.annee))
const charger = async (): Promise<void> => {
  try {
    syntheses.value = await api.lire<SynthesesCampagnesApi>(`budget/exercices/${encodeURIComponent(props.exercice)}/syntheses-campagnes`)
  } catch {
    syntheses.value = undefined
  }
  await chargerEcart(trimestre.value)
}
onMounted(charger)
watch(() => props.exercice, () => void charger())
const colonnes = computed<Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('budget.param.portefeuille'), tri: false, filtre: false, entete: true },
  { cle: 'valeur', libelle: t(`budget.recap.${props.mode}`), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'enveloppe', libelle: t('budget.param.enveloppe'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'voyant', libelle: t('budget.exercice_budgetaire.colonne.voyant'), tri: false, filtre: false },
])
const lignes = computed(() => (syntheses.value?.portefeuilles ?? []).map((p) => ({ portefeuille: p.portefeuille, valeur: props.mode === 'arbitrage' ? p.retenu : p.atterrissage, enveloppe: p.enveloppe })))
</script>

<template>
  <section
    v-if="syntheses"
    class="recap"
  >
    <h3>{{ t(`budget.recap.titre_${mode}`) }}</h3>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="portefeuille"
      dense
      data-testid="recap-voyants"
    >
      <template #cell-portefeuille="{ ligne }">
        {{ libelle(ligne['portefeuille'] as string) }}
      </template>
      <template #cell-valeur="{ ligne }">
        {{ ligne['valeur'] === null ? t('socle.cellule.vide') : formaterK(ligne['valeur'] as number) }}
      </template>
      <template #cell-enveloppe="{ ligne }">
        {{ ligne['enveloppe'] === null ? t('socle.cellule.vide') : formaterK(ligne['enveloppe'] as number) }}
      </template>
      <template #cell-voyant="{ ligne }">
        <PastilleEcartEquipes
          annuel
          :ligne="ecarts.get(ligne['portefeuille'] as string)"
          :trimestre="trimestre"
        />
      </template>
    </Tableau>
  </section>
</template>

<style scoped>
.recap { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.9rem 1.1rem; }
h3 { margin: 0 0 0.6rem; font-size: 1rem; }
</style>
