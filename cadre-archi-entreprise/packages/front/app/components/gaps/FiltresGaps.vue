<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import GroupeCases from '~/components/socle/GroupeCases.vue'
import { nomPortefeuille } from '~/utils/adherences'
import { PRIORITES } from '~/utils/priorisation'

/**
 * Filtres des colonnes (mêmes catégories que ceux des adhérences) : portefeuille, statut et priorité de l'initiative. Ils sont envoyés au
 * serveur, qui rend les colonnes déjà filtrées ; ce composant ne fait aucun calcul.
 */
const props = defineProps<{ portefeuilles: readonly string[]; statuts: readonly string[]; priorites: readonly string[]; choixPortefeuilles: readonly string[]; choixStatuts: readonly string[] }>()
const emit = defineEmits<{ 'update:portefeuilles': [string[]]; 'update:statuts': [string[]]; 'update:priorites': [string[]] }>()
const { t, te } = useI18n()
const libelleStatut = (s: string): string => (te(`statut.initiative.${s}`) ? t(`statut.initiative.${s}`) : s)
const reinitialiser = (): void => {
  emit('update:portefeuilles', [])
  emit('update:statuts', [])
  emit('update:priorites', [])
}
const nb = (): number => props.portefeuilles.length + props.statuts.length + props.priorites.length
</script>

<template>
  <form
    class="filtres"
    :aria-label="t('matrice.filtres')"
    @submit.prevent
  >
    <GroupeCases
      v-if="choixPortefeuilles.length > 0"
      :legende="t('matrice.filtre_portefeuilles')"
      :choix="choixPortefeuilles.map((p) => ({ valeur: p, libelle: nomPortefeuille(p) }))"
      :model-value="portefeuilles"
      @update:model-value="emit('update:portefeuilles', $event)"
    />
    <GroupeCases
      :legende="t('matrice.filtre_priorites')"
      :choix="PRIORITES.map((p) => ({ valeur: p, libelle: t(`adherences.priorite.${p}`) }))"
      :model-value="priorites"
      @update:model-value="emit('update:priorites', $event)"
    />
    <GroupeCases
      :legende="t('matrice.filtre_statuts')"
      :choix="choixStatuts.map((s) => ({ valeur: s, libelle: libelleStatut(s) }))"
      :model-value="statuts"
      @update:model-value="emit('update:statuts', $event)"
    />
    <fieldset class="ligne">
      <button
        type="button"
        class="lien"
        :disabled="nb() === 0"
        @click="reinitialiser"
      >
        {{ t('matrice.filtre_reinitialiser') }}
      </button>
    </fieldset>
  </form>
</template>

<style scoped>
.filtres { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr)); gap: 1.4rem 2.25rem; align-items: start; }
fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 0.45rem; align-content: start; min-width: 0; }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
legend { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); padding: 0; margin-bottom: 0.55rem; }
label { display: inline-flex; gap: 0.5rem; align-items: center; min-height: 1.75rem; font-size: 0.9rem; }
input[type='checkbox'] { width: 1.5rem; height: 1.5rem; margin: 0; flex: none; }
fieldset.ligne { grid-column: 1 / -1; display: flex; padding-top: 0.8rem; border-top: 1px solid var(--bordure); }
.lien { margin-left: auto; min-height: 1.75rem; }
</style>
