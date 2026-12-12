<script setup lang="ts">
import IconeExport from '~/components/socle/IconeExport.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Accordeon from '~/components/socle/Accordeon.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { messageErreur } from '~/utils/erreurs'
import { trimestreDeReference } from '~/utils/equipes'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import type { LectureExerciceApi } from '~/utils/budget'
import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'

/**
 * Récapitulatif compact par portefeuille (PNG 04) : le retenu (Arbitrage) ou l'atterrissage (Suivi), l'enveloppe et le voyant enveloppe / staffing, en lecture seule.
 * Les chiffres viennent de `GET .../syntheses-campagnes` et le voyant de `GET /equipes/ecart` : rien n'est calculé ici. Un signal, jamais une limite.
 */
const props = defineProps<{ exercice: string; annee: number; mode: 'arbitrage' | 'suivi'; libelle: (code: string) => string }>()
const { t, te } = useI18n()
const api = useApi()
const { formaterMontantK: formaterK } = useFormatBudget()
const { lignes: ecarts, charger: chargerEcart } = useEcartEquipes()
const syntheses = ref<SynthesesCampagnesApi | undefined>(undefined)
// Arbitrage : même source que les cartes de la page (« retenu + projeté » de l'exercice, par portefeuille), pas le retenu des seules campagnes de période.
const demandes = ref<Readonly<Record<string, number>>>({})
const trimestre = computed(() => trimestreDeReference(props.annee))
const charger = async (): Promise<void> => {
  try {
    syntheses.value = await api.lire<SynthesesCampagnesApi>(`budget/exercices/${encodeURIComponent(props.exercice)}/syntheses-campagnes`)
  } catch {
    syntheses.value = undefined
  }
  try {
    const l = await api.lire<LectureExerciceApi>(`budget/exercices/${encodeURIComponent(props.exercice)}`)
    demandes.value = Object.fromEntries(Object.entries(l.complements.portefeuilles).map(([code, v]) => [code, v.demande]))
  } catch {
    demandes.value = {}
  }
  await chargerEcart(trimestre.value)
}
onMounted(charger)

// Export pptx de la slide « coût par équipe » du trimestre de référence : le serveur rend la même lecture que le voyant ; rien n'est stocké.
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
const exporter = (): Promise<void> => lancerExport('exporterSlideCoutEquipes', { trimestre: trimestre.value })
const exporterBudget = (): Promise<void> => lancerExport('exporterSlideBudget', { exercice: props.exercice })
const lancerExport = async (commande: string, corps: Record<string, string>): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    const f = await api.ecrire<{ nom: string; type: string; contenuBase64: string }>(`commandes/${commande}`, 'POST', corps)
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    info.value = t('budget.recap.export_fait', { nom: f.nom })
  } catch (e) {
    erreur.value = messageErreur(e, t, te)
  } finally {
    occupe.value = false
  }
}
// Résumé de l'accordéon replié : un décompte lu sur le statut annuel que le serveur donne, rien n'est recalculé.
const resume = computed(() => {
  const n = lignes.value.length
  const depassements = lignes.value.filter((l) => ecarts.value.get(l.portefeuille)?.statutAnnuel === 'depassement').length
  return t(depassements === 0 ? 'budget.recap.resume_sans_depassement' : 'budget.recap.resume', { n, depassements }, n)
})
watch(() => props.exercice, () => void charger())
const colonnes = computed<Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('budget.param.portefeuille'), tri: false, filtre: false, entete: true },
  { cle: 'valeur', libelle: t(`budget.recap.${props.mode}`), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'enveloppe', libelle: t('budget.param.enveloppe'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'voyant', libelle: t('budget.exercice_budgetaire.colonne.voyant'), tri: false, filtre: false },
])
const lignes = computed(() => (syntheses.value?.portefeuilles ?? []).map((p) => ({ portefeuille: p.portefeuille, valeur: props.mode === 'arbitrage' ? (demandes.value[p.portefeuille] ?? null) : p.atterrissage, enveloppe: p.enveloppe })))
</script>

<template>
  <Accordeon
    v-if="syntheses"
    class="recap"
    :titre="t(`budget.recap.titre_${mode}`)"
    :resume="resume"
    data-testid="recap-accordeon"
  >
    <p class="export">
      <button
        type="button"
        class="bouton-export"
        :title="t('budget.recap.exporter_slide_budget')"
        :aria-label="t('budget.recap.exporter_slide_budget')"
        :disabled="occupe"
        data-testid="exporter-slide-budget"
        @click="exporterBudget"
      >
        <IconeExport />
        {{ occupe ? t('budget.recap.export_en_cours') : t('budget.recap.slide_budget_court') }}
      </button>
      <button
        v-if="mode === 'suivi'"
        type="button"
        class="bouton-export"
        :title="t('budget.recap.exporter_slide')"
        :aria-label="t('budget.recap.exporter_slide')"
        :disabled="occupe"
        data-testid="exporter-slide-cout-equipes"
        @click="exporter"
      >
        <IconeExport />
        {{ occupe ? t('budget.recap.export_en_cours') : t('budget.recap.slide_cout_court') }}
      </button>
      <span
        v-if="info"
        role="status"
      > {{ info }}</span>
      <span
        v-if="erreur"
        role="alert"
      > {{ erreur }}</span>
    </p>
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
  </Accordeon>
</template>

<style scoped>
.recap { flex: none; }
.export { margin: 0.6rem 1rem; font-size: 0.9rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.recap :deep(table) { margin: 0 1rem 0.8rem; width: calc(100% - 2rem); }
</style>
