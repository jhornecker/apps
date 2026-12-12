<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Démarrage de l'initiative en tête de l'onglet Lots (UX-E12-L2) : le même que dans la campagne et le planning ; le décaler décale les lots datés (règle du
 * serveur, qui relit ensuite). Hors `modifiable`, texte seul. « + Lot » vit ici.
 */
const props = defineProps<{ demarrage: string | null; modifiable: boolean; occupe: boolean; trimestres: readonly string[] }>()
const emit = defineEmits<{ definir: [demarrage: string | null]; ajouter: [] }>()
const { t } = useI18n()
const id = useId()
const libelle = (q: string): string => t('lots.dates.trimestre_valeur', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const changer = (e: Event): void => {
  const v = (e.target as HTMLSelectElement).value
  if (v !== (props.demarrage ?? '')) emit('definir', v === '' ? null : v)
}
</script>

<template>
  <div class="demarrage">
    <label :for="id">{{ t('lots.demarrage.titre') }}</label>
    <select
      v-if="modifiable"
      :id="id"
      :value="demarrage ?? ''"
      :disabled="occupe"
      @change="changer"
    >
      <option value="">
        {{ t('lots.demarrage.a_dater') }}
      </option>
      <option
        v-for="q in trimestres"
        :key="q"
        :value="q"
      >
        {{ libelle(q) }}
      </option>
    </select>
    <strong v-else>{{ demarrage ? libelle(demarrage) : t('lots.demarrage.a_dater') }}</strong>
    <span class="aide">{{ t('lots.demarrage.aide') }}</span>
    <BoutonPlus
      v-if="modifiable"
      :libelle="t('lots.action.ajouter')"
      @click="emit('ajouter')"
    />
  </div>
</template>

<style scoped>
.demarrage { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: center; }
label { color: var(--texte-secondaire); }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; flex: 1 1 14rem; }
</style>
