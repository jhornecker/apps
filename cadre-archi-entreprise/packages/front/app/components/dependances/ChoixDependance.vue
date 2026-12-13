<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useApiRoadmap } from '~/api/roadmap'
import { useI18n } from 'vue-i18n'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'

/**
 * Choix de la cible d'une dépendance, commun aux trois formulaires qui en déclarent une (dépendance, lot, ajout rapide depuis la carte) :
 * on cherche une initiative (jamais un ID tapé de mémoire), puis, si on veut, l'un de ses lots (sinon la dépendance vise l'initiative
 * entière). `initiative` et `lot` sont les deux valeurs choisies ; l'appelant retient `lot` s'il est rempli, sinon `initiative`.
 * `exclure` écarte un lot de la liste (le lot en cours d'édition) ; `lotInitial` présélectionne un lot une fois ceux de l'initiative lus.
 * Plusieurs racines : les libellés et champs prennent la grille du formulaire qui les contient.
 */
const props = defineProps<{ libelle: string; exclure?: string | undefined; lotInitial?: string | undefined }>()
const initiative = defineModel<string>('initiative', { required: true })
const lot = defineModel<string>('lot', { required: true })
const { t } = useI18n()
const api = useApiRoadmap()
const base = useId()
const lots = ref<readonly { id: string; titre: string }[]>([])
const estInitiative = computed(() => /^INI-\d+$/.test(initiative.value))

watch(initiative, async (id) => {
  lot.value = ''
  lots.value = []
  if (!/^INI-\d+$/.test(id)) return
  try {
    const liste = await api.listerLots({ initiative: id })
    lots.value = liste.filter((l) => l.id !== props.exclure)
    if (props.lotInitial !== undefined && /-L\d+$/.test(props.lotInitial) && props.lotInitial.startsWith(`${id}-L`)) lot.value = props.lotInitial
  } catch {
    lots.value = []
  }
}, { immediate: true })
</script>

<template>
  <label :for="`${base}-ini`">{{ libelle }}</label>
  <ReferenceRecherche
    :id="`${base}-ini`"
    v-model="initiative"
    :types="['initiative']"
  />
  <template v-if="estInitiative">
    <label :for="`${base}-lot`">{{ t('lots.formulaire.dependance_cible') }}</label>
    <select
      :id="`${base}-lot`"
      v-model="lot"
    >
      <option value="">
        {{ t('lots.formulaire.dependance_entiere') }}
      </option>
      <option
        v-for="o in lots"
        :key="o.id"
        :value="o.id"
      >
        {{ o.id }} · {{ o.titre }}
      </option>
    </select>
  </template>
</template>

<style scoped>
select { font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
</style>
