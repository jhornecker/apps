<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { GROUPES_CHOIX, texteEquipe, valeurDeChamp, TEXTE_NON_RECONNU, type ChoixEquipeApi, type EquipeLueApi } from '~/utils/equipes'

/**
 * Équipe de l'initiative, en tête de l'onglet Lots : ses lots en héritent, un lot peut en désigner une autre. Les équipes proposées (celles du portefeuille
 * d'abord, puis les transverses) et leurs groupes viennent du serveur, qui valide et fait foi ; hors `modifiable`, texte seul.
 */
const props = defineProps<{ equipe: EquipeLueApi | null; choix: readonly ChoixEquipeApi[]; modifiable: boolean; occupe: boolean }>()
const emit = defineEmits<{ definir: [code: string | null] }>()
const { t } = useI18n()
const id = useId()
const parGroupe = computed(() => GROUPES_CHOIX.map((g) => ({ groupe: g, equipes: props.choix.filter((c) => c.groupe === g) })).filter((x) => x.equipes.length > 0))
const actuelle = computed(() => valeurDeChamp(props.equipe))
const desactivee = computed(() => {
  const e = props.equipe
  return e?.genre === 'declaree' && !props.choix.some((c) => c.code === e.code) ? e : null
})
const changer = (e: Event): void => {
  const v = (e.target as HTMLSelectElement).value
  if (v !== actuelle.value && v !== TEXTE_NON_RECONNU) emit('definir', v === '' ? null : v)
}
</script>

<template>
  <div class="equipe">
    <label :for="id">{{ t('lots.equipe_initiative.titre') }}</label>
    <select
      v-if="modifiable"
      :id="id"
      :value="actuelle"
      :disabled="occupe"
      @change="changer"
    >
      <option value="">
        {{ t('lots.equipe_initiative.aucune') }}
      </option>
      <option
        v-if="equipe?.genre === 'non_reconnue'"
        :value="TEXTE_NON_RECONNU"
      >
        {{ t('lots.dates.equipe_non_reconnue_option', { texte: equipe.texte }) }}
      </option>
      <option
        v-if="desactivee"
        :value="desactivee.code"
      >
        {{ t('lots.dates.equipe_desactivee', { equipe: desactivee.libelle }) }}
      </option>
      <optgroup
        v-for="g in parGroupe"
        :key="g.groupe"
        :label="t(`lots.dates.groupe.${g.groupe}`)"
      >
        <option
          v-for="e in g.equipes"
          :key="e.code"
          :value="e.code"
        >
          {{ e.libelle }}
        </option>
      </optgroup>
    </select>
    <strong v-else>{{ equipe ? texteEquipe(equipe) : t('lots.equipe_initiative.aucune') }}</strong>
    <span class="aide">{{ t('lots.equipe_initiative.aide') }}</span>
  </div>
</template>

<style scoped>
.equipe { margin-top: 0.6rem; display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: center; }
label { color: var(--texte-secondaire); }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); max-width: 100%; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; flex: 1 1 14rem; }
</style>
