<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { GestesEvaluationApi, VerdictProposeApi } from '~/utils/evaluation'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Verdict proposé par l'assistant, dans la colonne Statut (UX-E10-F13, maquette 04, audit M5b) : la pastille « NC proposée · gravité
 * moyenne », la question ou l'explication, puis « Retenir » (« Créer la NC » pour un écart quand l'extension Architecture est active :
 * le verdict est retenu puis sa NC créée) et « Rejeter ». Le serveur dit ce qui est permis.
 */
const props = defineProps<{ evaluation: string; proposition: VerdictProposeApi; gestes: GestesEvaluationApi }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const COULEUR: Record<VerdictProposeApi['statut'], CouleurStatut> = { conforme: 'conforme', ecart: 'ecart', a_confirmer: 'attente' }
const p = computed(() => props.proposition)
const avecNc = computed(() => p.value.statut === 'ecart' && props.gestes.creerNcPropose !== null)
const statut = computed(() => {
  const s = t(`assistant.verdicts.statut.${avecNc.value ? 'ecart_nc' : p.value.statut}`)
  const g = p.value.gravite
  return g === null ? s : t('evaluation.ecran.regles.gravite', { statut: s, gravite: te(`code.gravite.${g}`) ? t(`code.gravite.${g}`) : g })
})
const corps = (regle: string) => ({ id: props.evaluation, regles: [regle] })
const retenir = async (): Promise<void> => {
  const regle = p.value.regle
  const fait = await executer(async () => {
    await api.ecrire('commandes/retenirVerdictsProposes', 'POST', corps(regle))
    if (avecNc.value) await api.ecrire('commandes/creerNcDepuisEvaluation', 'POST', corps(regle))
  })
  if (fait) emit('change')
}
const rejeter = async (): Promise<void> => {
  if (await executer(() => api.ecrire('commandes/ecarterVerdictPropose', 'POST', { id: props.evaluation, regle: p.value.regle }))) emit('change')
}
</script>

<template>
  <span class="propose">
    <span class="ligne">
      <span class="prov">{{ t('assistant.pastille') }}</span>
      <Pill
        :couleur="COULEUR[p.statut]"
        :libelle="statut"
      />
    </span>
    <small v-if="p.question">{{ t('evaluation.ecran.regles.question', { question: p.question }) }}</small>
    <small v-else-if="p.explication">{{ p.explication }}</small>
    <span class="gestes">
      <BoutonGeste
        :geste="avecNc && gestes.creerNcPropose ? gestes.creerNcPropose : gestes.propositions"
        :libelle="t(avecNc ? 'evaluation.ecran.regles.creer_nc' : 'assistant.verdicts.retenir')"
        :aria-label="t('assistant.verdicts.retenir_aria', { regle: p.regle })"
        principal
        petit
        :occupe="envoi"
        @clic="retenir"
      />
      <BoutonGeste
        :geste="gestes.propositions"
        :libelle="t('assistant.verdicts.rejeter')"
        :aria-label="t('assistant.verdicts.rejeter_aria', { regle: p.regle })"
        petit
        :occupe="envoi"
        @clic="rejeter"
      />
    </span>
    <MessageErreur :message="erreur" />
  </span>
</template>

<style scoped>
.propose { display: grid; gap: 0.25rem; justify-items: start; }
.ligne { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
.prov { flex: none; padding: 0.05rem 0.45rem; font-size: 0.72rem; font-weight: 600; color: var(--provenance-assistant-texte); background: var(--provenance-assistant-fond); border-radius: 999px; }
small { color: var(--texte-secondaire); font-size: 0.8rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.3rem; }
</style>
