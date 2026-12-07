<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import PreuveEvaluation from '~/components/evaluation/PreuveEvaluation.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { VerdictProposeApi } from '~/utils/evaluation'
import type { Geste } from '~/utils/notation'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Verdict proposé par l'assistant sur une règle (UX-E10-F13, maquette 04) : statut et gravité proposés, question, explication et
 * preuve ; « Retenir » écrit le verdict (`retenirVerdictsProposes`), « Rejeter » l'écarte. Le serveur dit ce qui est permis.
 */
const props = defineProps<{ evaluation: string; proposition: VerdictProposeApi; geste: Geste }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const COULEUR: Record<VerdictProposeApi['statut'], CouleurStatut> = { conforme: 'conforme', ecart: 'ecart', a_confirmer: 'attente' }
const p = computed(() => props.proposition)
const statut = computed(() => {
  const s = t(`evaluation.verdict.${p.value.statut}`)
  const g = p.value.gravite
  return g === null ? s : t('evaluation.ecran.regles.gravite', { statut: s, gravite: te(`code.gravite.${g}`) ? t(`code.gravite.${g}`) : g })
})
const retenir = async (): Promise<void> => {
  if (await executer(() => api.ecrire('commandes/retenirVerdictsProposes', 'POST', { id: props.evaluation, regles: [p.value.regle] }))) emit('change')
}
const rejeter = async (): Promise<void> => {
  if (await executer(() => api.ecrire('commandes/ecarterVerdictPropose', 'POST', { id: props.evaluation, regle: p.value.regle }))) emit('change')
}
</script>

<template>
  <div class="propose">
    <span class="prov">{{ t('assistant.pastille') }}</span>
    <span>{{ t('assistant.verdicts.propose') }}</span>
    <Pill
      :couleur="COULEUR[p.statut]"
      :libelle="statut"
    />
    <PreuveEvaluation :preuve="p.preuve" />
    <small v-if="p.question">{{ t('evaluation.ecran.regles.question', { question: p.question }) }}</small>
    <small v-if="p.explication">{{ p.explication }}</small>
    <span class="gestes">
      <BoutonGeste
        :geste="geste"
        :libelle="t('assistant.verdicts.retenir')"
        :aria-label="t('assistant.verdicts.retenir_aria', { regle: p.regle })"
        principal
        petit
        :occupe="envoi"
        @clic="retenir"
      />
      <BoutonGeste
        :geste="geste"
        :libelle="t('assistant.verdicts.rejeter')"
        :aria-label="t('assistant.verdicts.rejeter_aria', { regle: p.regle })"
        petit
        :occupe="envoi"
        @clic="rejeter"
      />
    </span>
    <MessageErreur :message="erreur" />
  </div>
</template>

<style scoped>
.propose { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.5rem; margin-top: 0.35rem; padding: 0.35rem 0.55rem; font-size: 0.82rem; background: color-mix(in srgb, var(--provenance-assistant-fond) 45%, var(--surface)); border: 1px solid color-mix(in srgb, var(--provenance-assistant-texte) 18%, var(--surface)); border-radius: var(--rayon-petit); }
.prov { flex: none; padding: 0.05rem 0.45rem; font-size: 0.72rem; font-weight: 600; color: var(--provenance-assistant-texte); background: var(--provenance-assistant-fond); border-radius: 999px; }
small { flex-basis: 100%; color: var(--texte-secondaire); font-size: 0.8rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.3rem; }
</style>
