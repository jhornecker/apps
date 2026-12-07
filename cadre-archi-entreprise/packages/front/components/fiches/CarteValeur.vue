<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formaterMontantDevise } from '~/utils/budget'
import type { NiveauValeurApi } from '~/utils/valeur'

/**
 * Valeur et coût d'une initiative : les champs du chiffrage (coût de build et de run, nature, valeur attendue, horizon) et, depuis UX-E08-F03 (RG-OVA-07),
 * le niveau de valeur sur 5 rendu par l'aperçu serveur (« 3,5 / 5 (4 notes sur 4) ») avec un lien « Noter → » vers l'onglet Valeur. Un aperçu en échec affiche « Niveau indisponible », distinct de « Aucune note » (audit m5).
 */
type Valeur = { cout: { build: number; runAnnuel: number; devise: string } | null; nature: readonly string[]; valeurAttendue: string | null; horizonMois: number | null }
const props = defineProps<{ id: string; valeur: Valeur | undefined; version: string | null }>()
const { t, te, n } = useI18n()
const api = useApi()
const niveau = ref<NiveauValeurApi | null>(null)
const echec = ref(false)
const lire = async (): Promise<void> => {
  try {
    niveau.value = (await api.lire<{ niveau: NiveauValeurApi }>(`objets/${encodeURIComponent(props.id)}/valeur/apercu`)).niveau
    echec.value = false
  } catch {
    niveau.value = null
    echec.value = true
  }
}
onMounted(lire)
watch(() => [props.id, props.version], lire)
const montant = (v: number, devise: string): string => formaterMontantDevise(v, devise, n)
const natures = computed(() => (props.valeur?.nature ?? []).map((c) => (te(`priorisation.nature.${c}`) ? t(`priorisation.nature.${c}`) : c)).join(', '))
const texteNiveau = computed(() => {
  const v = niveau.value
  if (echec.value) return t('valeur.synthese.indisponible')
  if (v === null || v.valeur === null) return t('valeur.synthese.aucune')
  return t('valeur.synthese.detail', { valeur: n(v.valeur, 'decimal1'), notes: t('valeur.notes_sur', { n: v.comptees, total: v.total }, v.comptees) })
})
</script>

<template>
  <Carte :titre="t('scorecard.valeur.titre')">
    <template #action>
      <NuxtLink :to="{ query: { onglet: 'valeur' } }">
        {{ t('valeur.synthese.noter') }}
      </NuxtLink>
    </template>
    <dl class="attributs">
      <dt>{{ t('valeur.synthese.niveau') }}</dt>
      <dd :class="{ indisponible: echec }">
        {{ texteNiveau }}
      </dd>
      <template v-if="valeur?.cout">
        <dt>{{ t('scorecard.valeur.build') }}</dt>
        <dd>{{ montant(valeur.cout.build, valeur.cout.devise) }}</dd>
        <dt>{{ t('scorecard.valeur.run') }}</dt>
        <dd>{{ montant(valeur.cout.runAnnuel, valeur.cout.devise) }}</dd>
      </template>
      <template v-if="natures">
        <dt>{{ t('scorecard.valeur.nature') }}</dt>
        <dd>{{ natures }}</dd>
      </template>
      <template v-if="valeur?.valeurAttendue">
        <dt>{{ t('scorecard.valeur.attendue') }}</dt>
        <dd>{{ valeur.valeurAttendue }}</dd>
      </template>
      <template v-if="valeur?.horizonMois">
        <dt>{{ t('scorecard.valeur.horizon') }}</dt>
        <dd>{{ t('scorecard.valeur.horizon_mois', { n: valeur.horizonMois }) }}</dd>
      </template>
    </dl>
  </Carte>
</template>

<style scoped>
.attributs { display: grid; grid-template-columns: max-content 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; }
.indisponible { color: var(--texte-secondaire); font-style: italic; }
</style>
