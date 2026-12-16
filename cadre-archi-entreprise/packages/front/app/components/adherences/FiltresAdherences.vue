<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import GroupeCases from '~/components/socle/GroupeCases.vue'
import { FILTRES_VIDES, nomPortefeuille, type Filtres, type Mode } from '~/utils/adherences'
import { PRIORITES } from '~/utils/priorisation'

/**
 * Filtres de la matrice. Portefeuilles, origines et statuts sont envoyés au serveur (la matrice reste carrée) ; le seuil de score et la
 * période ne changent que l'affichage. Les priorités (L4-E05) sont envoyées au serveur : cocher P1 seul réduit la matrice aux P1.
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
    <GroupeCases
      v-if="choixPortefeuilles.length > 0"
      :legende="t('adherences.filtre_portefeuilles')"
      :choix="choixPortefeuilles.map((p) => ({ valeur: p, libelle: nomPortefeuille(p) }))"
      :model-value="portefeuilles"
      @update:model-value="emit('update:portefeuilles', $event)"
    />
    <GroupeCases
      v-if="choixOrigines.length > 0"
      :legende="t('adherences.filtre_origines')"
      :choix="choixOrigines.map((o) => ({ valeur: o, libelle: o }))"
      :model-value="origines"
      @update:model-value="emit('update:origines', $event)"
    />
    <GroupeCases
      :legende="t('adherences.filtre_priorites')"
      :choix="PRIORITES.map((p) => ({ valeur: p, libelle: t(`adherences.priorite.${p}`) }))"
      :model-value="priorites"
      @update:model-value="emit('update:priorites', $event)"
    />
    <GroupeCases
      :legende="t('adherences.filtre_statuts')"
      :choix="choixStatuts.map((s) => ({ valeur: s, libelle: libelleStatut(s) }))"
      :model-value="statuts"
      @update:model-value="emit('update:statuts', $event)"
    />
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
/* Une colonne par catégorie, légendes au-dessus, cases en pile : on survole les filtres d'un coup d'œil. */
.filtres { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr)); gap: 1.4rem 2.25rem; align-items: start; }
fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 0.45rem; align-content: start; min-width: 0; }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
legend { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); padding: 0; margin-bottom: 0.55rem; }
label { display: inline-flex; gap: 0.5rem; align-items: center; font-size: 0.9rem; }
.mode { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; }
.mode legend { width: 100%; }
fieldset.ligne { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem 1.5rem; padding-top: 1rem; border-top: 1px solid var(--bordure); }
fieldset.ligne label { display: grid; gap: 0.3rem; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); }
@media (max-width: 56.25rem) { fieldset.ligne label { grid-template-columns: minmax(0, 1fr); } }
input[type='text'], input[type='number'] { width: 7rem; padding: 0.4rem 0.6rem; font: inherit; font-size: 0.9rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input[type='number'] { width: 5rem; }
.lien { margin-left: auto; }
</style>
