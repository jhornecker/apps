<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Les deux champs de datation d'un lot, sans envoi (`v-model`) : le trimestre (vide : « à la suite du précédent ») et l'équipe (saisie libre, équipes déjà
 * connues suggérées par le serveur). Partagés par l'édition sur place (`DatesLot`) et le formulaire du lot.
 */
const demarrage = defineModel<string>('demarrage', { required: true })
const equipe = defineModel<string>('equipe', { required: true })
defineProps<{ trimestres: readonly string[]; equipes: readonly string[]; desactive?: boolean }>()
const emit = defineEmits<{ valide: [champ: 'demarrage' | 'equipe'] }>()
const { t } = useI18n()
const base = useId()
const libelle = (q: string): string => t('lots.dates.trimestre_valeur', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
</script>

<template>
  <div class="champs">
    <label :for="`${base}-trim`">{{ t('lots.dates.trimestre') }}</label>
    <select
      :id="`${base}-trim`"
      v-model="demarrage"
      :disabled="desactive"
      @change="emit('valide', 'demarrage')"
    >
      <option value="">
        {{ t('lots.dates.a_la_suite') }}
      </option>
      <option
        v-for="q in trimestres"
        :key="q"
        :value="q"
      >
        {{ libelle(q) }}
      </option>
    </select>
    <label :for="`${base}-equipe`">{{ t('lots.dates.equipe') }}</label>
    <input
      :id="`${base}-equipe`"
      v-model="equipe"
      type="text"
      maxlength="60"
      :list="`${base}-equipes`"
      :disabled="desactive"
      :title="t('lots.dates.equipe_aide')"
      @change="emit('valide', 'equipe')"
    >
    <datalist :id="`${base}-equipes`">
      <option
        v-for="e in equipes"
        :key="e"
        :value="e"
      />
    </datalist>
  </div>
</template>

<style scoped>
.champs { display: grid; gap: 0.3rem; }
label { color: var(--texte-secondaire); font-size: 0.8125rem; }
select, input { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
</style>
