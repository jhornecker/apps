<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { useApiRoadmap } from '~/api/roadmap'
import IconeExport from '~/components/socle/IconeExport.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Accordeon from '~/components/socle/Accordeon.vue'
import EnteteBudget from '~/components/budget/EnteteBudget.vue'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { messageErreur } from '~/utils/erreurs'
import { trimestreDeReference } from '~/utils/equipes'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import type { FichierExporteApi } from '~/api/notation.types'
import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'

/**
 * Récapitulatif compact par portefeuille (PNG 04) : le retenu (Arbitrage) ou l'atterrissage (Suivi), l'enveloppe et le voyant enveloppe / staffing, en lecture seule.
 * Les chiffres viennent de `GET .../syntheses-campagnes` et le voyant de `GET /equipes/ecart` : rien n'est calculé ici. Un signal, jamais une limite.
 */
const props = defineProps<{ exercice: string; annee: number; mode: 'arbitrage' | 'suivi'; libelle: (code: string) => string }>()
const { t, te } = useI18n()
const api = useApiBudget()
const apiRoadmap = useApiRoadmap()
const { formaterMontantK: formaterK } = useFormatBudget()
const { lignes: ecarts, charger: chargerEcart } = useEcartEquipes()
const syntheses = ref<SynthesesCampagnesApi | undefined>(undefined)
const trimestre = computed(() => trimestreDeReference(props.annee))
const charger = async (): Promise<void> => {
  try {
    syntheses.value = await api.lireSynthesesCampagnes({ exercice: props.exercice })
  } catch {
    syntheses.value = undefined
  }
  await chargerEcart(trimestre.value)
}
onMounted(charger)

// Export pptx de la slide « coût par équipe » du trimestre de référence : le serveur rend la même lecture que le voyant ; rien n'est stocké.
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
const exporter = (): Promise<void> => lancerExport(() => apiRoadmap.exporterSlideCoutEquipes({ trimestre: trimestre.value }))
const exporterBudget = (): Promise<void> => lancerExport(() => apiRoadmap.exporterSlideBudget({ exercice: props.exercice }))
const lancerExport = async (demander: () => Promise<FichierExporteApi>): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    const f = await demander()
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    info.value = t('budget.recap.export_fait', { nom: f.nom })
  } catch (e) {
    erreur.value = messageErreur(e, t, te)
  } finally {
    occupe.value = false
  }
}
// Résumé de l'accordéon replié : lu sur la synthèse budgétaire du serveur (la même que le bandeau de l'arbitrage), rien n'est recalculé ici.
const resume = computed(() => {
  const n = syntheses.value?.portefeuilles.length ?? 0
  // Suivi (A6) : le titre lit l'ATTERRISSAGE, comme les lignes du tableau : un portefeuille dont l'atterrissage dépasse son enveloppe est en dépassement.
  if (props.mode === 'suivi') {
    const s = syntheses.value
    const enDepassement = (s?.portefeuilles ?? []).filter((p) => p.enveloppe !== null && (p.ecartAtterrissage ?? 0) > 0).length
    const ecart = s?.atterrissage?.ecart ?? null
    if (ecart !== null && ecart > 0) return t('budget.recap.resume_depassement_global', { n, depassements: enDepassement, montant: formaterK(ecart) }, n)
    return t(enDepassement === 0 ? 'budget.recap.resume_sans_depassement' : 'budget.recap.resume', { n, depassements: enDepassement }, n)
  }
  const b = syntheses.value?.budget
  const depassements = b?.portefeuillesEnDepassement ?? 0
  if (b?.ecart.etat === 'depasse') return t('budget.recap.resume_depassement_global', { n, depassements, montant: formaterK(b.ecart.depassement) }, n)
  // A6 : même en Arbitrage, un atterrissage de l'exercice au-dessus du disponible (le « +41 » du bandeau) interdit de dire « aucun dépassement ».
  const att = syntheses.value?.atterrissage?.ecart ?? null
  if (att !== null && att > 0) {
    const enDepassementAtt = (syntheses.value?.portefeuilles ?? []).filter((p) => p.enveloppe !== null && (p.ecartAtterrissage ?? 0) > 0).length
    return t('budget.recap.resume_depassement_global', { n, depassements: Math.max(depassements, enDepassementAtt), montant: formaterK(att) }, n)
  }
  return t(depassements === 0 ? 'budget.recap.resume_sans_depassement' : 'budget.recap.resume', { n, depassements }, n)
})
watch(() => props.exercice, () => void charger())
</script>

<template>
  <div
    v-if="syntheses"
    class="recap-bloc"
  >
    <!-- Les exports et leur message restent hors du volet : replié, le récapitulatif ne cache ni les boutons ni leur résultat (régression signalée par le test Haiku). -->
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
    <Accordeon
      class="recap"
      :titre="t(`budget.recap.titre_${mode}`)"
      :resume="resume"
      data-testid="recap-accordeon"
    >
      <div
        class="lignes-recap"
        data-testid="recap-voyants"
      >
        <EnteteBudget
          v-for="c in (syntheses.budget?.portefeuilles ?? [])"
          :key="c.portefeuille"
          :entete="c.entete"
          :nom="libelle(c.portefeuille)"
          data-testid="recap-ligne"
        >
          <PastilleEcartEquipes
            annuel
            :ligne="ecarts.get(c.portefeuille)"
            :trimestre="trimestre"
          />
        </EnteteBudget>
      </div>
    </Accordeon>
  </div>
</template>

<style scoped>
.recap-bloc { display: grid; min-width: 0; }
.recap-bloc :deep(.bouton-export) { max-width: 100%; white-space: normal; text-align: left; }
.recap { flex: none; }
.export { margin: 0.6rem 1rem; max-width: calc(100% - 2rem); font-size: 0.9rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.lignes-recap { margin: 0 1rem 0.8rem; }
</style>
