<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { LectureEvaluationApi } from '~/utils/evaluation'

/**
 * Verdicts de l'assistant sur la page 2 de l'évaluation (UX-E10-F13), dans l'en-tête de la carte des règles (audit M5d) : « Demander à
 * l'assistant » (graphe validé, à la demande) et « Tout retenir (n) ». Les verdicts proposés s'affichent règle par règle ; une règle déjà tranchée n'est jamais touchée (le serveur le dit).
 */
const props = defineProps<{ lecture: LectureEvaluationApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const message = ref('')
const id = computed(() => props.lecture.evaluation.id)
const enAttente = computed(() => props.lecture.propositions?.enAttente ?? 0)
const sousTitre = computed(() => (props.lecture.propositions === null ? t('assistant.verdicts.texte') : t('assistant.verdicts.demandes', { le: date(props.lecture.propositions.demandeeLe) })))
const suite = (debut: string, cle: string, n: number): string => (n > 0 ? t('assistant.symbole.suite', { debut, suite: t(cle, n) }) : debut)
const demander = async (): Promise<void> => {
  message.value = ''
  const recu = ref<{ degrade: boolean; propositions: number; sansPreuve: number } | null>(null)
  if (!(await executer(async () => { recu.value = await api.proposerVerdicts({ id: id.value }) })) || recu.value === null) return
  const r = recu.value
  message.value = r.degrade ? t('assistant.resultat.degrade') : suite(t('assistant.verdicts.resultat', r.propositions), 'assistant.verdicts.sans_preuve', r.sansPreuve)
  emit('change')
}
const toutRetenir = async (): Promise<void> => {
  message.value = ''
  const recu = ref<{ retenues: string[]; ignorees: string[] } | null>(null)
  if (!(await executer(async () => { recu.value = await api.retenirVerdictsProposes({ id: id.value }) })) || recu.value === null) return
  message.value = suite(t('assistant.verdicts.retenus', recu.value.retenues.length), 'assistant.verdicts.ignores', recu.value.ignorees.length)
  emit('change')
}
</script>

<template>
  <section class="assistant">
    <span class="titre">{{ t('assistant.verdicts.titre', enAttente) }}</span>
    <small>{{ sousTitre }}</small>
    <span class="espace" />
    <BoutonGeste
      :geste="lecture.gestes.assistant"
      :libelle="t('assistant.verdicts.demander')"
      :occupe="envoi"
      @clic="demander"
    />
    <BoutonGeste
      v-if="enAttente > 0"
      :geste="lecture.gestes.propositions"
      :libelle="t('assistant.verdicts.tout_retenir', { n: enAttente })"
      principal
      :occupe="envoi"
      @clic="toutRetenir"
    />
    <p
      v-if="message"
      class="message"
      role="status"
    >
      {{ message }}
    </p>
    <MessageErreur :message="erreur" />
  </section>
</template>

<style scoped>
.assistant { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.3rem 0.6rem; }
.titre { font-weight: 600; font-size: 0.85rem; color: var(--provenance-assistant-texte); }
small { color: var(--texte-secondaire); font-size: 0.8rem; }
.espace { flex: 1; }
.message { flex-basis: 100%; margin: 0; font-size: 0.82rem; text-align: right; }
</style>
