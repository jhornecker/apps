<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { FILTRES_VIDES, type Filtres, type Mode } from '~/utils/adherences'
import { PRIORITES } from '~/utils/priorisation'

/**
 * Filtres de la matrice. Portefeuilles, origines et statuts sont envoyés au serveur (la matrice reste carrée) ; le seuil de score, la
 * période et « non qualifiées seulement » ne changent que l'affichage. Les priorités (L4-E05) sont envoyées au serveur : cocher P1 seul réduit la matrice aux P1.
 */
const props = defineProps<{
  portefeuilles: readonly string[]
  origines: readonly string[]
  statuts: readonly string[]
  priorites: readonly string[]
  choixPortefeuilles: readonly string[]
  choixOrigines: readonly string[]
  choixStatuts: readonly string[]
  filtres: Filtres
  mode: Mode
  seuil: number
}>()
const emit = defineEmits<{
  'update:portefeuilles': [string[]]
  'update:origines': [string[]]
  'update:statuts': [string[]]
  'update:priorites': [string[]]
  'update:filtres': [Filtres]
  'update:mode': [Mode]
}>()
const { t, te } = useI18n()

const basculer = (liste: readonly string[], valeur: string): string[] => (liste.includes(valeur) ? liste.filter((v) => v !== valeur) : [...liste, valeur])
const libelleStatut = (s: string): string => (te(`statut.initiative.${s}`) ? t(`statut.initiative.${s}`) : s)
const changer = (champ: Partial<Filtres>): void => emit('update:filtres', { ...props.filtres, ...champ })
const reinitialiser = (): void => {
  emit('update:portefeuilles', [])
  emit('update:origines', [])
  emit('update:statuts', [])
  emit('update:priorites', [])
  emit('update:filtres', { ...FILTRES_VIDES })
}
</script>

<template>
  <form
    class="filtres"
    :aria-label="t('adherences.filtres')"
    @submit.prevent
  >
    <fieldset class="mode">
      <legend>{{ t('adherences.mode') }}</legend>
      <label><input
        type="radio"
        name="mode"
        value="initiatives"
        :checked="mode === 'initiatives'"
        @change="emit('update:mode', 'initiatives')"
      > {{ t('adherences.mode_initiatives') }}</label>
      <label><input
        type="radio"
        name="mode"
        value="lots"
        :checked="mode === 'lots'"
        @change="emit('update:mode', 'lots')"
      > {{ t('adherences.mode_lots') }}</label>
    </fieldset>
    <fieldset v-if="choixPortefeuilles.length > 0">
      <legend>{{ t('adherences.filtre_portefeuilles') }}</legend>
      <label
        v-for="p in choixPortefeuilles"
        :key="p"
      ><input
        type="checkbox"
        :checked="portefeuilles.includes(p)"
        @change="emit('update:portefeuilles', basculer(portefeuilles, p))"
      > {{ p }}</label>
    </fieldset>
    <fieldset v-if="choixOrigines.length > 0">
      <legend>{{ t('adherences.filtre_origines') }}</legend>
      <label
        v-for="o in choixOrigines"
        :key="o"
      ><input
        type="checkbox"
        :checked="origines.includes(o)"
        @change="emit('update:origines', basculer(origines, o))"
      > {{ o }}</label>
    </fieldset>
    <fieldset>
      <legend>{{ t('adherences.filtre_priorites') }}</legend>
      <label
        v-for="p in PRIORITES"
        :key="p"
      ><input
        type="checkbox"
        :checked="priorites.includes(p)"
        @change="emit('update:priorites', basculer(priorites, p))"
      > {{ t(`priorisation.court.${p}`) }}</label>
    </fieldset>
    <fieldset>
      <legend>{{ t('adherences.filtre_statuts') }}</legend>
      <label
        v-for="s in choixStatuts"
        :key="s"
      ><input
        type="checkbox"
        :checked="statuts.includes(s)"
        @change="emit('update:statuts', basculer(statuts, s))"
      > {{ libelleStatut(s) }}</label>
    </fieldset>
    <fieldset class="ligne">
      <label>{{ t('adherences.filtre_periode_de') }}
        <input
          type="text"
          inputmode="text"
          :placeholder="t('adherences.exemple_debut')"
          :value="filtres.de"
          @input="changer({ de: ($event.target as HTMLInputElement).value.trim() })"
        ></label>
      <label>{{ t('adherences.filtre_periode_a') }}
        <input
          type="text"
          :placeholder="t('adherences.exemple_fin')"
          :value="filtres.a"
          @input="changer({ a: ($event.target as HTMLInputElement).value.trim() })"
        ></label>
      <label>{{ t('adherences.filtre_seuil') }}
        <input
          type="number"
          :min="seuil"
          max="100"
          :value="filtres.seuil"
          @input="changer({ seuil: Math.max(seuil, Number(($event.target as HTMLInputElement).value) || 0) })"
        ></label>
      <label><input
        type="checkbox"
        :checked="filtres.nonQualifieesSeulement"
        @change="changer({ nonQualifieesSeulement: ($event.target as HTMLInputElement).checked })"
      > {{ t('adherences.filtre_non_qualifiees') }}</label>
      <button
        type="button"
        class="lien"
        @click="reinitialiser"
      >
        {{ t('adherences.filtre_reinitialiser') }}
      </button>
    </fieldset>
  </form>
</template>

<style scoped>
.filtres { display: flex; flex-wrap: wrap; gap: 0.75rem 1.5rem; align-items: flex-start; }
fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.25rem 0.9rem; align-items: center; }
legend { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--texte-secondaire); padding: 0; margin-bottom: 0.2rem; }
label { display: inline-flex; gap: 0.35rem; align-items: center; font-size: 0.875rem; }
input[type='text'], input[type='number'] { width: 6.5rem; padding: 0.25rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input[type='number'] { width: 4rem; }
.lien { background: none; border: 0; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; padding: 0; }
</style>
