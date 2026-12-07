<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { Colonne } from '~/components/socle/Tableau.vue'
import { lienEvaluation, type OngletEvaluationsApi, type ResumeEvaluationApi } from '~/utils/evaluation'

/** Onglet « Évaluations » de la fiche application (RG-VEV-01) : liste datée (état, auteur, note règle par règle) et « Nouvelle évaluation ». */
const props = defineProps<{ id: string }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const onglet = ref<OngletEvaluationsApi | null>(null)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const charger = async (): Promise<void> => {
  try {
    onglet.value = await api.lire<OngletEvaluationsApi>(`applications/${encodeURIComponent(props.id)}/evaluations/onglet`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
const colonnes = computed<Colonne[]>(() => (['evaluation', 'etat', 'date', 'auteur', 'note'] as const).map((cle) => ({ cle, libelle: t(`evaluation.ecran.onglet.col.${cle}`), tri: false, entete: cle === 'evaluation' })))
const e = (l: Record<string, unknown>) => l as unknown as ResumeEvaluationApi
const etatDe = (r: ResumeEvaluationApi): string => (r.statut === 'validee' ? 'validee' : r.grapheValideLe ? 'graphe_valide' : 'brouillon')
const lancer = async (): Promise<void> => {
  let cree = ''
  if (await executer(async () => { cree = (await api.ecrire<{ id: string }>('commandes/lancerEvaluation', 'POST', { application: props.id })).id })) await navigateTo(lienEvaluation(cree))
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !onglet"
    @reessayer="charger"
  />
  <Carte
    v-else
    :titre="t('evaluation.ecran.onglet.titre')"
    data-testid="onglet-evaluations"
  >
    <template #action>
      <BoutonGeste
        :geste="onglet.gestes.lancer"
        :libelle="t('evaluation.ecran.onglet.nouvelle')"
        principal
        :occupe="envoi"
        @clic="lancer"
      />
    </template>
    <MessageErreur :message="erreur" />
    <EtatVide
      v-if="onglet.evaluations.length === 0"
      :titre="t('evaluation.ecran.onglet.vide')"
    />
    <div
      v-else
      class="defile"
    >
      <Tableau
        :colonnes="colonnes"
        :lignes="(onglet.evaluations as unknown as Record<string, unknown>[])"
        cle-ligne="id"
        dense
      >
        <template #cell-evaluation="{ ligne }">
          <IdLink
            :id="e(ligne).id"
            :titre="e(ligne).titre"
            en-ligne
          />
        </template>
        <template #cell-etat="{ ligne }">
          <Pill
            :couleur="etatDe(e(ligne)) === 'validee' ? 'conforme' : etatDe(e(ligne)) === 'graphe_valide' ? 'attente' : 'brouillon'"
            :libelle="t(`evaluation.ecran.onglet.etat.${etatDe(e(ligne))}`)"
          />
        </template>
        <template #cell-date="{ ligne }">
          {{ date(e(ligne).creeLe) }}
        </template>
        <template #cell-auteur="{ ligne }">
          {{ e(ligne).creePar }}
        </template>
        <template #cell-note="{ ligne }">
          {{ e(ligne).note === null ? t('evaluation.ecran.onglet.sans_note') : t('evaluation.ecran.onglet.note', { note: e(ligne).note }) }}
        </template>
      </Tableau>
    </div>
  </Carte>
</template>

<style scoped>
.defile { max-width: 100%; overflow-x: auto; }
</style>
