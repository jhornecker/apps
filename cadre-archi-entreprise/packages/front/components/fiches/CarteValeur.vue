<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formaterMontantDevise } from '~/utils/budget'

/** Valeur et coût d'une initiative : les champs du chiffrage (coût de build et de run, nature, valeur attendue, horizon), jusque-là absents de l'écran. */
type Valeur = { cout: { build: number; runAnnuel: number; devise: string } | null; nature: readonly string[]; valeurAttendue: string | null; horizonMois: number | null }
const props = defineProps<{ valeur: Valeur | undefined }>()
const { t, te, n } = useI18n()
const montant = (v: number, devise: string): string => formaterMontantDevise(v, devise, n)
const natures = computed(() => (props.valeur?.nature ?? []).map((c) => (te(`priorisation.nature.${c}`) ? t(`priorisation.nature.${c}`) : c)).join(', '))
const renseignee = computed(() => props.valeur !== undefined && (props.valeur.cout !== null || props.valeur.nature.length > 0 || props.valeur.valeurAttendue !== null || props.valeur.horizonMois !== null))
</script>

<template>
  <Carte
    v-if="renseignee && valeur"
    :titre="t('scorecard.valeur.titre')"
  >
    <dl class="attributs">
      <template v-if="valeur.cout">
        <dt>{{ t('scorecard.valeur.build') }}</dt>
        <dd>{{ montant(valeur.cout.build, valeur.cout.devise) }}</dd>
        <dt>{{ t('scorecard.valeur.run') }}</dt>
        <dd>{{ montant(valeur.cout.runAnnuel, valeur.cout.devise) }}</dd>
      </template>
      <template v-if="natures">
        <dt>{{ t('scorecard.valeur.nature') }}</dt>
        <dd>{{ natures }}</dd>
      </template>
      <template v-if="valeur.valeurAttendue">
        <dt>{{ t('scorecard.valeur.attendue') }}</dt>
        <dd>{{ valeur.valeurAttendue }}</dd>
      </template>
      <template v-if="valeur.horizonMois">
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
</style>
