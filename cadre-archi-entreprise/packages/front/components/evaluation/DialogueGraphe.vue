<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import {
  cleLibre, CONFIANCES_GRAPHE, grapheAvec, MODES_ECHANGE, TYPES_ELEMENT,
  type EchangeGrapheApi, type ElementGrapheApi, type GrapheApi,
} from '~/utils/evaluation'

/**
 * Ajout ou modification d'un élément ou d'un échange du graphe (maquette 03) : le graphe lu, la partie remplacée, envoyé entier à
 * `modifierGraphe` ; le serveur revalide tout (clés, extrémités, bornes). La preuve existante est gardée.
 */
const props = defineProps<{ evaluation: string; graphe: GrapheApi; nature: 'element' | 'echange'; cle: string | null }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const element = props.nature === 'element' ? props.graphe.elements.find((e) => e.cle === props.cle) : undefined
const echange = props.nature === 'echange' ? props.graphe.echanges.find((e) => e.cle === props.cle) : undefined
const s = ref({
  type: element?.type ?? 'conteneur', nom: element?.nom ?? '', application: element?.application ?? '', description: element?.description ?? '',
  de: echange?.de ?? props.graphe.elements[0]?.cle ?? '', vers: echange?.vers ?? props.graphe.elements[1]?.cle ?? '', mode: echange?.mode ?? 'api_synchrone', libelle: echange?.libelle ?? '',
  confiance: (element ?? echange)?.confiance ?? '',
})
const titre = computed(() => t(props.nature === 'element' ? 'evaluation.ecran.elements.dialogue' : 'evaluation.ecran.echanges.dialogue'))
const vide = (v: string): string | null => (v.trim() === '' ? null : v.trim())
const enregistrer = async (): Promise<void> => {
  const v = s.value
  const confiance = v.confiance === '' ? null : v.confiance
  let graphe: GrapheApi
  if (props.nature === 'element') {
    const nouveau = { cle: element?.cle ?? cleLibre('el', props.graphe.elements.map((e) => e.cle)), type: v.type, nom: v.nom.trim(), application: vide(v.application), description: vide(v.description), preuve: element?.preuve ?? null, confiance } as ElementGrapheApi
    graphe = grapheAvec(props.graphe, { elements: element ? props.graphe.elements.map((e) => (e.cle === element.cle ? nouveau : e)) : [...props.graphe.elements, nouveau] })
  } else {
    const nouveau = { cle: echange?.cle ?? cleLibre('e', props.graphe.echanges.map((e) => e.cle)), de: v.de, vers: v.vers, mode: v.mode, libelle: v.libelle.trim(), preuve: echange?.preuve ?? null, confiance } as EchangeGrapheApi
    graphe = grapheAvec(props.graphe, { echanges: echange ? props.graphe.echanges.map((e) => (e.cle === echange.cle ? nouveau : e)) : [...props.graphe.echanges, nouveau] })
  }
  if (await executer(() => api.ecrire('commandes/modifierGraphe', 'POST', { id: props.evaluation, graphe }))) emit('enregistre')
}
</script>

<template>
  <Dialogue
    :titre="titre"
    soumettre
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <div class="champs">
      <template v-if="nature === 'element'">
        <label>{{ t('evaluation.ecran.elements.type') }}
          <select v-model="s.type">
            <option
              v-for="x in TYPES_ELEMENT"
              :key="x"
              :value="x"
            >{{ t(`evaluation.type_element.${x}`) }}</option>
          </select>
        </label>
        <label>{{ t('evaluation.ecran.elements.nom') }}
          <input
            v-model="s.nom"
            maxlength="200"
            required
          >
        </label>
        <div class="champ">
          <label for="graphe-application">{{ t('evaluation.ecran.elements.application') }}</label>
          <ReferenceRecherche
            id="graphe-application"
            v-model="s.application"
            :types="['application']"
          />
        </div>
        <label>{{ t('evaluation.ecran.elements.description') }}
          <input
            v-model="s.description"
            maxlength="500"
          >
        </label>
      </template>
      <template v-else>
        <label>{{ t('evaluation.ecran.echanges.de') }}
          <select v-model="s.de">
            <option
              v-for="e in graphe.elements"
              :key="e.cle"
              :value="e.cle"
            >{{ e.nom }}</option>
          </select>
        </label>
        <label>{{ t('evaluation.ecran.echanges.vers') }}
          <select v-model="s.vers">
            <option
              v-for="e in graphe.elements"
              :key="e.cle"
              :value="e.cle"
            >{{ e.nom }}</option>
          </select>
        </label>
        <label>{{ t('evaluation.ecran.echanges.mode') }}
          <select v-model="s.mode">
            <option
              v-for="m in MODES_ECHANGE"
              :key="m"
              :value="m"
            >{{ t(`evaluation.mode_echange.${m}`) }}</option>
          </select>
        </label>
        <label>{{ t('evaluation.ecran.echanges.libelle') }}
          <input
            v-model="s.libelle"
            maxlength="200"
            required
          >
        </label>
      </template>
      <label>{{ t('evaluation.ecran.confiance.titre') }}
        <select v-model="s.confiance">
          <option value="">{{ t('evaluation.ecran.confiance.aucune') }}</option>
          <option
            v-for="c in CONFIANCES_GRAPHE"
            :key="c"
            :value="c"
          >{{ t(`evaluation.confiance.${c}`) }}</option>
        </select>
      </label>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('evaluation.ecran.verdict.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ t('evaluation.ecran.verdict.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.75rem; }
label, .champ { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
input, select { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
