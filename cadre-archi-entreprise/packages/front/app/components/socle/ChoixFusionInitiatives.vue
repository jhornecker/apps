<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CarteInitiative } from '~/composables/useCartesInitiatives'
import { useFormat } from '~/composables/useFormat'

/** « C'est la même » : quelle initiative reste, puis quelle valeur garder pour le budget et la date (jamais additionnés). Les choix sont des identifiants du couple. */
defineProps<{ ids: readonly string[]; cartes: Readonly<Record<string, CarteInitiative>> }>()
const garde = defineModel<string>('garde', { required: true })
const budget = defineModel<string>('budget', { required: true })
const date = defineModel<string>('date', { required: true })
const { t } = useI18n()
const { nombre, echeance } = useFormat()
const NBSP = ' '
const kEuros = (n: number | null | undefined): string => (n === null || n === undefined ? t('rapprochement.initiatives.non_renseigne') : `${nombre(Math.round(n / 1000))}${NBSP}k€`)
const dateTexte = (d: string | null | undefined): string => (d === null || d === undefined ? t('rapprochement.initiatives.non_renseigne') : echeance(d))
</script>

<template>
  <div class="fusion">
    <fieldset>
      <legend>{{ t('rapprochement.initiatives.garder') }}</legend>
      <label
        v-for="id in ids"
        :key="id"
      >
        <input
          v-model="garde"
          type="radio"
          name="garde"
          :value="id"
        > {{ id }} · {{ cartes[id]?.titre }}
      </label>
    </fieldset>
    <p class="note">
      {{ t('rapprochement.initiatives.choisir_valeurs') }}
    </p>
    <fieldset>
      <legend>{{ t('rapprochement.initiatives.valeur_budget') }}</legend>
      <label
        v-for="id in ids"
        :key="id"
      >
        <input
          v-model="budget"
          type="radio"
          name="budget"
          :value="id"
        > {{ t('rapprochement.initiatives.de', { valeur: kEuros(cartes[id]?.budget), id }) }}
      </label>
    </fieldset>
    <fieldset>
      <legend>{{ t('rapprochement.initiatives.valeur_date') }}</legend>
      <label
        v-for="id in ids"
        :key="id"
      >
        <input
          v-model="date"
          type="radio"
          name="date"
          :value="id"
        > {{ t('rapprochement.initiatives.de', { valeur: dateTexte(cartes[id]?.date), id }) }}
      </label>
    </fieldset>
  </div>
</template>

<style scoped>
.fusion { display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .fusion { grid-template-columns: minmax(0, 1fr); } }
.note { margin: 0.15rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
fieldset { display: grid; gap: 0.4rem; margin: 0; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
legend { font-weight: 600; font-size: 0.88rem; padding: 0 0.3rem; }
fieldset label { display: flex; gap: 0.5rem; align-items: center; }
</style>
