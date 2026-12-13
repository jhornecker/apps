<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import DialogueGraphe from '~/components/evaluation/DialogueGraphe.vue'
import PastilleConfiance from '~/components/evaluation/PastilleConfiance.vue'
import PreuveEvaluation from '~/components/evaluation/PreuveEvaluation.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { Colonne } from '~/components/socle/Tableau.vue'
import { grapheAvec, MODES_ECHANGE, type EchangeGrapheApi, type ElementGrapheApi, type LectureEvaluationApi } from '~/utils/evaluation'

/** Éléments ou échanges du graphe (maquette 03) : tableau, preuve en infobulle, confiance ; « + Ajouter », Modifier, Retirer. */
const props = defineProps<{ lecture: LectureEvaluationApi; nature: 'element' | 'echange' }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const graphe = computed(() => props.lecture.evaluation.graphe)
const geste = computed(() => props.lecture.gestes.modifierGraphe)
const ouvert = ref<{ cle: string | null } | null>(null)
const base = computed(() => (props.nature === 'element' ? 'evaluation.ecran.elements' : 'evaluation.ecran.echanges'))
const CLES = { element: ['type', 'nom', 'application', 'preuve', 'confiance', 'gestes'], echange: ['de', 'mode', 'libelle', 'preuve', 'confiance', 'gestes'] } as const
const colonnes = computed<Colonne[]>(() => CLES[props.nature].map((cle) => ({ cle, libelle: t(`${base.value}.col.${cle}`), tri: false, entete: cle === 'nom' || cle === 'de' })))
const lignes = computed(() => (props.nature === 'element' ? graphe.value.elements : graphe.value.echanges) as unknown as Record<string, unknown>[])
const el = (l: Record<string, unknown>) => l as unknown as ElementGrapheApi
const ech = (l: Record<string, unknown>) => l as unknown as EchangeGrapheApi
const nom = (cle: string): string => graphe.value.elements.find((e) => e.cle === cle)?.nom ?? cle
const contradiction = (cle: string): boolean => props.lecture.contradictionsOuvertes.some((k) => graphe.value.contradictions.find((c) => c.cle === k)?.porteSur === cle)
const retirer = async (cle: string): Promise<void> => {
  const g = grapheAvec(graphe.value, { elements: graphe.value.elements.filter((e) => e.cle !== cle) })
  if (await executer(() => api.modifierGraphe({ id: props.lecture.evaluation.id, graphe: g }))) emit('change')
}
</script>

<template>
  <Carte :titre="t(`${base}.titre`)">
    <template #action>
      <Pill
        couleur="brouillon"
        :libelle="String(lignes.length)"
      />
      <span class="discret">{{ t(`${base}.aide`) }}</span>
      <BoutonGeste
        :geste="geste"
        :libelle="t(`${base}.ajouter`)"
        petit
        @clic="ouvert = { cle: null }"
      />
    </template>
    <ul
      v-if="nature === 'echange'"
      class="legende"
      :aria-label="t('evaluation.ecran.echanges.legende')"
    >
      <li
        v-for="m in MODES_ECHANGE"
        :key="m"
      >
        <svg
          viewBox="0 0 28 8"
          aria-hidden="true"
          :class="`mode--${m}`"
        ><line
          x1="1"
          y1="4"
          x2="27"
          y2="4"
        /></svg>{{ t(`evaluation.mode_echange.${m}`) }}
      </li>
    </ul>
    <EtatVide
      v-if="lignes.length === 0"
      :titre="t(`${base}.vide`)"
    />
    <div
      v-else
      class="defile"
    >
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="cle"
        dense
      >
        <template #cell-type="{ ligne }">
          {{ t(`evaluation.type_element.${el(ligne).type}`) }}
        </template>
        <template #cell-application="{ ligne }">
          <IdLink
            v-if="el(ligne).application"
            :id="el(ligne).application ?? ''"
            :titre="lecture.applicationsDuGraphe.find((a) => a.id === el(ligne).application)?.titre"
          />
          <span v-else>{{ t('evaluation.ecran.preuve.aucune') }}</span>
        </template>
        <template #cell-de="{ ligne }">
          {{ t('evaluation.ecran.echanges.de_vers', { de: nom(ech(ligne).de), vers: nom(ech(ligne).vers) }) }}
        </template>
        <template #cell-mode="{ ligne }">
          {{ t(`evaluation.mode_echange.${ech(ligne).mode}`) }}
        </template>
        <template #cell-libelle="{ ligne }">
          {{ ech(ligne).libelle }}
          <Pill
            v-if="contradiction(ech(ligne).cle)"
            couleur="ecart"
            :libelle="t('evaluation.ecran.echanges.contradiction')"
          />
          <Pill
            v-else-if="lecture.echangesEnQuestion.includes(ech(ligne).cle)"
            couleur="attente"
            :libelle="t('evaluation.ecran.echanges.en_question')"
          />
        </template>
        <template #cell-preuve="{ ligne }">
          <PreuveEvaluation :preuve="(ligne['preuve'] as ElementGrapheApi['preuve'])" />
        </template>
        <template #cell-confiance="{ ligne }">
          <PastilleConfiance :confiance="(ligne['confiance'] as ElementGrapheApi['confiance'])" />
        </template>
        <template #cell-gestes="{ ligne }">
          <span class="gestes">
            <BoutonGeste
              :geste="geste"
              :libelle="t('evaluation.ecran.elements.modifier')"
              petit
              @clic="ouvert = { cle: String(ligne['cle']) }"
            />
            <BoutonGeste
              v-if="nature === 'element'"
              :geste="geste"
              :libelle="t('evaluation.ecran.elements.retirer')"
              petit
              :occupe="envoi"
              @clic="retirer(String(ligne['cle']))"
            />
          </span>
        </template>
      </Tableau>
    </div>
    <MessageErreur :message="erreur" />
    <DialogueGraphe
      v-if="ouvert"
      :evaluation="lecture.evaluation.id"
      :graphe="graphe"
      :nature="nature"
      :cle="ouvert.cle"
      @ferme="ouvert = null"
      @enregistre="ouvert = null; emit('change')"
    />
  </Carte>
</template>

<style scoped>
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.defile { max-width: 100%; overflow-x: auto; }
.gestes { display: flex; gap: 0.3rem; flex-wrap: wrap; }
.legende { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; margin: 0 0 0.6rem; padding: 0; list-style: none; font-size: 0.8rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; gap: 0.35rem; align-items: center; }
.legende svg { width: 1.75rem; height: 0.5rem; }
.legende line { stroke: var(--texte); stroke-width: 1.5; }
.mode--api_asynchrone line { stroke-dasharray: 5 3; }
.mode--evenement line { stroke-dasharray: 1.5 3; stroke-linecap: round; }
.mode--commande line { stroke-width: 2.5; }
.mode--batch line { stroke-dasharray: 6 2 1.5 2; }
</style>
